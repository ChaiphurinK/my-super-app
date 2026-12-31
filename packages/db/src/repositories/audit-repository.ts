import type { DbClient } from '../client';

export interface McpAuditLogEntry {
  id: string;
  user_id: string;
  auth_method: 'oauth' | 'pat';
  client_label: string;
  tool_name: string;
  input_args: Record<string, unknown>;
  status: 'success' | 'error' | 'denied';
  result_summary: Record<string, unknown> | null;
  error_message: string | null;
  created_at: string;
}

export interface CreateAuditLogInput {
  userId: string;
  authMethod: 'oauth' | 'pat';
  clientLabel: string;
  toolName: string;
  inputArgs: Record<string, unknown>;
  status: 'success' | 'error' | 'denied';
  resultSummary?: Record<string, unknown> | null;
  errorMessage?: string | null;
}

export interface IAuditRepository {
  record(input: CreateAuditLogInput): Promise<void>;
  listRecent(userId: string, limit?: number): Promise<McpAuditLogEntry[]>;
}

export class SupabaseAuditRepository implements IAuditRepository {
  constructor(private readonly client: DbClient) {}

  async record(input: CreateAuditLogInput): Promise<void> {
    const { error } = await this.client.from('mcp_audit_logs').insert({
      user_id: input.userId,
      auth_method: input.authMethod,
      client_label: input.clientLabel,
      tool_name: input.toolName,
      input_args: input.inputArgs,
      status: input.status,
      result_summary: input.resultSummary ?? null,
      error_message: input.errorMessage ?? null,
    });

    if (error) {
      // Do not crash tool execution if audit write fails, but surface in server logs
      console.error('Failed to write MCP audit log:', error.message);
    }
  }

  async listRecent(userId: string, limit: number = 50): Promise<McpAuditLogEntry[]> {
    const { data, error } = await this.client
      .from('mcp_audit_logs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Failed to list MCP audit logs: ${error.message}`);
    return (data ?? []) as McpAuditLogEntry[];
  }
}
