# Security policy

## Reporting a problem

If you find a security issue in CarbonMitra, please report it privately rather than opening a public issue. Use GitHub's **Report a vulnerability** button on the repository's Security tab, or message the maintainer through the links in the README.

Please include what you found, the steps to reproduce it, and what an attacker could do with it. You'll get a reply within a week. Please give us a chance to fix the problem before you talk about it publicly.

Only the latest version on the `main` branch, which is what runs on the live site, gets security fixes.

## How the app protects users

### Accounts and passwords

- Passwords are hashed with BCrypt and never stored or logged in plain text.
- Sign-up can only create an individual account or an organization-admin account. The admin role can't be requested at sign-up; only an existing admin can make another.
- Passwords must be 8 to 72 characters. BCrypt ignores anything past 72 bytes, so longer passwords are refused rather than silently cut short.
- **Forgot password:**
  - The response is the same whether or not the email has an account, so the form can't be used to find out who is registered.
  - Reset links are random, work once and expire after 15 minutes.
  - An invalid link gets a generic message that doesn't repeat the token.

### Sign-in tokens

- **Lifetimes:** access tokens last 15 minutes and refresh tokens last 7 days. Both are signed with HMAC-SHA using a secret of at least 256 bits from `JWT_SECRET`.
- **Typed tokens:**
  - Every token says whether it is an access token or a refresh token.
  - API requests only accept access tokens.
  - The refresh endpoint only accepts refresh tokens.
- **Rotation:** refreshing rotates both tokens, and the old refresh token stops working straight away.
- **Sign-out:** signing out revokes both tokens in Redis until they would have expired anyway.
- **Unique IDs:** every token carries one, so two tokens issued in the same second are never identical.
- **Google sign-in:**
  - The return address is checked against `app.oauth2.authorized-redirect-uris`.
  - Tokens come back in the URL fragment (`#token=…`). Browsers never send the fragment to a server, so tokens don't appear in hosting logs or `Referer` headers. The frontend removes them from the address bar immediately.

### Rate limits

Limits are counted in Redis, so they hold across restarts and across several server instances. Keys are hashed, so Redis never stores emails or IP addresses in plain text.

| Action | Limit |
| :--- | :--- |
| Sign in | 20 per IP address per 5 minutes, and 10 per account per 15 minutes |
| Create account | 10 per IP address per hour |
| Forgot password | 10 per IP address per hour, and 3 per email address per hour |
| Reset password | 10 per IP address per 15 minutes |
| Refresh token | 60 per IP address per 5 minutes |
| Try the demo | 5 per IP address per hour, and 500 a day in total |
| AI assistant | 30 per user, and 60 per IP address, per 10 minutes |

Going over a limit returns HTTP 429 with a `Retry-After` header. If Redis is unreachable, the limits are counted in the server's memory instead: they still apply, but reset when the server restarts and are not shared between instances.

### Demo accounts

"Try the demo" creates a separate throwaway account for each visitor (`POST /api/auth/demo`). Because anyone can make one without signing up, they are locked down:

- **No password and no real address.** The account has no password, so nobody can sign in to it again. Its email address ends in `.invalid`, so password resets and emails are never sent.
- **Not an admin.** It is the organization admin of its own demo team only, so admin endpoints return 403.
- **No uploads.** Profile photos are refused, so the demo can't be used to put files on Cloudinary.
- **Kept to itself.** A demo account only appears on its own leaderboard. Real accounts can't join a demo team.
- **Deleted after 24 hours.** A job runs every hour and deletes expired demo accounts with their entries, goals, badges and team.
- **Limited.** Demo accounts are rate-limited per IP address and per day (see the table above). The AI assistant has a per-IP limit too, so opening several demos doesn't multiply its allowance.

### Access control

- Every endpoint needs a valid access token unless it is listed as public in `SecurityConfig`. The public endpoints are sign-in, health and the emission factor list.
- Admin endpoints need the admin role, and organization endpoints need the organization-admin or admin role. These are checked both in the URL rules and on the controllers.
- Users can only read, change or delete their own entries and goals.
- Organization admins only see analytics for their own organization.
- An admin can't delete their own account from the admin panel.

### Input

- Every request body is validated, and errors come back as JSON without stack traces.
- Activity entries have per-activity maximums, a cap of 50 a day, and dates limited to the last 7 days.
- Profile photos must be PNG, JPEG or WebP under 2 MB. They are re-hosted on Cloudinary, so the app never serves user files itself.

### Browser and network

The frontend is served by Vercel with these headers (see `frontend/vercel.json`):

- **Content-Security-Policy:**
  - Scripts only from the site itself and the pinned Leaflet build on unpkg, which is also checked with Subresource Integrity.
  - API calls only to the backend, OpenStreetMap's geocoder and the OSRM router.
  - No plugins, no framing, and forms only to the site itself.
  - `vercel.live` (plus `vercel.com`, `assets.vercel.com` and Vercel's Pusher socket) is allowed so the Vercel toolbar can load. These are the origins [Vercel documents](https://vercel.com/docs/vercel-toolbar/managing-toolbar). If the toolbar is turned off in the project settings, remove them.
- `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin`
- A `Permissions-Policy` that allows the camera only for profile photos, and blocks the microphone, location and payment features.

The API:

- Only accepts cross-origin requests from the allowed frontend origins (`FRONTEND_URL`).
- Sends `nosniff` and `X-Frame-Options: DENY` on every response.
- Exposes only `/actuator/health` and `/actuator/info`. Metrics and environment details are not reachable.
- Can hide Swagger UI in production with `API_DOCS_ENABLED=false`.

### Secrets

- Secrets are read only from environment variables, and `.env` files are git-ignored.
- `.env.example` lists every setting with no real values.
- The git history has been checked for committed keys.

## Checks you can run

```bash
# Backend unit and controller tests
cd backend && mvn test

# Known vulnerabilities in frontend dependencies (should report 0)
cd frontend && npm audit
```

## Known limitations

- Sign-in tokens are kept in the browser's `localStorage`. The Content-Security-Policy is the main defence against a script reading them; moving the refresh token into an `HttpOnly` cookie would be stronger.
- If Redis is down, signed-out tokens are accepted until they expire (at most 15 minutes for an access token), and rate limits fall back to per-server memory. This trades some protection for staying available. The server checks Redis at startup and, after a failed call, stops using it until a background check every 30 seconds reaches it again. An outage doesn't slow requests down, and the log records the outage and the recovery once each.
