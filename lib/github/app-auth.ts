import { createAppAuth } from "@octokit/auth-app";
import { Octokit } from "@octokit/rest";
import { getConfig } from "../config";

export function getInstallationOctokit(installationId: number): Octokit {
  const config = getConfig();
  return new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId: config.github.appId,
      privateKey: config.github.privateKey,
      installationId,
    },
  });
}

export async function getInstallationToken(
  installationId: number
): Promise<string> {
  const config = getConfig();
  const auth = createAppAuth({
    appId: config.github.appId,
    privateKey: config.github.privateKey,
    installationId,
  });
  const { token } = await auth({ type: "installation" });
  return token;
}
