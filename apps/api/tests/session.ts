import { randomBytes } from "node:crypto";
import { configureAuth } from "../src/auth.js";
export const origin = "http://localhost:3100";
export const config = {
  APP_ORIGIN: origin,
  GOOGLE_CLIENT_ID: "test",
  GOOGLE_CLIENT_SECRET: "test",
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  ORGANIZER_EMAILS: "owner@example.org,second@example.org",
};
export function security() {
  const service = configureAuth(config);
  if (!service) throw new Error("Test configuration missing");
  return service;
}
// Replace only the external Google token exchange. Better Auth handles state and session cookies.
export async function simulateGoogle(
  service: ReturnType<typeof security>,
  email: string,
  verified = true,
) {
  const provider = (await service.auth.$context).socialProviders[0];
  Object.assign(provider, {
    validateAuthorizationCode: async () => ({ accessToken: "synthetic" }),
    getUserInfo: async () => ({
      user: { id: email, email, emailVerified: verified, name: "Test owner" },
      data: { sub: email, email, email_verified: verified },
    }),
  });
}
export async function signIn(service: ReturnType<typeof security>, email: string, verified = true) {
  await simulateGoogle(service, email, verified);
  const request = (path: string, init?: RequestInit) =>
    service.auth.handler(new Request(`${origin}/api/auth/${path}`, init));
  const login = await request("sign-in/social", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({
      provider: "google",
      callbackURL: `${origin}/organizer`,
      disableRedirect: true,
    }),
  });
  if (!login.ok) throw new Error(`Login failed ${login.status}`);
  const state = new URL((await login.json()).url).searchParams.get("state");
  const cookies = (r: Response) =>
    r.headers
      .getSetCookie()
      .map((v) => v.split(";")[0])
      .filter((v) => !v.endsWith("="))
      .join("; ");
  const result = await request(
    `callback/google?code=test&state=${encodeURIComponent(state ?? "")}`,
    { headers: { cookie: cookies(login) } },
  );
  if (!cookies(result) || result.headers.get("location") !== `${origin}/organizer`)
    throw new Error(
      "Callback failed " +
        result.status +
        " " +
        new URL(result.headers.get("location") ?? "/", origin).searchParams.get("error"),
    );
  return cookies(result);
}
