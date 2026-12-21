import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

const publicAssets = new Set(["/codex.webp", "/codex-mark.png", "/favicon.svg", "/hackathon-prompt.md"]);

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    const response = await runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
    const pathname = new URL(request.url).pathname;
    const outgoing = new Response(response.body, response);
    // Vinext replaces route cache headers when rendering dynamic HTML.
    if (!pathname.startsWith("/_next/static/") && !publicAssets.has(pathname)) {
      outgoing.headers.set("Cache-Control", "private, no-store");
    }
    outgoing.headers.set("X-Content-Type-Options", "nosniff");
    outgoing.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    return outgoing;
  },
};

export default worker;
