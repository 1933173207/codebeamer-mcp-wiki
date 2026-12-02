import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";

/**
 * Shared MCP tool annotations. These are the fields Claude Code renders as
 * the "read-only" / "destructive" badges next to each tool name.
 *
 * - readOnlyHint: true  -> tool does not modify its environment
 * - destructiveHint: true -> tool may perform destructive updates
 * - idempotentHint: true -> repeated calls with the same input have no extra effect
 * - openWorldHint: false  -> tool only talks to the fixed Codebeamer backend
 */

/** Pure reads: query Codebeamer or read the local config, no side effects. */
export const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

/** Writes: create/update data in Codebeamer or overwrite the local config. */
export const WRITE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
};

/** Downloads: reads from Codebeamer but writes a local file. Not destructive. */
export const DOWNLOAD: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
