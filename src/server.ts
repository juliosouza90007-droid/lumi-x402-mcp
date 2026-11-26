import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  APIS,
  listApisPayload,
  paymentGuidePayload,
  paymentMetadataFor,
  type ApiEntry,
} from "./catalog.js";
import { SERVER_NAME, SERVER_TITLE, SERVER_VERSION } from "./constants.js";
import { SafeFetchError, safeGetJson } from "./safe-fetch.js";

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const LIVE_READ_ONLY = {
  ...READ_ONLY,
  openWorldHint: true,
} as const;

function jsonResult(payload: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function errorResult(err: unknown) {
  const payload =
    err instanceof SafeFetchError
      ? { ok: false, error: err.code, message: err.message, httpStatus: err.httpStatus ?? null }
      : {
          ok: false,
          error: "internal_error",
          message: err instanceof Error ? err.message : String(err),
        };
  return {
    isError: true,
    content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }],
  };
}

async function teaserPayload(api: ApiEntry) {
  const fetched = await safeGetJson(api.teaserUrl);
  return {
    ok: true,
    api: {
      id: api.id,
      name: api.name,
      description: api.description,
      baseUrl: api.baseUrl,
    },
    fetchedFrom: fetched.url,
    httpStatus: fetched.httpStatus,
    latencyMs: fetched.latencyMs,
    teaser: fetched.body,
    x402: paymentMetadataFor(api),
  };
}

async function healthPayload() {
  const started = new Date().toISOString();
  const results = await Promise.all(
    APIS.map(async (api) => {
      try {
        const fetched = await safeGetJson(api.healthUrl);
        const body = fetched.body as { ok?: unknown } | null;
        const bodyOk = body !== null && typeof body === "object" && body.ok === true;
        return {
          id: api.id,
          name: api.name,
          url: api.healthUrl,
          ok: fetched.httpStatus === 200 && bodyOk,
          httpStatus: fetched.httpStatus,
          latencyMs: fetched.latencyMs,
          body: fetched.body,
        };
      } catch (err) {
        return {
          id: api.id,
          name: api.name,
          url: api.healthUrl,
          ok: false,
          httpStatus: err instanceof SafeFetchError ? (err.httpStatus ?? null) : null,
          latencyMs: null,
          error: err instanceof SafeFetchError ? err.code : "internal_error",
          message: err instanceof Error ? err.message : String(err),
        };
      }
    }),
  );

  return {
    checkedAt: started,
    allHealthy: results.every((row) => row.ok),
    results,
  };
}

export function createServer(): McpServer {
  const server = new McpServer(
    {
      name: SERVER_NAME,
      version: SERVER_VERSION,
      title: SERVER_TITLE,
    },
    {
      instructions:
        "Free MCP tools for six live Lumi x402 APIs that settle in USDC on Base. Use list_x402_apis and the get_*_teaser tools first. This server never accepts caller-supplied URLs, never holds secrets, and never pays or signs transactions.",
    },
  );

  server.registerTool(
    "list_x402_apis",
    {
      title: "List Lumi x402 APIs",
      description:
        "List the six live Lumi x402 APIs, their free teaser/health URLs, and paid USDC-on-Base routes (prices, payTo, facilitator, OpenAPI and /.well-known/x402 links). No network call.",
      annotations: READ_ONLY,
    },
    async () => jsonResult(listApisPayload()),
  );

  server.registerTool(
    "check_apis_health",
    {
      title: "Check API health",
      description:
        "Fetch the live health endpoint of each of the six APIs (Farol LatAm uses /v1/saude; the others use /v1/health) from fixed hosts only, with a 15s timeout.",
      annotations: LIVE_READ_ONLY,
    },
    async () => {
      try {
        return jsonResult(await healthPayload());
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.registerTool(
    "get_x402_payment_guide",
    {
      title: "x402 payment guide",
      description:
        "Explain how an agent pays the exact USDC amount on Base (eip155:8453) for a paid Lumi route, including payTo, USDC contract, PayAI facilitator, and 402 retry headers. This tool never signs or sends a payment.",
      annotations: READ_ONLY,
    },
    async () => jsonResult(paymentGuidePayload()),
  );

  for (const api of APIS) {
    server.registerTool(
      api.teaserTool,
      {
        title: `${api.name} teaser`,
        description: `Fetch the live free teaser at ${api.teaserUrl} and return the real JSON plus x402 payment metadata for ${api.name}'s paid routes (USDC on Base, payTo, facilitator, OpenAPI and /.well-known/x402).`,
        annotations: LIVE_READ_ONLY,
      },
      async () => {
        try {
          return jsonResult(await teaserPayload(api));
        } catch (err) {
          return errorResult(err);
        }
      },
    );
  }

  return server;
}
