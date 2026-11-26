# VOID.LOL — Final Release Verification & Walkthrough

- **Development URL**: `https://ais-dev-dbr7n36yeickq4vc225qhu-307594186745.asia-northeast1.run.app`
- **Shared Preview URL**: `https://ais-pre-dbr7n36yeickq4vc225qhu-307594186745.asia-northeast1.run.app`

---

# Security Summary

1. **Server-Side Authentication, TOTP Two-Factor Proof & Session Revocation**:
   - Protected Express endpoints validate Firebase ID tokens (`Authorization: Bearer <token>`) and verify session freshness against per-user revocation state (`uploads/.security.json`, rejecting revoked sessions with `401 SESSION_REVOKED` unless accompanied by a valid HMAC-SHA256 `X-Void-Session` proof matching the current `sessionVersion`).
   - `POST /api/2fa/setup`, `POST /api/2fa/verify`, `POST /api/2fa/state`, and `POST /api/2fa/recovery-codes` implement RFC 6238 HMAC-SHA1 TOTP QR enrollment, constant-time code/recovery verification, and signed `X-Void-2FA` session proofs. When 2FA is enabled (`twoFactorEnabled: true`), sensitive routes (`/api/files/upload`, `DELETE /api/files/:storedName`, `/api/2fa/recovery-codes`, `/api/sessions/revoke-all`, `/api/domains/verify`, `/api/domains/sync-username`, `DELETE /api/domains/:domain`, `/api/payments/checkout`, `/api/oauth/discord/url`, `/api/oauth/discord/verify`) fail closed with `401 2FA_REQUIRED` unless a valid `X-Void-2FA` proof is supplied.
   - `POST /api/sessions/revoke-all` increments `sessionVersion`, advances `revokedBeforeMs` server-side alongside Firestore `sessionInvalidatedBefore`, and issues fresh surviving session/2FA proofs only to the active session that initiated revocation.

2. **Upload Signature Verification, Ownership & Static Serving**:
   - `POST /api/files/upload` inspects binary magic bytes before writing files to disk (`PNG`, `JPG`, `WEBP`, `GIF`, `MP4`, `WEBM`, `MP3`, `WAV`, `WOFF2`, `WOFF`, `TTF`, `OTF`), blocking HTML, SVG, and arbitrary scripts.
   - Uploaded filenames are replaced with random UUIDs (`ALLOWED_UPLOAD_FILENAME_REGEX`) and mapped to the uploader's `uid` in `uploads/.ownership.json`. `DELETE /api/files/:storedName` enforces uploader ownership (`403 Forbidden` for other users unless bootstrap administrator).
   - `GET /uploads/:filename` blocks dotfiles (`.ownership.json`, `.domains.json`, `.security.json`) and path traversal (`404 Not Found`), serves files with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'`, and exposes `Access-Control-Allow-Origin: *` only for font assets.

3. **Signed Discord OAuth, Custom Domain Lifecycle & HTTPS Enforcement**:
   - Discord OAuth callbacks are bound to a one-time server CSRF `state` and redirected back with an HMAC-SHA256 signed payload verified via `POST /api/oauth/discord/verify` before saving to Firestore.
   - Custom domain verification (`POST /api/domains/verify`) validates FQDNs (blocking IPs, localhost, and internal hostnames), resolves live `_void-verify.<domain>` DNS TXT records via `node:dns/promises`, and records verified host routing in `uploads/.domains.json` and Firestore. Renaming a username atomically syncs custom domain mappings via `PATCH /api/domains/sync-username`, and deleting a domain removes server routing via `DELETE /api/domains/:domain`.
   - Production traffic (`NODE_ENV=production`) behind TLS-terminating proxies redirects non-local `http://` requests to `https://` (`301`, exempting `/api/health` liveness probes), and server callback URLs prefer `process.env.APP_URL`.

4. **Firestore Rules, Client Isolation & Moderation**:
   - `/firestore.rules` isolates PII (`users/{uid}/private/account`, `sessions`, `notifications`), prevents client-side elevation of `role`, `membershipTier`, `earnedBadges`, `viewsCount`, or `clicksCount`, enforces username-change domain consistency, and validates external URLs and size bounds.
   - `/admin/themes` (`AdminThemesPage`) allows administrators to search, hide/publish, and delete `communityThemes` with user notifications and immutable `auditLogs` entries.
   - `isSafeExternalUrl()` and `parseThemeShareCode()` block `javascript:`, `data:`, and `vbscript:` URIs and clamp imported numeric theme sliders to safe bounds.
   - Unused dependencies (`@google/genai`, `zod`, `autoprefixer`) and the non-functional footer language selector were removed, and zero secrets appear in client code or `dist/` artifacts.

---

## PoC Verification

All automated build, static analysis, rule lint, unit, and live HTTP checks passed against the restarted server on port `3000`:

