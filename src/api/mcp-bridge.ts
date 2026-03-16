/**
 * Re-exports MCP tool functions for use inside the Express REST API.
 * Keeps the tool implementations in one place (src/mcp/tools/).
 */
export { getToolHealth } from "../mcp/tools/get-tool-health.js";
export { getErrorSummary } from "../mcp/tools/get-error-summary.js";
