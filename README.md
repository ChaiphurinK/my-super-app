# Owen's HQ — One-stop Super App (Phase 1: Debt Tracker + Gemini MCP)

A modular, personal everyday Super App built as a TypeScript monorepo (`Next.js` + `Supabase Postgres` + `Remote Streamable HTTP MCP`), ready for Vercel deployment and future Expo mobile expansion.

## Monorepo Layout

- `packages/core` (`@superapp/core`): Module registry, Zod validation schemas, banking-grade debt calculations (available credit with linked installment holds, minimum payments, cycle dates, Avalanche vs. Snowball payoff simulator), and THB formatters.
- `packages/db` (`@superapp/db`): Versioned Supabase SQL migration (`0001_initial_schema.sql`) with Row Level Security (RLS) & atomic Postgres RPCs, PKCE/SHA-256 crypto helpers, and typed repositories.
- `packages/mcp` (`@superapp/mcp`): Modular Tool Registry with 13 Debt Tracker MCP tools, scope checks, destructive `confirm` guardrails, audit logging, and live MCP resources.
- `apps/web` (`@superapp/web`): Next.js App Router web & PWA app with Supabase Auth + owner email allowlist, MCP OAuth 2.1 endpoints (`/.well-known/*`, `/api/oauth/*`, `/oauth/authorize`), Streamable HTTP `/api/mcp`, Debt Tracker Split Workspace (Option B), Due-Date Calendar, Payoff Planner, and Settings/MCP Hub.

## Quick Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Create a free Supabase project** at https://supabase.com/dashboard and run `packages/db/supabase/migrations/0001_initial_schema.sql` in the Supabase SQL Editor.
3. **Configure environment variables:** copy `.env.example` to `apps/web/.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `OWNER_EMAILS` (your email address)
   - `NEXT_PUBLIC_APP_URL` (`http://localhost:3000` locally or your Vercel HTTPS URL in production)
4. **Run locally:**
   ```bash
   npm run dev
   ```
5. **Run offline verification (tests, typecheck, production build):**
   ```bash
   npm run test
   npm run typecheck
   npm run build
   ```

## Connecting Gemini App via MCP

1. Deploy `apps/web` to Vercel (set Root Directory to repo root or `apps/web`, with the same environment variables and `NEXT_PUBLIC_APP_URL=https://<your-domain>`).
2. In **gemini.google.com** → **Settings** → **Connected Apps** → **Add Custom MCP Server**, enter `https://<your-domain>/api/mcp`.
3. Sign in on the Owen's HQ OAuth consent screen to connect.
4. For **Gemini CLI** or **Antigravity**, generate a Personal Access Token (PAT) in **Settings → Personal Access Tokens** and copy the ready-made JSON config snippet.
