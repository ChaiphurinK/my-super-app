import type { z } from 'zod';
import type { IAuditRepository, ICashflowRepository, IDebtRepository } from '@superapp/db';

export interface McpExecutionContext {
  userId: string;
  authMethod: 'oauth' | 'pat';
  clientLabel: string;
  scopes: string[];
  debtRepo: IDebtRepository;
  cashflowRepo: ICashflowRepository;
  auditRepo: IAuditRepository;
}

export interface SuperAppToolDefinition<TShape extends z.ZodRawShape = z.ZodRawShape> {
  name: string;
  module: string;
  title: string;
  description: string;
  inputShape: TShape;
  readOnly: boolean;
  destructive: boolean;
  idempotent?: boolean;
  requiredScope: 'mcp:read' | 'mcp:write';
  execute: (
    args: z.infer<z.ZodObject<TShape>>,
    ctx: McpExecutionContext,
  ) => Promise<Record<string, unknown>>;
}
