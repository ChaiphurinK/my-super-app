<div align="center">
  <img src="apps/web/public/brand/logo.png" alt="Owen's HQ logo" width="76" height="76" />
  <h1>Owen's HQ</h1>
  <p><strong>One-stop Personal Super App — modular everyday OS with Remote MCP &amp; OAuth 2.1</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3FCF8E?logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/MCP-Streamable%20HTTP%20%2B%20OAuth%202.1-4F46E5" alt="Model Context Protocol" />
    <img src="https://img.shields.io/badge/License-MIT-slate" alt="MIT License" />
  </p>
</div>

---

**Owen's HQ** is a modular, personal, web-first (PWA-ready) Super App built to manage everyday life modules from one clean workspace — and to be controlled natively from AI assistants like **Gemini**, **Antigravity**, and **Gemini CLI** via a first-class **Remote Model Context Protocol (MCP)** server.

**Phase 1** ships the core Super App shell, authentication & OAuth 2.1 infrastructure, and **Module 1: Debt Tracker** — a banking-grade, non-transactional debt & credit-card manager tailored for Thai credit cards, cash cards, installment plans, and personal loans.

## System Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/architecture-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/architecture-light.png" />
  <img alt="Owen's HQ System Architecture" src="docs/architecture-light.png" width="100%" />
</picture>

> Interactive self-contained HTML version: [`docs/stack-diagram.html`](docs/stack-diagram.html)

### Key Architectural Decisions

- **Modular Super App Core**: Domain logic, validation schemas, and database repositories live in framework-agnostic workspace packages (`@superapp/core`, `@superapp/db`, `@superapp/mcp`), ready to power future modules and a React Native / Expo mobile client without rewriting business logic.
- **Co-located Singapore Edge Stack**: Next.js 15 App Router serverless functions are pinned to Vercel `sin1` (Singapore) right next to Supabase `ap-southeast-1` (Singapore) to keep API latency low, backed by parallelized SQL queries and stale-while-revalidate client caching.
- **Remote MCP with Real OAuth 2.1**: Exposes `/api/mcp` over **Streamable HTTP** with full RFC 9728 / RFC 8414 discovery (`/.well-known/*`), Dynamic Client Registration, PKCE `S256` consent flow (`/oauth/authorize`), Personal Access Tokens (PATs), scoped permissions (`mcp:read`, `mcp:write`), destructive-action confirmation guardrails, and an immutable audit log.
- **Private Single-Owner Security**: Protected by Google OAuth / Supabase Auth, an `OWNER_EMAILS` allowlist, PostgreSQL Row Level Security (RLS), atomic RPCs, and SHA-256 hashed tokens at rest.

---

## Highlights (Phase 1: Debt Tracker)

- **Banking-Style Split Workspace** — Master-detail account workspace with live KPI summary tiles (Total Debt, Monthly Minimums, Credit Utilization, Due Within 7 Days) and clean Light / Dark mode parity.
- **Interactive 3D-Tilt Card Visuals** — Custom-rendered credit & cash card artwork with **12 matte/metallic finishes** (`slate_navy`, `cobalt`, `emerald`, `teal`, `obsidian`, `titanium`, `silver`, `gold`, `amber`, `crimson`, `rose`, `plum`) and network badges.
- **Thai Banking Ergonomics** — Searchable picker of 20 major Thai banks & issuers (KBank, SCB/CardX, ttb, KTC, Krungsri / First Choice, UOB, Bangkok Bank, AEON, etc.) plus custom entries, THB formatting, and searchable activity categories.
- **Real Credit-Limit Accounting** — Tracks revolving balances alongside **linked installment holds** (`parent_debt_id`) so Available Credit and Utilization % mirror what your bank app shows.
- **Billing Cycle Controls** — Statement closing snapshots, **Mark Cycle Paid** (for accounts cleared ahead of due date or prior to import), multi-field sorting (Due Date, Provider, Balance, APR, Min Payment) with zero-balance accounts cleanly dimmed and grouped at the bottom, and custom animated confirmation dialogs.
- **Due-Date Calendar & Payoff Planner** — Monthly calendar of upcoming statement/payment dates plus an **Avalanche vs. Snowball** payoff simulator with projected debt-free dates and interest savings.

---

## Remote MCP Tool Suite

The modular `@superapp/mcp` registry exposes **14 tools** and **2 live resources** over `/api/mcp`:

