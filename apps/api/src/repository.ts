import { createHash, randomBytes, randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { TransactionCanceledException } from "@aws-sdk/client-dynamodb";
import {
  type DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  type TransactWriteCommandInput,
} from "@aws-sdk/lib-dynamodb";
import type { EventFields, Guest, PublicEvent, Ticket } from "@evently/shared";

export class StaleEvent extends Error {}
type EventData = EventFields & { status: "DRAFT" | "PUBLISHED" | "CLOSED" };
type EventItem = EventData &
  PublicEvent & {
    ownerId: string;
    checkedInCount: number;
    createdAt: string;
    updatedAt: string;
    version: number;
    bannerKey?: string;
  };
type Registration = {
  eventId: string;
  registrationId: string;
  attendeeName: string;
  email: string;
  registeredAt: string;
  status: "REGISTERED" | "CHECKED_IN";
  checkedInAt?: string;
};
const eventKey = (id: string) => ({ pk: `EVENT#${id}`, sk: "META" });
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const ticketKey = (token: string) => ({ pk: `TICKET#${hash(token)}`, sk: "META" });
const published = "PUBLIC#PUBLISHED";
const now = () => new Date().toISOString();
export const ended = (event: { endsAt: string }) => event.endsAt <= now();

export function token() {
  return encodeToken(randomBytes(16).toString("hex"));
}
function encodeToken(hex: string) {
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  let bits = BigInt(`0x${hex}`);
  let result = "";
  for (let i = 0; i < 26; i++) {
    result = alphabet[Number(bits & 31n)] + result;
    bits >>= 5n;
  }
  return result;
}
export function summary({
  eventId,
  title,
  description,
  venue,
  startsAt,
  endsAt,
  capacity,
  registeredCount,
}: PublicEvent): PublicEvent {
  return { eventId, title, description, venue, startsAt, endsAt, capacity, registeredCount };
}
function indexed(event: EventItem) {
  const { eventId, createdAt, ownerId, startsAt, status } = event;
  if (
    !Number.isSafeInteger(event.capacity) ||
    event.capacity < 1 ||
    event.capacity < event.registeredCount ||
    new Date(startsAt).toISOString() !== startsAt ||
    new Date(event.endsAt).toISOString() !== event.endsAt ||
    event.endsAt <= startsAt
  )
    throw new Error("Invalid event capacity or time range");
  return {
    ...event,
    ...eventKey(eventId),
    gsi2pk: `ORGANIZER#${ownerId}`,
    gsi2sk: `CREATED#${createdAt}#${eventId}`,
    ...(status === "PUBLISHED"
      ? { gsi1pk: published, gsi1sk: `START#${startsAt}#${eventId}` }
      : {}),
  };
}
export function repository(db: DynamoDBDocumentClient, TableName = "EventlyData") {
  async function get<T>(Key: ReturnType<typeof eventKey>) {
    return (await db.send(new GetCommand({ TableName, Key, ConsistentRead: true }))).Item as
      | T
      | undefined;
  }
  async function event(id: string) {
    const row = await get<ReturnType<typeof indexed>>(eventKey(id));
    if (!row) return;
    const { pk, sk, gsi1pk, gsi1sk, gsi2pk, gsi2sk, ...data } = row;
    return data;
  }
  async function list<T>(IndexName: "GSI1" | "GSI2", value: string) {
    const items: T[] = [];
    let cursor: Record<string, unknown> | undefined;
    do {
      const page = await db.send(
        new QueryCommand({
          TableName,
          IndexName,
          KeyConditionExpression: `${IndexName.toLowerCase()}pk = :v`,
          ExpressionAttributeValues: { ":v": value },
          ExclusiveStartKey: cursor,
        }),
      );
      items.push(...((page.Items ?? []) as T[]));
      cursor = page.LastEvaluatedKey;
    } while (cursor);
    return items;
  }
  async function save(item: EventItem, previous?: EventItem) {
    const Item = indexed(item);

    await db.send(
      new PutCommand({
        TableName,
        Item,
        ...(previous
          ? {
              ConditionExpression:
                "ownerId = :owner AND #v = :v AND registeredCount = :r AND checkedInCount = :c",
              ExpressionAttributeNames: { "#v": "version" },
              ExpressionAttributeValues: {
                ":owner": previous.ownerId,
                ":v": previous.version,
                ":r": previous.registeredCount,
                ":c": previous.checkedInCount,
              },
            }
          : { ConditionExpression: "attribute_not_exists(pk)" }),
      }),
    );
    return item;
  }
  async function transact(TransactItems: TransactWriteCommandInput["TransactItems"]) {
    const command = new TransactWriteCommand({ TransactItems, ClientRequestToken: randomUUID() });
    for (let attempt = 0; ; attempt++) {
      try {
        await db.send(command);
        return true;
      } catch (e) {
        if (!(e instanceof TransactionCanceledException)) throw e;
        const reasons = e.CancellationReasons ?? [];
        if (reasons.some((r) => r.Code === "ConditionalCheckFailed")) return false;
        if (attempt >= 6 || !reasons.some((r) => r.Code === "TransactionConflict")) throw e;
        await wait((10 + Math.random() * 10) * 2 ** attempt);
      }
    }
  }
  async function register(
    id: string,
    guest: Guest,
    retryKey?: string,
  ): Promise<Ticket | "EVENT_CLOSED" | "EVENT_FULL" | "DUPLICATE_EMAIL" | "CONFLICT"> {
    const current = await event(id);
    if (current?.status !== "PUBLISHED" || ended(current)) return "EVENT_CLOSED";
    const email = guest.email.trim().toLowerCase();
    const codeFor = (registrationId: string) =>
      encodeToken(hash(`evently-ticket:${registrationId}:${retryKey}`).slice(0, 32));
    const registrationId = randomUUID(),
      ticketCode = retryKey ? codeFor(registrationId) : token(),
      registeredAt = now();
    const claim = { pk: eventKey(id).pk, sk: `EMAIL#${hash(email)}` };
    const put = { TableName, ConditionExpression: "attribute_not_exists(pk)" };
    const success = await transact([
      {
        Update: {
          TableName,
          Key: eventKey(id),
          UpdateExpression: "ADD registeredCount :one",
          ConditionExpression: "#s = :open AND registeredCount < #cap AND #v = :v",
          ExpressionAttributeNames: { "#s": "status", "#cap": "capacity", "#v": "version" },
          ExpressionAttributeValues: { ":open": "PUBLISHED", ":one": 1, ":v": current.version },
        },
      },
      {
        Put: {
          ...put,
          Item: {
            ...ticketKey(ticketCode),
            eventId: id,
            registrationId,
            attendeeName: guest.name.trim(),
            email,
            status: "REGISTERED",
            registeredAt,
            gsi1pk: claim.pk,
            gsi1sk: `REG#${registeredAt}#${registrationId}`,
          },
        },
      },
      { Put: { ...put, Item: { ...claim, registrationId, createdAt: registeredAt } } },
    ]);
    function receipt(ticketCode: string, registrationId: string, event: PublicEvent) {
      const { title, venue, startsAt, endsAt } = event;
      return {
        ticketCode,
        qrPayload: ticketCode,
        registrationId,
        event: { eventId: id, title, venue, startsAt, endsAt },
      };
    }
    if (success) return receipt(ticketCode, registrationId, current);
    const latest = await event(id);
    if (latest?.status !== "PUBLISHED") return "EVENT_CLOSED";
    const existing = await get<{ registrationId: string }>(claim);
    if (existing) {
      if (retryKey) {
        const code = codeFor(existing.registrationId);
        const row = await get<Registration>(ticketKey(code));
        if (
          row?.registrationId === existing.registrationId &&
          row.attendeeName === guest.name.trim() &&
          row.status === "REGISTERED" &&
          Date.now() - Date.parse(row.registeredAt) < 900000
        )
          return receipt(code, existing.registrationId, latest);
      }
      return "DUPLICATE_EMAIL";
    }
    return latest.registeredCount >= latest.capacity ? "EVENT_FULL" : "CONFLICT";
  }
  async function checkIn(owner: string, id: string, code: string) {
    if ((await event(id))?.ownerId !== owner) return "FORBIDDEN";
    return admit(owner, id, ticketKey(code));
  }
  async function recover(owner: string, id: string, registrationId: string) {
    if ((await event(id))?.ownerId !== owner) return "FORBIDDEN";
    // Only use the index to locate the base key. Verify all state on the base table.
    let cursor: Record<string, unknown> | undefined;
    do {
      const page = await db.send(
        new QueryCommand({
          TableName,
          IndexName: "GSI1",
          KeyConditionExpression: "gsi1pk = :event",
          FilterExpression: "registrationId = :ref",
          ProjectionExpression: "pk",
          ExpressionAttributeValues: { ":event": eventKey(id).pk, ":ref": registrationId },
          ExclusiveStartKey: cursor,
        }),
      );
      const row = page.Items?.[0];
      if (row) return admit(owner, id, { pk: row.pk, sk: "META" }, registrationId);
      cursor = page.LastEvaluatedKey;
    } while (cursor);
    return "INVALID_TICKET";
  }
  async function admit(
    owner: string,
    id: string,
    Key: ReturnType<typeof ticketKey>,
    registrationId?: string,
  ) {
    const ticket = await get<Registration>(Key);
    if (!ticket || (registrationId && ticket.registrationId !== registrationId))
      return "INVALID_TICKET";
    if (ticket.eventId !== id) return "WRONG_EVENT";
    if (ticket.status === "CHECKED_IN") return "ALREADY_CHECKED_IN";
    const checkedInAt = now();
    const ok = await transact([
      {
        Update: {
          TableName,
          Key,
          UpdateExpression: "SET #s = :used, checkedInAt = :time",
          ConditionExpression: "#s = :ready AND eventId = :id",
          ExpressionAttributeNames: { "#s": "status" },
          ExpressionAttributeValues: {
            ":used": "CHECKED_IN",
            ":ready": "REGISTERED",
            ":time": checkedInAt,
            ":id": id,
          },
        },
      },
      {
        Update: {
          TableName,
          Key: eventKey(id),
          UpdateExpression: "ADD checkedInCount :one",
          ConditionExpression: "ownerId = :owner",
          ExpressionAttributeValues: { ":owner": owner, ":one": 1 },
        },
      },
    ]);
    if (ok)
      return {
        status: "CHECKED_IN" as const,
        attendeeName: ticket.attendeeName,
        registrationId: ticket.registrationId,
        checkedInAt,
      };
    return (await event(id))?.ownerId === owner ? "ALREADY_CHECKED_IN" : "FORBIDDEN";
  }
  return {
    event,
    register,
    checkIn,
    recover,
    create(ownerId: string, data: EventFields, eventId: string = randomUUID()) {
      const createdAt = now();
      return save({
        ...data,
        eventId,
        ownerId,
        createdAt,
        updatedAt: createdAt,
        status: "DRAFT",
        registeredCount: 0,
        checkedInCount: 0,
        version: 1,
      });
    },
    async update(
      owner: string,
      id: string,
      patch: Partial<EventData & { bannerKey: string }>,
      expectedVersion?: number,
    ) {
      const old = await event(id);
      if (!old || old.ownerId !== owner) throw new Error("Forbidden");
      if (expectedVersion !== undefined && old.version !== expectedVersion) throw new StaleEvent();
      return save({ ...old, ...patch, updatedAt: now(), version: old.version + 1 }, old);
    },
    published: async () => (await list<EventItem>("GSI1", published)).filter((e) => !ended(e)),
    owned: (owner: string) => list<EventItem>("GSI2", `ORGANIZER#${owner}`),
    async attendees(owner: string, id: string) {
      if ((await event(id))?.ownerId !== owner) throw new Error("Forbidden");
      return list<Registration>("GSI1", eventKey(id).pk);
    },
  };
}
