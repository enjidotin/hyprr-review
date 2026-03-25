import { tool } from "ai";
import { z } from "zod";
import type { Octokit } from "@octokit/rest";

export function makePostReviewTool(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number,
  headSha: string
) {
  return tool({
    description: `Submit the final review for the pull request. Use APPROVE for clean code, REQUEST_CHANGES for bugs or security issues, and COMMENT for suggestions that don't block merging.`,
    inputSchema: z.object({
      event: z
        .enum(["APPROVE", "REQUEST_CHANGES", "COMMENT"])
        .describe("The review verdict"),
      body: z
        .string()
        .describe(
          "Review summary in markdown (2-4 paragraphs). Highlight key findings, overall assessment, and any patterns noticed."
        ),
    }),
    execute: async ({ event, body }) => {
      try {
        await octokit.rest.pulls.createReview({
          owner,
          repo,
          pull_number: pullNumber,
          commit_id: headSha,
          event,
          body,
        });
        return { success: true, event };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown error";
        return {
          success: false,
          error: `Failed to submit review: ${message}`,
        };
      }
    },
  });
}
