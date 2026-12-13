# Organizer authentication

## Scope

- Organizers authenticate with Google OAuth through Better Auth.
- Organizer email addresses are checked against a server-side allowlist.
- Attendees do not create accounts and do not authenticate.
- Better Auth is mounted in the Hono API under `/api/auth/*`.

## Stateless session design

The architecture uses Better Auth stateless session management so it does not need a separate authentication database. Better Auth documents database-less mode using signed/encrypted cookie session data.

The API uses Better Auth 1.7.30 with no external session database. OAuth state lives in a cookie. The one-hour encrypted JWE session is HttpOnly and SameSite=Lax with automatic refresh disabled. Production requires HTTPS and Secure cookies. Provider account cookie storage is disabled. Instances need identical configuration. Sign-out clears the browser session. An already copied stateless session may work until expiry. Removing an allowlist entry on every instance denies subsequent protected calls. Secret rotation invalidates sessions globally.

Register the exact Google web callback at `http://localhost:3000/api/auth/callback/google` in development. Use the matching HTTPS origin and callback in production. Configure APP_ORIGIN without a trailing slash, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, a random BETTER_AUTH_SECRET of at least 32 bytes and comma-separated ORGANIZER_EMAILS. Restart after configuration changes. Without local credentials the organizer flow reports unavailable. Tests substitute only the upstream token exchange and user profile. No production login bypass exists.

The server hashes the trimmed lowercase verified Google email (SHA-256 hex) for ownerId so ownership survives sign-in on different hosts. An email change requires an explicit migration. Organizer mutations require the exact canonical Origin header.

## Authorization

Authentication alone is not sufficient. Every protected organizer route must:
1. Validate the Better Auth session.
2. Confirm the authenticated Google email is on the configured allowlist.
3. Load the event where needed.
4. Confirm the authenticated organizer owns the event.
5. Perform the operation through Hono.

Never rely on hidden buttons or route guards in the React UI as the security boundary.

## Cookie and OAuth controls

- Require HTTPS in the deployed environment.
- Use secure, HttpOnly and appropriate SameSite cookie settings supported by Better Auth.
- Keep the Better Auth secret and Google OAuth client secret in protected server configuration/SSM SecureString.
- Configure exact allowed origins and OAuth callback URLs.
- Use a short session lifetime appropriate to the coursework demo.
- Understand stateless revocation limitations. If immediate per-session revocation is required, revisit the stateless decision rather than pretending a cookie-only session can be individually deleted server-side.
- Rotate the Better Auth secret or session version when a global invalidation is required, following current Better Auth documentation.

## Required deployment inputs

- Google OAuth client ID.
- Google OAuth client secret.
- Better Auth secret.
- Canonical application URL and callback URL.
- Organizer email allowlist.
- HTTPS domain and ACM certificate.

These are deployment prerequisites, not values to invent or commit.

The built local web proxy forwards OAuth redirects to the browser with their original Set-Cookie headers. Browser tests intercept Google authorization and simulate the external provider response. The actual callback passes through the application and issues the session cookie. The test does not contact Google. An expired or denied protected request clears the visible workspace. Unsaved event details prompt before navigation.
