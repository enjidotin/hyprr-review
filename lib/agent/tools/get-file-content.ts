import { tool } from "ai";
import { z } from "zod";
import type { Octokit } from "@octokit/rest";

export function makeGetFileContentTool(
  octokit: Octokit,
  owner: string,
  repo: string,
  headSha: string
) {
  return tool({
    description:
      "Read the full content of a file at the PR's head commit. Use this to get context around changes shown in the diff.",
    inputSchema: z.object({
      path: z.string().describe("File path relative to the repo root"),
    }),
    execute: async ({ path }) => {
      try {
        const response = await octokit.rest.repos.getContent({
          owner,
          repo,
          path,
          ref: headSha,
        });

        const data = response.data;
        if (Array.isArray(data)) {
          return { error: `${path} is a directory, not a file` };
        }
        if (data.type !== "file") {
          return { error: `${path} is a ${data.type}, not a file` };
        }
        if (!data.content) {
          return { error: `${path} has no content (possibly a binary file)` };
        }

        const content = Buffer.from(data.content, "base64").toString("utf-8");

        if (content.length > 50_000) {
          return {
            content: content.slice(0, 50_000),
            truncated: true,
            totalLength: content.length,
          };
        }

        return { content, truncated: false };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown error";
        return { error: `Failed to read ${path}: ${message}` };
      }
    },
  });
}
