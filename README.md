<div align="center">
  <img src="apps/web/public/brand/logo.png" alt="Owen's HQ logo" width="76" height="76" />
  <h1>Owen's HQ</h1>
  <p><strong>Personal Sanctuary &amp; Modular Super App — Web, Expo Android, Receipt AI &amp; Remote MCP</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/Expo-SDK%2053%20Android-000020?logo=expo&logoColor=white" alt="Expo Android" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS%20%2B%20Storage-3FCF8E?logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/Gemini%20Vision-Receipt%20AI-4285F4?logo=googlegemini&logoColor=white" alt="Gemini Vision" />
    <img src="https://img.shields.io/badge/MCP-27%20Tools%20%2B%20OAuth%202.1-0EA5E9" alt="Model Context Protocol" />
    <img src="https://img.shields.io/badge/License-MIT-slate" alt="MIT License" />
  </p>
</div>

---

**Owen's HQ** is a calm, atmospheric personal Super App designed to run everyday life modules from one cohesive workspace across **Web (PWA)** and **native Android (Expo)** — and to be operated natively from AI assistants like **Gemini**, **Antigravity**, and **Gemini CLI** via a first-class **Remote Model Context Protocol (MCP)** server.

Styled in the **"Atmosphere"** design language (inspired by *Calm* and *Slumber* — pairing editorial `Lora` serif headings with `Plus Jakarta Sans` tabular figures, living twilight/dawn aurora backdrops, top-lit frosted glass surfaces, and tactile haptics), Owen's HQ currently ships **Module 1: Debt Tracker**, **Module 2: Cash Flow & Monthly Budgets**, **Automated Thai Bank E-Slip / Receipt AI**, and the **Full-Parity Android Companion App**.

## System Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/architecture-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/architecture-light.png" />
  <img alt="Owen's HQ System Architecture" src="docs/architecture-light.png" width="100%" />
</picture>

> Interactive self-contained HTML version: [`docs/stack-diagram.html`](docs/stack-diagram.html)

### Key Architectural Decisions

- **Framework-Agnostic Modular Core**: Domain logic, Zod schemas, Thai banking registries, payday cycle math, and Supabase repositories live in shared workspace packages (`@superapp/core`, `@superapp/db`, `@superapp/mcp`), powering Next.js web, Expo Android, and Remote MCP from a single source of truth.
- **Unified Web + Mobile Atmosphere Experience**: Both `apps/web` and `apps/mobile` share the exact same **Midnight Sanctuary** (dark) and **Morning Mist** (light) token systems, `Lora` + `Plus Jakarta Sans` typography, frosted glass surfaces, and detached floating dock navigation.
- **Automated Receipt & Thai Bank E-Slip Pipeline**: Swappable `ReceiptParser` powered by **Gemini Vision** (`gemini-3.5-flash-lite` with automatic fallback chain), Thai PromptPay Mini-QR parsing, byte-exact SHA-256 + `provider_ref_id` deduplication, deterministic `last_four` / bank alias matching, private Supabase Storage (`receipts` bucket with short-lived signed URLs), Review Inbox, and optional high-confidence Auto-Post.
- **Co-located Singapore Edge Stack**: Next.js 15 App Router serverless routes are pinned to Vercel `sin1` (Singapore) right next to Supabase `ap-southeast-1` (Singapore), supporting both web SSR cookies and mobile Supabase `Authorization: Bearer <jwt>` sessions.
- **Remote MCP with Real OAuth 2.1**: Exposes `/api/mcp` over **Streamable HTTP** with full RFC 9728 / RFC 8414 discovery (`/.well-known/*`), Dynamic Client Registration, PKCE `S256` consent flow (`/oauth/authorize`), Personal Access Tokens (PATs), scoped permissions (`mcp:read`, `mcp:write`), destructive-action confirmation guardrails, and an immutable audit log.
- **Private Single-Owner Security**: Protected by Google OAuth / Supabase Auth, an `OWNER_EMAILS` allowlist, PostgreSQL Row Level Security (RLS), atomic RPCs, and SHA-256 hashed tokens at rest.

---

## Highlights

