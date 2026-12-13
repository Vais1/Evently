export class RequestError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export async function request<T>(
  path: string,
  body?: object,
  method = body ? "POST" : "GET",
  version?: number,
): Promise<T> {
  const file = body instanceof File;
  const response = await fetch(`/api/organizer/${path}`, {
    method,
    signal: AbortSignal.timeout(25000),
    headers: body
      ? {
          "Content-Type": file ? body.type : "application/json",
          ...(version === undefined ? {} : { "If-Match": `"${version}"` }),
        }
      : {},
    body: file ? body : JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const error = new RequestError(
      response.status,
      result?.error?.message ?? "Request failed. Try again.",
      result?.error?.code,
    );
    if (response.status === 401 || response.status === 403)
      window.dispatchEvent(new CustomEvent("evently:session", { detail: error }));
    throw error;
  }
  return result;
}
export function failure(error: unknown) {
  return error instanceof RequestError
    ? error.message
    : "Connection interrupted. Refresh to check the latest status.";
}
