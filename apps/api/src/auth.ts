import { betterAuth } from "better-auth";
import { createHash } from "node:crypto";

export function configureAuth(config: NodeJS.ProcessEnv = process.env) {
  const {
    APP_ORIGIN: origin,
    GOOGLE_CLIENT_ID: clientId,
    GOOGLE_CLIENT_SECRET: clientSecret,
    BETTER_AUTH_SECRET: secret,
    ORGANIZER_EMAILS: emails,
  } = config;
  if (!origin || !clientId || !clientSecret || !secret || !emails) {
    if (config.NODE_ENV === "production") throw new Error("Missing organizer configuration");
    return;
  }
  const url = new URL(origin);
  if (
    url.origin !== origin ||
    (!origin.startsWith("https://") &&
      (config.NODE_ENV === "production" || !["localhost", "127.0.0.1"].includes(url.hostname)))
  )
    throw new Error("Invalid canonical origin");
  if (secret.length < 32) throw new Error("Use at least 32 random bytes for Better Auth");
  const allowed = new Set(
    emails
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  const auth = betterAuth({
    baseURL: origin,
    basePath: "/api/auth",
    secret,
    trustedOrigins: [origin],
    socialProviders: { google: { clientId, clientSecret } },
    session: {
      expiresIn: 3600,
      cookieCache: { enabled: true, maxAge: 3600, strategy: "jwe", refreshCache: false },
    },
    account: { storeStateStrategy: "cookie", storeAccountCookie: false },
    advanced: {
      useSecureCookies: url.protocol === "https:",
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    },
    logger: { disabled: true },
  });
  return { origin, auth, allowed };
}
export function ownerId(email: string) {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}