### Phase 2 — Cash Flow, Receipt AI & Expo Android App
- **Unified Sanctuary Overview**: Live **Net Financial Position** (Liquid Cash minus Outstanding Debt) with a proportional horizon bar, modular **Spaces** launcher ready for future Life OS modules, cycle flow breakdown, and 14-day upcoming dues.
- **Accounts, Wallets & Two-Way Debt Sync**: Track Thai bank accounts, savings, e-wallets (K PLUS, SCB EASY, Krungthai NEXT, MAKE by KBank, TrueMoney, ttb, KMA, GSB, BBL, UOB), and cash. Recording a `debt_payment` or credit-card `expense` atomically updates **both** Cash Flow and Module 1 Debt Tracker (and deleting cleanly rolls back both!).
- **Payday Cycles, Budgets & 6-Cycle Trends**: Configurable payday start day (1–28), monthly savings target progress, per-category monthly spending caps, custom categories, and a 6-cycle Income vs. Spending vs. Debt Repayments chart.
- **Automated Receipt & E-Slip Ingestion**:
  - **Android Share Sheet**: Share any Thai bank e-slip straight from K PLUS, SCB EASY, or Photos into Owen's HQ.
  - **Battery-Safe Gallery Auto-Sync**: Uses Android WorkManager (`expo-background-task`) with user-selected bank-slip folders, configurable cadence (`Manual / 1h / 4h / 12h`), Wi-Fi-only guard, and push alerts — zero continuous polling.
  - **Deterministic Multi-Account Matching**: Uses exact `last_four` digits (e.g. `xxx-x-x3749-x`) and unique bank aliases so Auto-Post deducts from the right bank or credit card, safely holding ambiguous slips in the Review Inbox.
- **Full-Parity Android Companion (`apps/mobile`)**: Expo SDK 53 native APK with Google OAuth deep links (`owenshq://`), spring-physics controls, `expo-haptics`, floating glass dock, Camera/Gallery picker, and full Debt Tracker + Cash Flow + Settings parity.

### Phase 1 — Debt Tracker & Remote MCP Core
- **Banking-Style Workspace & 3D Card Artwork**: Master-detail workspace with live portfolio KPIs and 12 metallic/matte card finishes (`slate_navy`, `cobalt`, `emerald`, `teal`, `obsidian`, `titanium`, `silver`, `gold`, `amber`, `crimson`, `rose`, `plum`).
- **Real Credit-Limit Accounting**: Tracks revolving balances alongside **linked installment holds** (`parent_debt_id`) so Available Credit and Utilization % mirror your banking app.
- **Billing Cycle Controls & Payoff Planner**: Statement closing snapshots, **Mark Cycle Paid**, multi-field sorting with zero-balance accounts dimmed at the bottom, 60-day Due-Date Calendar, and an **Avalanche vs. Snowball** payoff simulator.

---

## Remote MCP Tool Suite (27 Tools · 4 Live Resources)

The modular `@superapp/mcp` registry exposes **27 tools** and **4 live resources** over `/api/mcp`:

### Module 1: Debt Tracker (14 Tools)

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

### Module 2: Cash Flow & Receipt Automation (13 Tools)

| Tool | Scope | Purpose |
| :--- | :--- | :--- |
| `cashflow_get_summary` | `mcp:read` | Cycle income, spending, debt repayments, savings rate, net position & 6-cycle trend |
| `cashflow_list_accounts` | `mcp:read` | List liquid bank accounts, savings, e-wallets & cash balances |
| `cashflow_create_account` | `mcp:write` | Create a liquid account or e-wallet with Thai provider metadata & `last_four` |
| `cashflow_update_account` | `mcp:write` | Update liquid account name, balance, `last_four`, color, or default flag |
| `cashflow_list_transactions` | `mcp:read` | Query cycle ledger entries filtered by date range, type, or account |
| `cashflow_record_transaction` | `mcp:write` | Log expense, income, transfer, or two-way synced debt payment / card charge |
| `cashflow_delete_transaction` | `mcp:write` | Delete a transaction and atomically roll back liquid + synced debt balances *(requires `confirm: true`)* |
| `cashflow_list_categories` | `mcp:read` | List system and custom income/expense categories |
| `cashflow_create_category` | `mcp:write` | Add a custom expense or income category |
| `cashflow_list_budgets` | `mcp:read` | List monthly category budget caps and current-cycle progress |
| `cashflow_set_budget` | `mcp:write` | Upsert a monthly spending cap for an expense category |
| `cashflow_list_receipts` | `mcp:read` | Inspect pending, auto-posted, approved, or discarded parsed receipts |
| `cashflow_approve_or_discard_receipt` | `mcp:write` | Approve & post a pending receipt into Cash Flow or discard it |

