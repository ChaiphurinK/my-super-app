import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { cashflowTools } from './tools/cashflow-tools';
import { debtTools } from './tools/debt-tools';
import type { McpExecutionContext, SuperAppToolDefinition } from './types';

export const ALL_SUPERAPP_TOOLS: SuperAppToolDefinition<z.ZodRawShape>[] = [
  ...debtTools,
  ...cashflowTools,
];

function summarizeResult(result: Record<string, unknown>): Record<string, unknown> {
  const keys = Object.keys(result);
  const summary: Record<string, unknown> = { keys };
  if (typeof result.count === 'number') summary.count = result.count;
  if (typeof result.deletedId === 'string') summary.deletedId = result.deletedId;
  if (typeof result.deletedTransactionId === 'string') {
    summary.deletedTransactionId = result.deletedTransactionId;
  }
  return summary;
}

/**
 * Validates scope + Zod schema, enforces destructive guardrails, runs the tool,
 * and writes an entry to mcp_audit_logs.
 */
export async function executeRegisteredTool(
  toolName: string,
  rawArgs: Record<string, unknown>,
  ctx: McpExecutionContext,
): Promise<Record<string, unknown>> {
  const tool = ALL_SUPERAPP_TOOLS.find((t) => t.name === toolName);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${toolName}`);
  }

  if (!ctx.scopes.includes(tool.requiredScope)) {
    await ctx.auditRepo.record({
      userId: ctx.userId,
      authMethod: ctx.authMethod,
      clientLabel: ctx.clientLabel,
      toolName: tool.name,
      inputArgs: rawArgs,
      status: 'denied',
      errorMessage: `Missing required scope: ${tool.requiredScope}`,
    });
    throw new Error(`Insufficient scope: requires ${tool.requiredScope}`);
  }

  const schema = z.object(tool.inputShape);
  const parsed = schema.safeParse(rawArgs);
  if (!parsed.success) {
    const errMsg = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'input'}: ${i.message}`)
      .join('; ');
    await ctx.auditRepo.record({
      userId: ctx.userId,
      authMethod: ctx.authMethod,
      clientLabel: ctx.clientLabel,
      toolName: tool.name,
      inputArgs: rawArgs,
      status: 'error',
      errorMessage: `Validation failed: ${errMsg}`,
    });
    throw new Error(`Invalid arguments for ${tool.name}: ${errMsg}`);
  }

  if (tool.destructive && parsed.data.confirm !== true) {
    const msg = `Confirmation required: ${tool.name} is destructive and requires confirm=true after user confirmation.`;
    await ctx.auditRepo.record({
      userId: ctx.userId,
      authMethod: ctx.authMethod,
      clientLabel: ctx.clientLabel,
      toolName: tool.name,
      inputArgs: parsed.data as Record<string, unknown>,
      status: 'denied',
      errorMessage: msg,
    });
    throw new Error(msg);
  }

  try {
    const result = await tool.execute(parsed.data, ctx);
    await ctx.auditRepo.record({
      userId: ctx.userId,
      authMethod: ctx.authMethod,
      clientLabel: ctx.clientLabel,
      toolName: tool.name,
      inputArgs: parsed.data as Record<string, unknown>,
      status: 'success',
      resultSummary: summarizeResult(result),
    });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await ctx.auditRepo.record({
      userId: ctx.userId,
      authMethod: ctx.authMethod,
      clientLabel: ctx.clientLabel,
      toolName: tool.name,
      inputArgs: parsed.data as Record<string, unknown>,
      status: 'error',
      errorMessage: message,
    });
    throw err;
  }
}

/**
 * Creates a request-scoped MCP Server with all registered Super App tools and live resources.
 */
export function createSuperAppMcpServer(ctx: McpExecutionContext): McpServer {
  const server = new McpServer(
    {
      name: 'owens-hq',
      version: '0.1.0',
    },
    {
      capabilities: {
        tools: {},
        resources: {},
      },
    },
  );

  for (const tool of ALL_SUPERAPP_TOOLS) {
    server.tool(
      tool.name,
      tool.description,
      tool.inputShape,
      {
        title: tool.title,
        readOnlyHint: tool.readOnly,
        destructiveHint: tool.destructive,
        idempotentHint: tool.idempotent ?? false,
        openWorldHint: false,
      },
      async (args) => {
        try {
          const result = await executeRegisteredTool(
            tool.name,
            (args ?? {}) as Record<string, unknown>,
            ctx,
          );
          return {
            content: [
              {
                type: 'text' as const,
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return {
            isError: true,
            content: [
              {
                type: 'text' as const,
                text: message,
              },
            ],
          };
        }
      },
    );
  }

  // Live MCP Resources so Gemini can read debt snapshots directly
  server.resource(
    'debt-portfolio-summary',
    'superapp://debts/summary',
    {
      mimeType: 'application/json',
      description: 'Live summary of total debts, monthly minimums, utilization, and upcoming due counts.',
    },
    async () => {
      const summary = await ctx.debtRepo.getPortfolioSummary(ctx.userId);
      return {
        contents: [
          {
            uri: 'superapp://debts/summary',
            mimeType: 'application/json',
            text: JSON.stringify(summary, null, 2),
          },
        ],
      };
    },
  );

  server.resource(
    'debt-upcoming-obligations',
    'superapp://debts/upcoming',
    {
      mimeType: 'application/json',
      description: 'Upcoming payment due dates and statement closing dates over the next 30 days.',
    },
    async () => {
      const obligations = await ctx.debtRepo.getUpcomingObligations(ctx.userId, 30);
      return {
        contents: [
          {
            uri: 'superapp://debts/upcoming',
            mimeType: 'application/json',
            text: JSON.stringify({ count: obligations.length, obligations }, null, 2),
          },
        ],
      };
    },
  );

  server.resource(
    'cashflow-cycle-summary',
    'superapp://cashflow/summary',
    {
      mimeType: 'application/json',
      description:
        'Live Cash Flow pay-cycle summary: liquid cash, net cash position, income, spending, debt repayments, savings rate, and budget progress.',
    },
    async () => {
      const summary = await ctx.cashflowRepo.getCycleSummary(ctx.userId);
      return {
        contents: [
          {
            uri: 'superapp://cashflow/summary',
            mimeType: 'application/json',
            text: JSON.stringify(summary, null, 2),
          },
        ],
      };
    },
  );

  server.resource(
    'cashflow-receipt-inbox',
    'superapp://cashflow/inbox',
    {
      mimeType: 'application/json',
      description: 'Pending receipts and Thai bank e-slips awaiting review in the Cash Flow inbox.',
    },
    async () => {
      const receipts = await ctx.cashflowRepo.listReceipts(ctx.userId, {
        status: 'pending',
        limit: 50,
      });
      return {
        contents: [
          {
            uri: 'superapp://cashflow/inbox',
            mimeType: 'application/json',
            text: JSON.stringify({ count: receipts.length, receipts }, null, 2),
          },
        ],
      };
    },
  );

  return server;
}
