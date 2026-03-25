import { z } from "zod";

const envSchema = z.object({
  GITHUB_APP_ID: z.string().min(1),
  GITHUB_APP_PRIVATE_KEY: z.string().min(1),
  GITHUB_WEBHOOK_SECRET: z.string().min(1),
  ANTHROPIC_API_KEY: z.string().min(1),
  DAYTONA_API_KEY: z.string().min(1),
  DAYTONA_API_URL: z.string().url().default("https://app.daytona.io/api"),
  DAYTONA_TARGET: z.string().default("us"),
  MAX_AGENT_STEPS: z.coerce.number().default(20),
  REVIEW_TIMEOUT_MS: z.coerce.number().default(240_000),
});

function loadConfig() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error(
      "Missing or invalid environment variables:",
      parsed.error.flatten().fieldErrors
    );
    throw new Error("Invalid environment configuration");
  }
  return {
    github: {
      appId: parsed.data.GITHUB_APP_ID,
      privateKey: parsed.data.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, "\n"),
      webhookSecret: parsed.data.GITHUB_WEBHOOK_SECRET,
    },
    anthropic: {
      apiKey: parsed.data.ANTHROPIC_API_KEY,
    },
    daytona: {
      apiKey: parsed.data.DAYTONA_API_KEY,
      apiUrl: parsed.data.DAYTONA_API_URL,
      target: parsed.data.DAYTONA_TARGET,
    },
    agent: {
      maxSteps: parsed.data.MAX_AGENT_STEPS,
      timeoutMs: parsed.data.REVIEW_TIMEOUT_MS,
    },
  };
}

export type Config = ReturnType<typeof loadConfig>;

let _config: Config | null = null;

export function getConfig(): Config {
  if (!_config) {
    _config = loadConfig();
  }
  return _config;
}
