import { after } from "next/server";
import { NextRequest } from "next/server";
import {
  verifyWebhookSignature,
  isReviewablePREvent,
  type PRWebhookPayload,
} from "@/lib/github/webhooks";
import { reviewPullRequest } from "@/lib/agent/review-agent";
import { getInstallationOctokit } from "@/lib/github/app-auth";

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("x-hub-signature-256");

  if (!verifyWebhookSignature(body, signature)) {
    return new Response("Invalid signature", { status: 401 });
  }

  const event = request.headers.get("x-github-event") ?? "";
  const payload: PRWebhookPayload = JSON.parse(body);

  if (!isReviewablePREvent(event, payload)) {
    return new Response("Ignored", { status: 200 });
  }

  const { installation, repository, pull_request } = payload;
  const owner = repository.owner.login;
  const repo = repository.name;
  const pullNumber = pull_request.number;
  const headSha = pull_request.head.sha;
  const headRef = pull_request.head.ref;

  const octokit = getInstallationOctokit(installation.id);

  // Schedule the review to run after the response is sent
  after(async () => {
    try {
      await reviewPullRequest({
        octokit,
        installationId: installation.id,
        owner,
        repo,
        pullNumber,
        headSha,
        headRef,
        prTitle: pull_request.title,
        prBody: pull_request.body,
      });
    } catch (error) {
      console.error(
        `[PR #${pullNumber}] Review failed for ${owner}/${repo}:`,
        error
      );
    }
  });

  return new Response("Accepted", { status: 202 });
}
