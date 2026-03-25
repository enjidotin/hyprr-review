import { tool } from "ai";
import { z } from "zod";
import type { Sandbox } from "@daytonaio/sdk";

function truncate(str: string | undefined, maxLen: number): string {
  if (!str) return "";
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen) + `\n... (truncated, ${str.length} total chars)`;
}

export function makeExecuteCodeTool(sandbox: Sandbox, workDir: string) {
  return tool({
    description: `Execute a shell command in a sandboxed environment. The repo is cloned at ${workDir}. Use this to run tests, linters, type checkers, or build commands. Examples:
- "npm install && npm test"
- "npx tsc --noEmit"
- "npx eslint src/ --format json"
- "python -m pytest"
- "cat package.json"`,
    inputSchema: z.object({
      command: z.string().describe("The shell command to execute"),
      timeoutSeconds: z
        .number()
        .optional()
        .default(60)
        .describe("Timeout in seconds (default 60)"),
    }),
    execute: async ({ command, timeoutSeconds }) => {
      try {
        const result = await sandbox.process.executeCommand(
          command,
          workDir,
          undefined,
          timeoutSeconds
        );
        return {
          exitCode: result.exitCode,
          stdout: truncate(result.result, 50_000),
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown error";
        return {
          exitCode: -1,
          stdout: "",
          error: `Execution failed: ${message}`,
        };
      }
    },
  });
}
