# ZENX AI

An original multi-model AI workspace designed for serverless deployment without a VPS.

## Current implementation
- Next.js App Router + TypeScript
- Responsive workspace landing page
- Cloudflare Workers deployment configuration
- OpenNext Cloudflare adapter
- PWA web manifest
- Server-side environment variable template
- Prisma PostgreSQL dependency and database scripts

## Architecture
- Web runtime: Next.js on Cloudflare Workers
- Database: Supabase PostgreSQL
- ORM: Prisma
- File storage: Cloudflare R2 (optional)
- AI providers: configurable server-side adapters
- Payments: Razorpay integration planned

Cloudflare deployment guide:
https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/

## Local setup
Requirements: Node.js 20+, npm and a Supabase PostgreSQL project.
1. Run npm install.
2. Copy .env.example to .env.
3. Set local environment values in .env.
4. Run npm run dev.

## Cloudflare setup
1. Create a Cloudflare account.
2. Connect this GitHub repository to Workers Builds or deploy with Wrangler.
3. Add production secrets using Cloudflare Worker secrets, not source files.
4. Configure the Supabase database URL and required AI provider credentials.
5. Run npm run preview before deploying.
6. Deploy with npm run deploy.

Useful commands: npm run typecheck, npm run lint, npm run db:validate, npm run preview, npm run deploy.

## Security
- Keep API keys and database credentials server-side.
- Use verified payment webhooks and idempotent billing operations.
- Enforce authorization in server handlers, not only in the UI.
- Treat browser device fingerprints as risk signals, not authentication factors.
- Never disable safety, security or legal controls.

## Status
Initial scaffold only. Authentication, database models, AI inference, uploads, payments, redeem codes and owner controls are not yet implemented.
