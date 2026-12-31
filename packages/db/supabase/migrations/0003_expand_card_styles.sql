-- ============================================================================
-- Migration 0003: Expand allowed `debts.card_style` finishes to 12 presets
-- ============================================================================

alter table public.debts
  drop constraint if exists debts_card_style_check;

alter table public.debts
  add constraint debts_card_style_check
  check (
    card_style in (
      'slate_navy',
      'cobalt',
      'emerald',
      'teal',
      'obsidian',
      'titanium',
      'silver',
      'gold',
      'amber',
      'crimson',
      'rose',
      'plum'
    )
  );
