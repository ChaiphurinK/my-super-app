# Owen's HQ Mobile — Design Contract ("Atmosphere" Genre)

## App Read
```
APP READ: Personal Life Super-App ("Owen's HQ") in the "Atmosphere" genre —
a serene, nocturnal-sanctuary & soft-dawn personal operating system inspired by
Calm and Slumber. Financial clarity (Cash Flow, Receipt Automation, Debt Tracker)
is the first active module living inside an unhurried, tactile environment built
to gracefully welcome future life modules (Focus, Habits, Health, Notes).
platforms: Android first-class · iOS ready
posture: unified-brand (Atmospheric Sanctuary)
```

## Nav Read
```
NAV READ
platforms: Android first-class · iOS ready
tabs (4): Sanctuary (Overview) · Cashflow · Receipts · Debts
chrome: Detached floating frosted-glass dock with animated spring pill indicator
app/
  login                         fullscreen nocturnal sanctuary auth with breathing halo
  auth/callback                 deep-link OAuth exchange route
  settings                      top-level push screen (gear icon in every tab header)
  (tabs)/
    index                       Sanctuary (Overview) — time-of-day aura, Net Position, life modules
    cashflow/index              Cashflow — Liquid Cash, cycle pill, account cards, ledger
    cashflow/budgets            push — 6-cycle SVG trend chart, savings goal, category budgets
    receipts/index              Receipts — Share Sheet / Gallery auto-sync inbox
    receipts/[id]               push — Receipt visual preview & sticky approval bar
    debts/index                 Debts — Portfolio summary, sort rail, metallic glass cards
    debts/[id]                  push — Card detail, actions, metrics, ledger, statements
    debts/calendar              push — 60-day upcoming dues & statement closes
    debts/planner               push — Avalanche vs. Snowball payoff simulator
```

## The Three Dials
- `DESIGN_EXPRESSION: 8` — Custom branded Atmosphere identity: living twilight/dawn backdrop, frosted top-lit glass surfaces, editorial serif titles (`Lora`) paired with architectural sans (`Plus Jakarta Sans`), detached floating dock.
- `MOTION_INTENSITY: 7` — Living ambient breathing orbs (12-16s loops), spring-physics press feedback on every button & card, animated sliding segmented control thumb, floating dock indicator spring, staggered screen-entry choreography, and semantic haptics (`expo-haptics`). Reduced motion honored everywhere.
- `VISUAL_DENSITY: 3` — Airy, calm, meditative breathing room (`20pt` horizontal gutter, generous section separation, hairline inset groups instead of cramped boxes).

## Typography
- **Editorial Display / Titles:** `Lora` (`Lora_500Medium`, `Lora_600SemiBold`) — warm, unhurried editorial serif inspired by Calm & Slumber. Overrides device OEM fonts completely.
- **UI Body / Labels / Tabular Numbers:** `Plus Jakarta Sans` (`400`, `500`, `600`, `700`) with `fontVariant: ['tabular-nums']` and `includeFontPadding: false`.

## Color Worlds
- **Dark ("Midnight Sanctuary"):** Deep oceanic indigo-slate sky (`#060A14` -> `#0C172B` -> `#091222`), breathing moonlit cerulean (`#246499`) and boreal jade (`#1D7A74`) aura orbs, frosted twilight glass (`rgba(17, 28, 48, 0.64)`) with subtle top-lit lunar rims (`rgba(210, 232, 255, 0.17)`), moonlit mist accent (`#8FD3FE`), champagne dusk gold (`#E8C284`), and aurora jade (`#5EE6B8`).
- **Light ("Morning Mist"):** Soft coastal dawn sky (`#E6F0F8` -> `#F4F1EC` -> `#EAF0F6`), warm sunrise glow orbs, translucent porcelain glass (`rgba(255, 255, 255, 0.78)`), deep coastal midnight accent (`#143A56`), and warm horizon amber (`#9B6A26`).