**Live MCP Resources**
- `superapp://debts/summary` — Real-time JSON debt portfolio snapshot
- `superapp://debts/upcoming` — Upcoming 30-day due & statement obligations
- `superapp://cashflow/summary` — Real-time pay-cycle cash flow, budgets & net cash position
- `superapp://cashflow/inbox` — Pending receipt review queue

---

## Monorepo Layout

```text
my-super-app/
├── apps/
│   ├── web/               # @superapp/web — Next.js 15 App Router, Atmosphere UI, OAuth 2.1, /api/mcp, Gemini Receipt AI
│   └── mobile/            # @superapp/mobile — Expo SDK 53 Android app, Share Sheet, WorkManager gallery sync, Atmosphere UI
├── packages/
│   ├── core/              # @superapp/core — Module registry, Zod schemas, Thai bank providers, payoff & cashflow math
│   ├── db/                # @superapp/db — Supabase SQL migrations (0001–0004), RLS/RPCs, PKCE crypto, repositories
│   └── mcp/               # @superapp/mcp — 27-tool modular MCP registry, scopes, audit logging
├── docs/
│   ├── stack-diagram.html # Self-contained interactive Phase 2 architecture diagram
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

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. Run the SQL migrations in `packages/db/supabase/migrations/` in order in the Supabase SQL Editor:
   - `0001_initial_schema.sql` — core Debt Tracker & MCP OAuth/PAT tables, RLS policies, atomic RPCs
   - `0002_grants.sql` — explicit role privileges for `authenticated` and `service_role`
   - `0003_expand_card_styles.sql` — expands card finish constraint to all 12 presets
   - `0004_cashflow_and_receipts.sql` — Cash Flow accounts, budgets, transactions, receipts, atomic two-way Debt sync RPCs, and private `receipts` Storage bucket RLS
3. Enable **Google** under **Supabase → Authentication → Providers** and add your web (`https://<your-domain>/auth/callback`) and mobile (`owenshq://**`) redirect URLs under **Authentication → URL Configuration**.

### 3. Configure Environment Variables

Copy `.env.example` to `apps/web/.env.local` and fill in your values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
OWNER_EMAILS=you@example.com
NEXT_PUBLIC_APP_URL=http://localhost:3000
GEMINI_API_KEY=your-gemini-api-key
# Optional override (defaults to gemini-3.5-flash-lite with automatic fallback)
GEMINI_RECEIPT_MODEL=gemini-3.5-flash-lite
```

For the Android companion app (`apps/mobile`), see [`apps/mobile/README.md`](apps/mobile/README.md).

### 4. Run Locally & Verify

```bash
# Start web development server at http://localhost:3000
npm run dev

# Start web server bound to LAN (0.0.0.0:3000) for local Android phone testing
npm run dev:lan

# Run unit & MCP server tests (Vitest — 31 tests)
npm run test

# Type-check all 5 workspaces
npm run typecheck

# Production web build
npm run build
```

---

## Deploying to Vercel, EAS & Connecting MCP Clients

1. **Web + API + MCP (Vercel):** Import this repo with Root Directory set to `apps/web` (`apps/web/vercel.json` pins functions to `sin1` / Singapore), add the environment variables above (including `GEMINI_API_KEY`), and deploy from `main`.
2. **Android APK (Expo EAS):** Push your production `EXPO_PUBLIC_*` env vars to EAS (`npx eas-cli env:push --environment production --path .env.prod`) and run `npx eas-cli build --platform android --profile production` inside `apps/mobile`.
3. **Connect MCP Clients:** Point Antigravity, Gemini App, or Gemini CLI at `https://<your-domain>/api/mcp` via **OAuth 2.1** (auto-discovered via `/.well-known/oauth-protected-resource`) or a scoped **Personal Access Token** generated under **Settings**.

---

## Roadmap

- [x] **Phase 1**: Modular Super App shell, PWA, Auth & Owner Allowlist, Debt Tracker module, Remote MCP + OAuth 2.1
- [x] **Phase 2**: Everyday Cash Flow & Monthly Budgets, Automated Receipt & Thai E-Slip AI (Gemini Vision + Mini-QR), Full-Parity Expo Android App (Share Sheet + WorkManager Gallery Sync), 27 MCP tools, and unified **Atmosphere** UI across Web & Mobile
- [ ] **Phase 3**: Recurring Subscriptions & Focus / Rhythm Life OS modules

## License

Released under the [MIT License](LICENSE).
