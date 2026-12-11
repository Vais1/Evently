# Organizer authentication

## Scope

- Organizers authenticate with Google OAuth through Better Auth.
- Organizer email addresses are checked against a server-side allowlist.
- Attendees do not create accounts and do not authenticate.
- Better Auth is mounted in the Hono API under `/api/auth/*`.

## Stateless session design

The architecture uses Better Auth stateless session management so it does not need a separate authentication database. Better Auth documents database-less mode using signed/encrypted cookie session data.

Implementation must verify the exact options for the installed Better Auth version. Do not copy configuration from an outdated blog or beta docs without checking the current stable documentation.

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
