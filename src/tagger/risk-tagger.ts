import { RISK_RULES, DEFAULT_RISK } from "./risk-rules.js";
import type { ToolKind } from "./risk-rules.js";

export type RiskTags = {
  tool_kind: ToolKind;
  side_effect: boolean;
  requires_confirmation: boolean;
  target_system?: string;
};

/**
 * Pure function — applies risk rules to a tool name and returns RiskTags.
 * First matching rule wins; falls back to DEFAULT_RISK.
 */
export function tagRisk(toolName: string): RiskTags {
  for (const rule of RISK_RULES) {
    if (rule.pattern.test(toolName)) {
      return {
        tool_kind: rule.tool_kind,
        side_effect: rule.side_effect,
        requires_confirmation: rule.requires_confirmation,
        target_system: rule.target_system,
      };
    }
  }
  return {
    tool_kind: DEFAULT_RISK.tool_kind,
    side_effect: DEFAULT_RISK.side_effect,
    requires_confirmation: DEFAULT_RISK.requires_confirmation,
    target_system: DEFAULT_RISK.target_system,
  };
}
