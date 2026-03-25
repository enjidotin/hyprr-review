# hyprr-review

AI-powered GitHub PR review bot that automatically reviews all pull requests across a GitHub org. Uses an agentic loop with code execution to provide thorough, context-aware reviews.

## How it works

1. A **GitHub App** is installed on your org, subscribing to `pull_request` events
2. When a PR is opened/updated, a webhook hits the Next.js API route
3. A **ToolLoopAgent** (Vercel AI SDK) with Claude Sonnet 4.5 orchestrates the review
4. The agent reads the diff, examines files, runs tests/lint in a **Daytona sandbox**, and posts its review

## Agent tools

| Tool | Description |
|------|-------------|
| `listChangedFiles` | List all files changed in the PR with status and line counts |
| `getDiff` | Get the unified diff (with optional path filtering) |
| `getFileContent` | Read any file at the PR's head commit |
| `executeCode` | Run shell commands in a sandboxed Daytona environment |
| `searchCode` | Grep the codebase for patterns |
| `postReviewComment` | Post inline comments on specific diff lines |
| `postReview` | Submit the final review (approve/request changes/comment) |

## Stack

- **Next.js** (App Router) — webhook endpoint
- **Vercel AI SDK** (`ToolLoopAgent`) — agent orchestration
- **Anthropic Claude Sonnet 4.5** — LLM
- **Daytona SDK** — sandboxed code execution (clone, test, lint, typecheck)
- **Octokit** — GitHub API (App auth with short-lived installation tokens)

## Setup

### 1. Create a GitHub App

Go to your org's **Settings > Developer settings > GitHub Apps > New GitHub App**:

- **Webhook URL**: `https://<your-vercel-domain>/api/webhook`
- **Webhook secret**: generate a random string
- **Permissions**:
  - Pull requests: Read & Write
  - Contents: Read
  - Metadata: Read (auto-included)
- **Subscribe to events**: Pull request
- Generate a **private key** and download it

### 2. Set environment variables

Copy `.env.local.example` to `.env.local` and fill in the values:

```bash
cp .env.local.example .env.local
```

| Variable | Description |
|----------|-------------|
| `GITHUB_APP_ID` | Your GitHub App's ID |
| `GITHUB_APP_PRIVATE_KEY` | The downloaded private key (replace newlines with `\n`) |
| `GITHUB_WEBHOOK_SECRET` | The webhook secret you set |
| `ANTHROPIC_API_KEY` | Your Anthropic API key |
| `DAYTONA_API_KEY` | Your Daytona API key |
| `DAYTONA_API_URL` | Daytona API URL (default: `https://app.daytona.io/api`) |
| `DAYTONA_TARGET` | Daytona target region (default: `us`) |

Optional:

| Variable | Default | Description |
|----------|---------|-------------|
| `MAX_AGENT_STEPS` | `20` | Max LLM calls per review |
| `REVIEW_TIMEOUT_MS` | `240000` | Timeout per review (ms) |

### 3. Deploy

```bash
# Install dependencies
npm install

# Local development
npm run dev

# Deploy to Vercel (Pro plan required for 500s function timeout)
vercel deploy --prod
```

### 4. Install the GitHub App

Go to your GitHub App's page and click **Install App**, then select your org and choose which repos to cover (or all repos).

## Architecture

```
GitHub PR event
  → POST /api/webhook
    → Verify HMAC-SHA256 signature
    → Filter: opened | synchronize | reopened (skip drafts)
    → after() → async review
      → Create Daytona sandbox
      → Clone repo via sandbox.git.clone()
      → ToolLoopAgent runs review loop (up to 20 steps)
      → Post inline comments + final review
      → Destroy sandbox
```

## Project structure

```
app/
  api/webhook/route.ts        # Webhook handler
lib/
  config.ts                   # Env validation (zod)
  github/
    app-auth.ts               # GitHub App JWT + installation tokens
    webhooks.ts               # Signature verification + payload types
  agent/
    review-agent.ts           # ToolLoopAgent orchestration
    prompts.ts                # System prompt
    tools/
      list-changed-files.ts
      get-diff.ts
      get-file-content.ts
      execute-code.ts
      search-code.ts
      post-review-comment.ts
      post-review.ts
  sandbox/
    daytona.ts                # Sandbox lifecycle (create, clone, destroy)
```

## License

MIT
