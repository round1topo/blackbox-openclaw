/**
 * Static tool registry — used during development / testing to verify
 * that well-known OpenClaw tools are tagged correctly.
 *
 * In production the risk-tagger covers all tools via pattern matching.
 */
export type ToolRegistration = {
  name: string;
  description: string;
  category: "builtin" | "mcp" | "custom";
};

export const KNOWN_TOOLS: ToolRegistration[] = [
  { name: "Bash", description: "Execute shell commands", category: "builtin" },
  {
    name: "Read",
    description: "Read a file from the local filesystem",
    category: "builtin",
  },
  {
    name: "Write",
    description: "Write a file to the local filesystem",
    category: "builtin",
  },
];
