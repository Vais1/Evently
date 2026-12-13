import type { Context } from "hono";
import type { ApiError } from "@evently/shared";
export type Env = { Variables: { requestId: string } };
export function fail<E extends Env>(
  c: Context<E>,
  status: 400 | 401 | 403 | 404 | 409 | 413 | 500 | 503,
  code: string,
  message: string,
) {
  return c.json(
    { error: { code, message, requestId: c.get("requestId") } } satisfies ApiError,
    status,
  );
}
