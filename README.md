# ZENX AI

An original multi-model AI workspace designed for serverless deployment without a VPS.

## Implemented foundation

- Next.js App Router, TypeScript and responsive UI
- Cloudflare Workers deployment configuration using OpenNext
- PWA manifest, icon and conservative service worker
- Supabase Auth email/password and Indian +91 phone OTP flows
- User-scoped PostgreSQL schema and row-level security migration
- Authenticated SSE chat with ZenGPT, Broxy and Proxy adapters
- 20 starter credits per account, one credit per non-subscriber response, with atomic refunds on failed generations
- Per-user and per-model rate limiting
- Conversation persistence, search, rename and delete
- Private image and text-file uploads; Proxy image analysis
- Optional provider-neutral web search adapter for Proxy
- Browser-native voice input and read-aloud
- Owner bootstrap, short-lived owner session and owner-only APIs
- Owner model prompt/endpoint/rate configuration
- Owner user suspension, payment records and redeem-code controls
- Atomic redeem transactions and Razorpay order/webhook settlement
- GitHub Actions validation workflow

## Architecture

- Application runtime: Next.js on Cloudflare Workers
- Database and authentication: Supabase PostgreSQL + Supabase Auth
- ORM/schema: Prisma
- Private file storage: Supabase Storage
- AI: server-side OpenAI-compatible adapters; each model can use its own endpoint
- Search: optional provider-neutral HTTPS endpoint
- Payments: Razorpay integration; prices are configured in paise

Cloudflare deployment documentation:
https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/

## Local setup

Requirements: Node.js 20+ and a Supabase project.

1. Run `npm install`.
2. Copy `.env.example` to `.env`.
3. Configure Supabase URL, anon key and database URLs.
4. Apply `supabase/migrations/202612240001_initial_schema.sql` in the Supabase SQL editor.
5. Configure at least one model endpoint and its server-side API key.
6. Run `npm run dev`.

Useful checks:
- `npm run typecheck`
- `npm run lint`
- `npm run db:generate`
- `npm run db:validate`

## Cloudflare deployment

1. Create a Cloudflare account and connect this repository to Workers Builds.
2. Configure the Worker build using the scripts in `package.json`.
3. In Workers Builds, configure build-time variables separately, especially `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, because Next.js embeds public variables during the build.
4. In the deployed Worker, add runtime variables and secrets under Settings → Variables and Secrets. Put service-role, database, model, OTP and payment credentials in Secret fields, never plaintext vars or source files.
5. Set `DATABASE_URL` to the Supabase pooled connection string and `DIRECT_URL` to the direct connection string for Prisma tooling.
6. Set the Supabase Auth redirect URLs to the deployed app origin.
7. Configure the private Supabase Storage bucket by applying the migration.
8. Run `npm run preview` and review the Worker runtime output before deploying.
9. Deploy with `npm run deploy`.

## Owner bootstrap

1. Set `OWNER_EMAIL` and `OWNER_PHONE` to the verified owner identity.
2. Generate an owner device token locally with `npm run owner:token`.
3. Store the printed token securely; set only its SHA-256 hash as `OWNER_DEVICE_TOKEN_HASH` in Cloudflare secrets.
4. Sign up and verify both the allowlisted email and phone in Supabase Auth.
5. Open `/owner`, enter the token and activate the first owner account.
6. The owner session is issued as a short-lived HttpOnly cookie.

The device token is a second-factor secret, not a physical-device fingerprint or passkey. For high-risk production administration, add WebAuthn/passkey enrollment before enabling destructive account or financial actions.

## AI provider contract

Each endpoint must accept an OpenAI-compatible `/chat/completions` request and support streaming. Set `ZENGPT_ENDPOINT`, `BROXY_ENDPOINT`, and `PROXY_ENDPOINT`, their model identifiers, and their API keys as server-side secrets.

Proxy image requests require a vision-capable endpoint. Text and Markdown attachments are supported. PDF extraction and voice synthesis beyond browser-native read-aloud are not implemented.

For optional web search, configure `WEB_SEARCH_ENDPOINT` as an HTTPS endpoint that accepts JSON `{ "query": "...", "limit": 5 }` and returns `{ "results": [{ "title": "...", "url": "https://...", "snippet": "..." }] }`.

## Payments

Payment plans are disabled until the owner configures:
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `PAYMENT_PLAN_CREDITS_100_PRICE_PAISE`
- `PAYMENT_PLAN_PRO_MONTHLY_PRICE_PAISE`

Configure the Razorpay webhook to call `/api/payments/webhook` for captured and failed payment events. Rewards are granted only by the verified, idempotent server-side webhook transaction.

Merchant onboarding, account ownership, pricing, tax and legal compliance must be handled by an eligible adult/business owner. Do not place payment secrets in the browser.

## Security notes

- API keys, service-role keys, payment secrets and owner token hashes stay server-side.
- Supabase RLS isolates user-owned chat, message and storage data.
- Admin mutations use the service role only after owner identity, role and token verification.
- Browser device IDs are pseudonymous tracking identifiers, not authentication credentials.
- Owner testing does not disable safety, security or legal guardrails.
- Payment rewards and redeem claims are settled atomically in PostgreSQL.

## Current limitations

- No production deployment has been performed from this repository.
- CI/build results must be checked in GitHub Actions after the workflow runs.
- PDF extraction, native audio generation, passkey-bound owner devices, payment refunds and full live analytics refresh remain future work.
