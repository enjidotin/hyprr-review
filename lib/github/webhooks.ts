import { createHmac, timingSafeEqual } from "crypto";
import { getConfig } from "../config";

export function verifyWebhookSignature(
  payload: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;

  const config = getConfig();
  const expected =
    "sha256=" +
    createHmac("sha256", config.github.webhookSecret)
      .update(payload)
      .digest("hex");

  try {
    return timingSafeEqual(
      Buffer.from(signatureHeader),
      Buffer.from(expected)
    );
  } catch {
    return false;
  }
}

export interface PRWebhookPayload {
  action: string;
  installation: { id: number };
  repository: {
    full_name: string;
    owner: { login: string };
    name: string;
  };
  pull_request: {
    number: number;
    head: { sha: string; ref: string };
    base: { ref: string };
    draft: boolean;
    title: string;
    body: string | null;
  };
}

const REVIEWABLE_ACTIONS = new Set(["opened", "synchronize", "reopened"]);

export function isReviewablePREvent(
  event: string,
  payload: PRWebhookPayload
): boolean {
  return (
    event === "pull_request" &&
    REVIEWABLE_ACTIONS.has(payload.action) &&
    !payload.pull_request.draft
  );
}