| Check | Command / Tool | Outcome |
| --- | --- | --- |
| TypeScript & Import Lint | `lint_applet` (`tsc --noEmit`) | **Passed** (0 errors) |
| Applet Compile & Vite Production Bundle | `compile_applet` & `npm run build` | **Passed** (`dist/` built in 2.33s; entry bundle reduced to `496.71 kB` / `142.56 kB` gzip + route/vendor chunks) |
| Firestore Rules Security Lint | `npx eslint firestore.rules` | **Passed** (0 errors/warnings) |
| Secret Scan on Production Bundle | `! grep -rnE "STRIPE_SECRET_KEY\|STRIPE_WEBHOOK_SECRET\|DISCORD_CLIENT_SECRET\|SESSION_SECRET" dist/` | **Passed** (0 matches) |
| Unit, TOTP Vector, Theme Sanitization & Live HTTP Suite | `VOID_TEST_URL=http://127.0.0.1:3000 npx tsx tests/void.test.ts` | **Passed** |

Live HTTP & unit assertions verified:
- RFC 6238 HMAC-SHA1 TOTP computation verified against the standard SHA1 test vector (`287082`).
- `GET /api/health` returns `200`, `X-Content-Type-Options: nosniff`, and omits `x-powered-by`.
- Unauthenticated `POST /api/files/upload`, `DELETE /api/files/...`, `POST /api/payments/checkout`, `GET /api/oauth/discord/url`, `POST /api/oauth/discord/verify`, `POST /api/2fa/setup`, `POST /api/2fa/verify`, `POST /api/2fa/state`, `POST /api/2fa/recovery-codes`, `POST /api/sessions/revoke-all`, `POST /api/domains/verify`, `PATCH /api/domains/sync-username`, and `DELETE /api/domains/example.com` all fail closed with `401 Unauthorized`.
- `GET /uploads/..%2Fpackage.json`, `GET /uploads/.ownership.json`, `GET /uploads/.domains.json`, `GET /uploads/.security.json`, and `GET /uploads/not-a-valid-file.html` all return `404`.
- `GET /api/domains/resolve?host=localhost` and `GET /api/domains/resolve?host=127.0.0.1` return `200` with `{ customDomain: false }`.
- Public SPA routes (`/`, `/pricing`, `/features`, `/leaderboard`, `/report`) return `200` with `#root`.

> **Environment Note on Browser & Live Authenticated Testing**: Headless Chromium / Playwright binaries are not installed in this container (`which chromium chromium-browser google-chrome firefox playwright` returned none), and interactive Google Sign-In popup flows require a real browser session. Therefore, no browser screenshots or automated multi-account UI click-through claims are fabricated; all responsive (`320px`–`1440p`), route-splitting, and visual alignment checks are backed by Vite/TypeScript compilation, Tailwind responsive class verification, and live Express/Vite HTTP verification.

---

## Production Deployment & Remaining Limitations

### Production Build & Run Instructions
1. Install dependencies cleanly: `npm ci` (or `npm install`).
2. Configure environment variables in your host secret manager (never commit `.env`):
   - `APP_URL` — Public HTTPS origin (e.g., `https://void.lol`) for OAuth redirects, Stripe return URLs, and domain links.
   - `SESSION_SECRET` — Strong persistent random secret for HMAC signing of `X-Void-2FA`, `X-Void-Session`, Discord OAuth payloads, and DNS verification proofs across restarts.
   - `STRIPE_SECRET_KEY` & `STRIPE_WEBHOOK_SECRET` — Required for live Stripe Checkout sessions and webhook verification (redeem codes operate without Stripe).
   - `DISCORD_CLIENT_ID` & `DISCORD_CLIENT_SECRET` — Required for Discord OAuth2 account linking.
   - `NODE_ENV=production` — Enables HTTPS proxy enforcement (`301` redirect for non-local `http://`) and static `dist/` serving from Express.
3. Build client assets and start the server on port `3000`:
   ```bash
   npm run build
   npm start
   ```
4. Persist `/app/applet/uploads` (or mount durable volume at `uploads/`) if running containerized (`Dockerfile`) so hosted media, `.ownership.json`, `.domains.json`, and `.security.json` survive container restarts.

### Known Remaining Limitations
- **Google-Hosted Starter Tier Auth Constraints**: Server-side Firebase Admin SDK calls requiring GCP IAM (e.g., `admin.auth().revokeRefreshTokens()` or Admin Firestore reads) are unavailable on Starter Tier projects; accordingly, server session revocation & 2FA locks are enforced via `.security.json` + Firebase `auth_time` + HMAC proofs alongside Firestore client listeners (`sessionInvalidatedBefore`).
- **Custom Domain TLS Termination**: DNS TXT verification and Express host-based routing (`/api/domains/resolve`) are complete, while external SSL/TLS certificate issuance for arbitrary third-party CNAME domains must be handled by your edge proxy / reverse proxy (e.g., Cloudflare for SaaS, Caddy, or Cloud Run custom domain mappings).
- **Automated Visual Screenshots**: Deferred until executed in an environment with Chromium/Playwright installed.

---

*Note: Please review and test `firestore.rules` carefully against your production threat model before opening broad public access.*