| Tool | Scope | Purpose |
| :--- | :--- | :--- |
| `debt_get_summary` | `mcp:read` | Portfolio KPIs: total debt, monthly minimums, utilization, due-soon totals |
| `debt_list` | `mcp:read` | List accounts with available credit, utilization %, min payment & cycle status |
| `debt_get_detail` | `mcp:read` | Full account view: balance, linked installments, ledger & statement history |
| `debt_get_upcoming_dues` | `mcp:read` | Upcoming payment due dates and statement closing dates |
| `debt_simulate_payoff` | `mcp:read` | Run & compare Avalanche vs. Snowball payoff timelines for a monthly budget |
| `debt_create` | `mcp:write` | Create a credit card, cash card, installment plan, or personal debt |
| `debt_update` | `mcp:write` | Update balance, credit limit, APR, billing dates, card finish, or notes |
| `debt_record_payment` | `mcp:write` | Log a payment, atomically updating balance, installments & statement progress |
| `debt_record_transaction` | `mcp:write` | Log charges, cash advances, interest, fees, refunds, or balance adjustments |
| `debt_close_statement` | `mcp:write` | Snapshot a monthly billing statement with statement balance & minimum due |
| `debt_mark_cycle_paid` | `mcp:write` | Mark the current billing cycle paid without altering balance & roll next due date |
| `debt_convert_to_installment` | `mcp:write` | Convert card balance into a linked installment plan holding parent credit limit |
| `debt_delete_transaction` | `mcp:write` | Delete a ledger entry and recalculate balances *(requires `confirm: true`)* |
| `debt_delete` | `mcp:write` | Permanently delete an account and its history *(requires `confirm: true`)* |

**Live MCP Resources**
- `superapp://debts/summary` — Real-time JSON portfolio snapshot
- `superapp://debts/upcoming` — Upcoming 30-day due & statement obligations

---

## Monorepo Layout

```text
my-super-app/
├── apps/
│   └── web/               # @superapp/web — Next.js 15 App Router, PWA, OAuth 2.1, /api/mcp
├── packages/
│   ├── core/              # @superapp/core — Module registry, Zod schemas, Thai providers, payoff math
│   ├── db/                # @superapp/db — Supabase SQL migrations, RLS/RPCs, PKCE crypto, repositories
│   └── mcp/               # @superapp/mcp — Modular MCP tool registry, scopes, audit logging
├── docs/
│   ├── stack-diagram.html # Self-contained interactive architecture diagram
│   ├── architecture-light.png
│   └── architecture-dark.png
└── .github/workflows/
    └── ci.yml             # Automated test, typecheck, and build pipeline
```

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Provision Supabase

1. Create a free project at [supabase.com](https://supabase.com/dashboard).
2. Run the SQL migrations in `packages/db/supabase/migrations/` in order in the Supabase SQL Editor:
   - `0001_initial_schema.sql` — tables, RLS policies, atomic RPCs, and initial grants
   - `0002_grants.sql` — explicit role privileges for `authenticated` and `service_role`
   - `0003_expand_card_styles.sql` — expands card finish constraint to all 12 presets
3. *(Optional)* Enable **Google** under **Supabase → Authentication → Providers** and add your callback URL (`https://<project>.supabase.co/auth/v1/callback`).

### 3. Configure Environment Variables

Copy `.env.example` to `apps/web/.env.local` and fill in your values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
OWNER_EMAILS=you@example.com
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Run Locally & Verify

```bash
# Start development server at http://localhost:3000
npm run dev

# Run unit & MCP server tests (Vitest)
npm run test

# Type-check all workspaces
npm run typecheck

# Production build
npm run build
```

---

## Deploying to Vercel & Connecting MCP Clients

1. Import this repository in **Vercel** with Root Directory set to `apps/web` (the included `apps/web/vercel.json` pins serverless functions to `sin1` / Singapore).
2. Configure the environment variables above in Vercel, setting `NEXT_PUBLIC_APP_URL` to your production HTTPS domain.
3. Add `https://<your-domain>/auth/callback` to **Supabase → Authentication → URL Configuration → Redirect URLs**.
4. Connect any MCP-compatible client to `https://<your-domain>/api/mcp`:
   - **OAuth 2.1 (Recommended)**: Point your client (Antigravity, Gemini App, etc.) at `https://<your-domain>/api/mcp` — discovery metadata (`/.well-known/oauth-protected-resource`) automatically launches the PKCE consent screen.
   - **Personal Access Token (PAT)**: Generate a scoped token under **Settings → Personal Access Tokens** in the web app and pass `Authorization: Bearer <token>`.

---

## Roadmap

- [x] **Phase 1**: Modular Super App shell, PWA, Auth & Owner Allowlist, Debt Tracker module, Remote MCP + OAuth 2.1
- [ ] **Phase 2**: Everyday Cashflow & Monthly Budget module (`@superapp/core` + MCP tools)
- [ ] **Phase 3**: Recurring Subscriptions & Reminders module
- [ ] **Phase 4**: Mobile companion app (`apps/mobile` with Expo) sharing `@superapp/core`

## License

Released under the [MIT License](LICENSE).
