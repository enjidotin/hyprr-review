import { tool } from "ai";
import { z } from "zod";
import type { Octokit } from "@octokit/rest";

export function makePostReviewCommentTool(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number,
  headSha: string
) {
  return tool({
    description:
      "Post an inline review comment on a specific line of a file in the PR diff. The line number must refer to a line that exists in the diff. Use side RIGHT for new code (additions) and LEFT for old code (deletions).",
    inputSchema: z.object({
      path: z.string().describe("File path relative to the repo root"),
      line: z
        .number()
        .describe(
          "Line number in the diff to comment on (the new file line number for additions)"
        ),
      body: z
        .string()
        .describe(
          "Comment body in markdown. Be specific, include suggested fixes when possible."
        ),
      side: z
        .enum(["LEFT", "RIGHT"])
        .optional()
        .default("RIGHT")
        .describe("RIGHT for new code, LEFT for deleted code"),
    }),
    execute: async ({ path, line, body, side }) => {
      try {
        await octokit.rest.pulls.createReviewComment({
          owner,
          repo,
          pull_number: pullNumber,
          commit_id: headSha,
          path,
          line,
          side,
          body,
        });
        return { success: true };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown error";
        return {
          success: false,
          error: `Failed to post comment: ${message}`,
        };
      }
    },
  });
}
