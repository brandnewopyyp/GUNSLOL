# VOID.LOL

**Your identity. Your rules.** — A customizable link-in-bio, live profile studio, privacy-preserving analytics, and signature-verified media hosting platform.

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion, React Router, Lucide Icons
- **Backend**: Express + Vite middleware (`server.ts`) on port `3000`
- **Database & Auth**: Firebase Authentication (Google Sign-In) & Cloud Firestore with hardened security rules (`firestore.rules`)
- **Media Hosting**: Signature-validated uploads (`/api/files/upload`) stored with randomized UUID names and strict `Content-Security-Policy` headers

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run start
```

## Automated Checks

```bash
npm run lint
npx tsx tests/void.test.ts
npx eslint firestore.rules
```

## Optional External Secrets (.env)

- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` for Stripe Checkout and verified payment webhooks
- `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` for Discord OAuth2 profile connection
