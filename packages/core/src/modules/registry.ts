export type ModuleStatus = 'active' | 'coming_soon';

export interface SuperAppModule {
  id: string;
  name: string;
  shortName: string;
  description: string;
  icon: 'credit-card' | 'wallet' | 'repeat' | 'check-square';
  basePath: string;
  status: ModuleStatus;
  mcpToolPrefix?: string;
}

export const SUPERAPP_MODULES: readonly SuperAppModule[] = [
  {
    id: 'debt-tracker',
    name: 'Debt Tracker',
    shortName: 'Debts',
    description:
      'Banking-style tracker for credit cards, cash cards, installments, and personal debts.',
    icon: 'credit-card',
    basePath: '/debts',
    status: 'active',
    mcpToolPrefix: 'debt_',
  },
  {
    id: 'cashflow',
    name: 'Cashflow',
    shortName: 'Cashflow',
    description: 'Income, everyday expenses, and monthly savings targets.',
    icon: 'wallet',
    basePath: '/cashflow',
    status: 'coming_soon',
    mcpToolPrefix: 'cashflow_',
  },
  {
    id: 'subscriptions',
    name: 'Subscriptions',
    shortName: 'Recurring',
    description: 'Recurring bills, memberships, and renewal alerts.',
    icon: 'repeat',
    basePath: '/subscriptions',
    status: 'coming_soon',
    mcpToolPrefix: 'sub_',
  },
] as const;

export function getActiveModules(): SuperAppModule[] {
  return SUPERAPP_MODULES.filter((m) => m.status === 'active');
}

export function getModuleById(id: string): SuperAppModule | undefined {
  return SUPERAPP_MODULES.find((m) => m.id === id);
}
