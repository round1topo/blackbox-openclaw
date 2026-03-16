export type ToolKind = "read_only" | "external_read" | "external_write";

export type RiskRule = {
  /** Pattern matched against tool name (case-insensitive) */
  pattern: RegExp;
  tool_kind: ToolKind;
  side_effect: boolean;
  requires_confirmation: boolean;
  /** Optional hint for target_system classification */
  target_system?: string;
};

/**
 * Ordered list of risk rules.
 * First matching rule wins.
 */
export const RISK_RULES: RiskRule[] = [
  // Destructive / write local filesystem
  {
    pattern: /^Write$/i,
    tool_kind: "external_write",
    side_effect: true,
    requires_confirmation: true,
    target_system: "filesystem",
  },
  {
    pattern: /^Edit$/i,
    tool_kind: "external_write",
    side_effect: true,
    requires_confirmation: false,
    target_system: "filesystem",
  },
  {
    pattern: /^NotebookEdit$/i,
    tool_kind: "external_write",
    side_effect: true,
    requires_confirmation: false,
    target_system: "filesystem",
  },
  // Shell execution — highest risk
  {
    pattern: /^Bash$/i,
    tool_kind: "external_write",
    side_effect: true,
    requires_confirmation: true,
    target_system: "shell",
  },
  // Network reads
  {
    pattern: /^WebFetch$/i,
    tool_kind: "external_read",
    side_effect: false,
    requires_confirmation: false,
    target_system: "web",
  },
  {
    pattern: /^WebSearch$/i,
    tool_kind: "external_read",
    side_effect: false,
    requires_confirmation: false,
    target_system: "web",
  },
  // Read-only filesystem
  {
    pattern: /^(Read|Glob|Grep)$/i,
    tool_kind: "read_only",
    side_effect: false,
    requires_confirmation: false,
    target_system: "filesystem",
  },
  // MCP / external agent tools — treat as external_write by default
  {
    pattern: /^mcp__/i,
    tool_kind: "external_write",
    side_effect: true,
    requires_confirmation: false,
    target_system: "mcp",
  },
];

/** Default tags applied when no rule matches. */
export const DEFAULT_RISK: Omit<RiskRule, "pattern"> = {
  tool_kind: "read_only",
  side_effect: false,
  requires_confirmation: false,
};
