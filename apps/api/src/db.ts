import {
  CreateTableCommand,
  DynamoDBClient,
  ResourceInUseException,
} from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

export function localClient() {
  const port = Number(process.env.DYNAMODB_LOCAL_PORT ?? 8000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid local database port");
  return DynamoDBDocumentClient.from(
    new DynamoDBClient({
      region: "us-east-1",
      endpoint: `http://127.0.0.1:${port}`,
      credentials: { accessKeyId: "local", secretAccessKey: "local" },
    }),
  );
}
export function database() {
  return process.env.EVENTLY_STORAGE === "aws"
    ? DynamoDBDocumentClient.from(new DynamoDBClient({ region: "us-east-1" }))
    : localClient();
}
function keys(prefix = "") {
  return [
    { AttributeName: `${prefix}pk`, KeyType: "HASH" as const },
    { AttributeName: `${prefix}sk`, KeyType: "RANGE" as const },
  ];
}
export async function initLocal(TableName = "EventlyData") {
  const db = localClient();
  const GlobalSecondaryIndexes = ["GSI1", "GSI2"].map((IndexName) => ({
    IndexName,
    KeySchema: keys(IndexName.toLowerCase()),
    Projection: { ProjectionType: "ALL" as const },
  }));
  try {
    await db.send(
      new CreateTableCommand({
        TableName,
        BillingMode: "PAY_PER_REQUEST",
        KeySchema: keys(),
        GlobalSecondaryIndexes,
        AttributeDefinitions: [
          ...keys(),
          ...GlobalSecondaryIndexes.flatMap((i) => i.KeySchema),
        ].map(({ AttributeName }) => ({ AttributeName, AttributeType: "S" })),
      }),
    );
  } catch (e) {
    if (!(e instanceof ResourceInUseException)) throw e;
  }
  return db;
}
