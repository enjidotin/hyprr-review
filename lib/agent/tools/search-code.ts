import { tool } from "ai";
import { z } from "zod";
import type { Sandbox } from "@daytonaio/sdk";

export function makeSearchCodeTool(sandbox: Sandbox, workDir: string) {
  return tool({
    description:
      "Search the repository codebase for a regex pattern. Useful for finding callers of a function, usages of a type, related patterns, etc.",
    inputSchema: z.object({
      pattern: z.string().describe("Regex pattern to search for"),
      path: z
        .string()
        .optional()
        .default(".")
        .describe("Directory to search in, relative to repo root"),
      fileGlob: z
        .string()
        .optional()
        .describe('File glob filter, e.g. "*.ts" or "*.py"'),
    }),
    execute: async ({ pattern, path, fileGlob }) => {
      const searchPath = path === "." ? workDir : `${workDir}/${path}`;
      const globFlag = fileGlob ? ` --include='${fileGlob}'` : "";
      const command = `grep -rn '${pattern.replace(/'/g, "'\\''")}' ${searchPath}${globFlag} | head -50`;

      try {
        const result = await sandbox.process.executeCommand(
          command,
          workDir,
          undefined,
          30
        );
        if (result.exitCode === 1) {
          return { matches: [], message: "No matches found" };
        }
        const lines = (result.result ?? "").trim().split("\n").filter(Boolean);
        return {
          matches: lines.map((line) => {
            const match = line.match(/^(.+?):(\d+):(.*)$/);
            if (!match) return { raw: line };
            return {
              file: match[1].replace(workDir + "/", ""),
              line: parseInt(match[2]),
              content: match[3].trim(),
            };
          }),
          totalShown: lines.length,
          message:
            lines.length === 50
              ? "Results capped at 50. Narrow your pattern or path."
              : undefined,
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown error";
        return { matches: [], error: `Search failed: ${message}` };
      }
    },
  });
}
