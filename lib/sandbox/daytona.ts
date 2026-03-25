import { Daytona, type Sandbox } from "@daytonaio/sdk";
import { getConfig } from "../config";
import { getInstallationToken } from "../github/app-auth";

let _daytona: Daytona | null = null;

function getDaytona(): Daytona {
  if (!_daytona) {
    const config = getConfig();
    _daytona = new Daytona({
      apiKey: config.daytona.apiKey,
      apiUrl: config.daytona.apiUrl,
      target: config.daytona.target,
    });
  }
  return _daytona;
}

export interface SandboxContext {
  sandbox: Sandbox;
  workDir: string;
}

export async function createReviewSandbox(params: {
  installationId: number;
  owner: string;
  repo: string;
  headSha: string;
}): Promise<SandboxContext> {
  const daytona = getDaytona();
  const workDir = "/home/daytona/workspace";

  const sandbox = await daytona.create({
    language: "typescript",
    labels: {
      "hyprr-review": "true",
      repo: `${params.owner}/${params.repo}`,
      pr_sha: params.headSha,
    },
    autoStopInterval: 15,
    autoDeleteInterval: 30,
  });

  // Clone repo using Daytona's native git with installation token auth
  const token = await getInstallationToken(params.installationId);
  const cloneUrl = `https://x-access-token:${token}@github.com/${params.owner}/${params.repo}.git`;

  await sandbox.git.clone(
    cloneUrl,
    workDir,
    undefined, // branch
    params.headSha, // commitId — detached HEAD at this commit
    "x-access-token",
    token
  );

  return { sandbox, workDir };
}

export async function destroySandbox(sandbox: Sandbox): Promise<void> {
  const daytona = getDaytona();
  try {
    await daytona.delete(sandbox);
  } catch (error) {
    console.error(`Failed to delete sandbox ${sandbox.id}:`, error);
  }
}

export { type Sandbox } from "@daytonaio/sdk";
