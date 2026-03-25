import { ToolLoopAgent, stepCountIs } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import type { Octokit } from "@octokit/rest";
import { getConfig } from "../config";
import { buildSystemPrompt } from "./prompts";
import {
  createReviewSandbox,
  destroySandbox,
} from "../sandbox/daytona";
import { makeListChangedFilesTool } from "./tools/list-changed-files";
import { makeGetDiffTool } from "./tools/get-diff";
import { makeGetFileContentTool } from "./tools/get-file-content";
import { makeExecuteCodeTool } from "./tools/execute-code";
import { makeSearchCodeTool } from "./tools/search-code";
import { makePostReviewCommentTool } from "./tools/post-review-comment";
import { makePostReviewTool } from "./tools/post-review";

export interface ReviewParams {
  octokit: Octokit;
  installationId: number;
  owner: string;
  repo: string;
  pullNumber: number;
  headSha: string;
  headRef: string;
  prTitle: string;
  prBody: string | null;
}

export async function reviewPullRequest(params: ReviewParams): Promise<void> {
  const config = getConfig();
  const { octokit, owner, repo, pullNumber, headSha, prTitle, prBody } =
    params;

  console.log(
    `[PR #${pullNumber}] Starting review for ${owner}/${repo}@${headSha.slice(0, 7)}`
  );

  // Check file count — skip very large PRs
  const files = await octokit.rest.pulls.listFiles({
    owner,
    repo,
    pull_number: pullNumber,
    per_page: 1,
  });
  const fileCount = files.headers["x-total-count"]
    ? parseInt(files.headers["x-total-count"] as string)
    : files.data.length;

  if (fileCount > 500) {
    await octokit.rest.pulls.createReview({
      owner,
      repo,
      pull_number: pullNumber,
      commit_id: headSha,
      event: "COMMENT",
      body: `This PR changes ${fileCount} files, which is too large for automated review. Please consider breaking it into smaller PRs.`,
    });
    return;
  }

  // Create sandbox for code execution
  const { sandbox, workDir } = await createReviewSandbox({
    installationId: params.installationId,
    owner,
    repo,
    headSha,
  });

  try {
    const agent = new ToolLoopAgent({
      model: anthropic("claude-sonnet-4-5"),
      instructions: buildSystemPrompt(owner, repo, pullNumber, prTitle, prBody),
      tools: {
        listChangedFiles: makeListChangedFilesTool(
          octokit,
          owner,
          repo,
          pullNumber
        ),
        getDiff: makeGetDiffTool(octokit, owner, repo, pullNumber),
        getFileContent: makeGetFileContentTool(octokit, owner, repo, headSha),
        executeCode: makeExecuteCodeTool(sandbox, workDir),
        searchCode: makeSearchCodeTool(sandbox, workDir),
        postReviewComment: makePostReviewCommentTool(
          octokit,
          owner,
          repo,
          pullNumber,
          headSha
        ),
        postReview: makePostReviewTool(
          octokit,
          owner,
          repo,
          pullNumber,
          headSha
        ),
      },
      stopWhen: stepCountIs(config.agent.maxSteps),
      onStepFinish: async ({ stepNumber, toolCalls, finishReason }) => {
        const toolNames = toolCalls.map((tc) => tc.toolName);
        console.log(
          `[PR #${pullNumber}] Step ${stepNumber}: ${toolNames.length > 0 ? toolNames.join(", ") : "text"} (${finishReason})`
        );
      },
    });

    await agent.generate({
      prompt: `Review PR #${pullNumber} on ${owner}/${repo}. Start by listing the changed files to understand the scope, then read the diff, examine important files for context, run tests if applicable, and submit your review.`,
      timeout: config.agent.timeoutMs,
    });

    console.log(`[PR #${pullNumber}] Review completed for ${owner}/${repo}`);
  } catch (error) {
    console.error(`[PR #${pullNumber}] Agent error:`, error);

    // Attempt to post a fallback comment if the agent fails
    try {
      await octokit.rest.pulls.createReview({
        owner,
        repo,
        pull_number: pullNumber,
        commit_id: headSha,
        event: "COMMENT",
        body: "Automated review encountered an error and could not complete. A human reviewer should review this PR.",
      });
    } catch {
      // If even the fallback fails, just log it
      console.error(`[PR #${pullNumber}] Failed to post fallback comment`);
    }
  } finally {
    await destroySandbox(sandbox);
  }
}
