const DEFAULT_GITHUB_OWNER = "erickrodricosta";
const DEFAULT_GITHUB_REPO = "RankingFicDevIA";
const DEFAULT_GITHUB_WORKFLOW = "atualizar-ranking.yml";
const DEFAULT_GITHUB_REF = "main";
const CRON_EXPRESSION = "0 22 * * 1-5";

/**
 * Reads at most `maxBytes` bytes from an error response body and cancels the stream.
 */
async function readBoundedErrorText(response, maxBytes = 1024) {
  if (!response?.body) {
    return "";
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (totalBytes < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      const remaining = maxBytes - totalBytes;
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        totalBytes += remaining;
        break;
      }

      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

function getTargetConfig(env) {
  return {
    owner: env?.GITHUB_OWNER || DEFAULT_GITHUB_OWNER,
    repo: env?.GITHUB_REPO || DEFAULT_GITHUB_REPO,
    workflow: env?.GITHUB_WORKFLOW || DEFAULT_GITHUB_WORKFLOW,
    ref: env?.GITHUB_REF || DEFAULT_GITHUB_REF,
  };
}

export default {
  async scheduled(controller, env, ctx) {
    const { owner, repo, workflow, ref } = getTargetConfig(env);
    const cron = controller?.cron || CRON_EXPRESSION;
    const scheduledTime = Number.isFinite(controller?.scheduledTime)
      ? new Date(controller.scheduledTime).toISOString()
      : new Date().toISOString();

    const token = env?.GITHUB_TOKEN;
    if (!token) {
      console.error(
        JSON.stringify({
          level: "error",
          event: "missing_secret",
          secret: "GITHUB_TOKEN",
          cron,
          scheduledTime,
        })
      );
      throw new Error("Missing GITHUB_TOKEN secret");
    }

    const endpoint = `https://api.github.com/repos/${owner}/${repo}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        "User-Agent": "ranking-fic-dev-ia-cron-worker",
      },
      body: JSON.stringify({ ref }),
    });

    if (!response.ok) {
      const errorBody = await readBoundedErrorText(response, 1024);
      console.error(
        JSON.stringify({
          level: "error",
          event: "workflow_dispatch_failed",
          status: response.status,
          errorBody,
          cron,
          scheduledTime,
          owner,
          repo,
          workflow,
          ref,
        })
      );
      throw new Error(`GitHub workflow_dispatch failed with HTTP ${response.status}`);
    }

    await response.body?.cancel().catch(() => {});
    console.log(
      JSON.stringify({
        level: "info",
        event: "workflow_dispatch_triggered",
        status: response.status,
        cron,
        scheduledTime,
        owner,
        repo,
        workflow,
        ref,
      })
    );
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      const { owner, repo, workflow, ref } = getTargetConfig(env);
      return Response.json(
        {
          ok: true,
          service: "ranking-fic-dev-ia-cron",
          cron: CRON_EXPRESSION,
          target: `${owner}/${repo}@${ref}:${workflow}`,
        },
        { status: 200 }
      );
    }

    return Response.json({ ok: false, error: "Not found" }, { status: 404 });
  },
};
