import { tool } from "ai";
import { z } from "zod";
import type { Octokit } from "@octokit/rest";

export function makeListChangedFilesTool(
  octokit: Octokit,
  owner: string,
  repo: string,
  pullNumber: number
) {
  return tool({
    description:
      "List all files changed in the pull request with their status (added/modified/removed/renamed) and line change counts.",
    inputSchema: z.object({}),
    execute: async () => {
      const files = await octokit.paginate(octokit.rest.pulls.listFiles, {
        owner,
        repo,
        pull_number: pullNumber,
        per_page: 100,
      });
      return files.map((f) => ({
        filename: f.filename,
        status: f.status,
        additions: f.additions,
        deletions: f.deletions,
        changes: f.changes,
        previous_filename: f.previous_filename,
      }));
    },
  });
}
