import { tool } from "ai";
import { z } from "zod";
import type { Octokit } from "@octokit/rest";

const MAX_DIFF_LENGTH = 100_000;

export function makeGetDiffTool(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number
) {
  return tool({
    description:
      "Get the unified diff for the pull request. Use fileFilter to get only specific files if the diff is large.",
    inputSchema: z.object({
      fileFilter: z
        .string()
        .optional()
        .describe(
          "Substring to filter file paths (e.g. 'src/auth' to only get diffs for files containing that path). If omitted, returns the full diff."
        ),
    }),
    execute: async ({ fileFilter }) => {
      const response = await octokit.rest.pulls.get({
        owner,
        repo,
        pull_number: pullNumber,
        mediaType: { format: "diff" },
      });

      let diffText = response.data as unknown as string;

      if (fileFilter) {
        // Filter diff to only include sections matching the filter
        const sections = diffText.split(/^(?=diff --git)/m);
        const filtered = sections.filter((section) =>
          section.includes(fileFilter)
        );
        diffText = filtered.join("");
      }

      if (diffText.length > MAX_DIFF_LENGTH) {
        return {
          diff: diffText.slice(0, MAX_DIFF_LENGTH),
          truncated: true,
          totalLength: diffText.length,
          message:
            "Diff truncated. Use fileFilter to get specific files, or call getDiff multiple times with different filters.",
        };
      }

      return { diff: diffText, truncated: false };
    },
  });
}
