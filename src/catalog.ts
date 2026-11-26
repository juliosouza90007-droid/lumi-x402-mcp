import {
  FACILITATOR,
  NETWORK,
  PAY_TO,
  SCHEME,
  USDC_BASE,
  USDC_DECIMALS,
} from "./constants.js";

export type QueryParam = {
  name: string;
  in: "query" | "path";
  required: boolean;
  description: string;
};

export type PaidRoute = {
  method: "GET";
  path: string;
  url: string;
  description: string;
  priceUsdc: number;
  atomicAmount: string;
  parameters: QueryParam[];
};

export type ApiEntry = {
  id: string;
  name: string;
  description: string;
  baseUrl: string;
  host: string;
  tags: string[];
  healthPath: string;
  healthUrl: string;
  teaserPath: "/v1/teaser";
  teaserUrl: string;
  teaserTool: string;
  paidRoutes: PaidRoute[];
  openapiUrl: string;
  x402Url: string;
  llmsTxtUrl: string;
  homepageUrl: string;
};

const HOST_SUFFIX = "8qk1thp1.workers.dev";

function api(
  id: string,
  name: string,
  description: string,
  tags: string[],
  healthPath: string,
  teaserTool: string,
  paidRoutes: Omit<PaidRoute, "url">[],
): ApiEntry {
  const host = `${id}.${HOST_SUFFIX}`;
  const baseUrl = `https://${host}`;
  return {
    id,
    name,
    description,
    baseUrl,
    host,
    tags,
    healthPath,
    healthUrl: `${baseUrl}${healthPath}`,
    teaserPath: "/v1/teaser",
    teaserUrl: `${baseUrl}/v1/teaser`,
    teaserTool,
    paidRoutes: paidRoutes.map((route) => ({
      ...route,
      url: `${baseUrl}${route.path}`,
    })),
    openapiUrl: `${baseUrl}/openapi.json`,
    x402Url: `${baseUrl}/.well-known/x402`,
    llmsTxtUrl: `${baseUrl}/llms.txt`,
    homepageUrl: `${baseUrl}/`,
  };
}

/**
 * Live catalog captured from each API's `/.well-known/x402` on 2026-11-26
 * (America/Sao_Paulo). Prices, paths and `payTo` must stay in lockstep with
 * production; do not accept caller-supplied hosts or URLs.
 */
export const APIS: readonly ApiEntry[] = [
  api(
    "farol-latam",
    "Farol LatAm",
    "Brazil/LatAm cross-asset session intelligence (B3, ADRs, FX, official macro, Polymarket).",
    ["market-data", "brazil", "b3", "latam", "intelligence"],
    "/v1/saude",
    "get_farol_latam_teaser",
    [
      {
        method: "GET",
        path: "/v1/sessao",
        description: "Full session pack",
        priceUsdc: 0.15,
        atomicAmount: "150000",
        parameters: [
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
      {
        method: "GET",
        path: "/v1/desvios",
        description: "Open deviations",
        priceUsdc: 0.08,
        atomicAmount: "80000",
        parameters: [
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
      {
        method: "GET",
        path: "/v1/ticker/{codigo}",
        description: "Ticker enrichment",
        priceUsdc: 0.03,
        atomicAmount: "30000",
        parameters: [
          { name: "codigo", in: "path", required: true, description: "B3 ticker code, for example VALE3." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
    ],
  ),
  api(
    "perps-pulse",
    "Perps Pulse",
    "On-demand funding rates, annualized carry, mark/index basis and crowded-trade signals from Hyperliquid, Binance, OKX and Bybit public APIs.",
    ["crypto", "perps", "funding", "x402"],
    "/v1/health",
    "get_perps_pulse_teaser",
    [
      {
        method: "GET",
        path: "/v1/funding",
        description: "Live cross-exchange funding, annualized carry and basis for major perps.",
        priceUsdc: 0.05,
        atomicAmount: "50000",
        parameters: [
          { name: "symbol", in: "query", required: false, description: "Optional symbol filter, for example BTC." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
      {
        method: "GET",
        path: "/v1/carry-opportunities",
        description: "Ranked carry and cross-venue funding spreads above a minimum annualized threshold.",
        priceUsdc: 0.1,
        atomicAmount: "100000",
        parameters: [
          { name: "min_ann_pct", in: "query", required: false, description: "Optional minimum annualized carry percentage." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
    ],
  ),
  api(
    "poly-edge",
    "Poly Edge",
    "On-demand Polymarket scanner: top active markets by volume, bid-ask spreads, mispricing flags, and high-conviction vs uncertain regimes.",
    ["prediction-markets", "polymarket", "odds", "x402"],
    "/v1/health",
    "get_poly_edge_teaser",
    [
      {
        method: "GET",
        path: "/v1/markets",
        description: "Top active Polymarket markets with live spread, mid and implied odds.",
        priceUsdc: 0.05,
        atomicAmount: "50000",
        parameters: [
          { name: "category", in: "query", required: false, description: "Optional market category filter." },
          { name: "limit", in: "query", required: false, description: "Optional result limit." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
      {
        method: "GET",
        path: "/v1/opportunities",
        description: "Markets with wide spreads, mid-vs-last gaps, or extreme implied odds.",
        priceUsdc: 0.1,
        atomicAmount: "100000",
        parameters: [
          { name: "min_volume_24h", in: "query", required: false, description: "Optional minimum 24h volume filter." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
    ],
  ),
  api(
    "yield-radar",
    "Yield Radar",
    "On-demand DeFiLlama enrichment: filters low-TVL and mercenary APY traps, and scores real base-vs-reward yield across major chains.",
    ["defi", "yield", "stablecoins", "x402"],
    "/v1/health",
    "get_yield_radar_teaser",
    [
      {
        method: "GET",
        path: "/v1/stablecoins",
        description: "Risk-adjusted stablecoin yields with TVL floor and mercenary-reward flags.",
        priceUsdc: 0.05,
        atomicAmount: "50000",
        parameters: [
          { name: "chain", in: "query", required: false, description: "Optional chain filter." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
      {
        method: "GET",
        path: "/v1/top-yields",
        description: "Top major-asset and stable yields ranked by risk-adjusted score.",
        priceUsdc: 0.08,
        atomicAmount: "80000",
        parameters: [
          { name: "chain", in: "query", required: false, description: "Optional chain filter." },
          { name: "limit", in: "query", required: false, description: "Optional result limit." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
    ],
  ),
  api(
    "br-intel",
    "BR Intel",
    "Enriquecimento sob demanda com BrasilAPI, séries oficiais do BCB (Selic, IPCA, PTAX) e cotações públicas da B3 via brapi.",
    ["brazil", "macro", "cnpj", "b3", "x402"],
    "/v1/health",
    "get_br_intel_teaser",
    [
      {
        method: "GET",
        path: "/v1/macro",
        description: "Snapshot macro oficial (Selic, IPCA, PTAX) e recorte B3.",
        priceUsdc: 0.04,
        atomicAmount: "40000",
        parameters: [
          { name: "include", in: "query", required: false, description: "Optional section include filter." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
      {
        method: "GET",
        path: "/v1/cnpj/{cnpj}",
        description: "Enriquecimento cadastral de um CNPJ via BrasilAPI (exemplo: Banco do Brasil).",
        priceUsdc: 0.06,
        atomicAmount: "60000",
        parameters: [
          { name: "cnpj", in: "path", required: true, description: "14-digit Brazilian CNPJ number." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
    ],
  ),
  api(
    "site-intel",
    "Site Intel",
    "On-demand inspection of any public domain: security headers, robots.txt, llms.txt, /.well-known/x402, SEO tags and latency.",
    ["security", "seo", "llms", "x402"],
    "/v1/health",
    "get_site_intel_teaser",
    [
      {
        method: "GET",
        path: "/v1/audit",
        description: "Full live audit of a public domain: headers, robots, llms.txt, x402 and SEO tags.",
        priceUsdc: 0.05,
        atomicAmount: "50000",
        parameters: [
          { name: "domain", in: "query", required: true, description: "Public hostname or URL to inspect (ports 80/443 only)." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
      {
        method: "GET",
        path: "/v1/ai-readiness",
        description: "AI-readiness score from llms.txt, robots, structured data, x402 and security.",
        priceUsdc: 0.05,
        atomicAmount: "50000",
        parameters: [
          { name: "domain", in: "query", required: true, description: "Public hostname or URL to inspect (ports 80/443 only)." },
          { name: "lang", in: "query", required: false, description: "Optional response language." },
        ],
      },
    ],
  ),
] as const;

export const API_BY_ID: ReadonlyMap<string, ApiEntry> = new Map(APIS.map((entry) => [entry.id, entry]));

export const ALLOWED_HOSTS: ReadonlySet<string> = new Set(APIS.map((entry) => entry.host));

/** Exact HTTPS URLs this server is allowed to fetch (health + teaser only). */
export const ALLOWED_FETCH_URLS: ReadonlySet<string> = new Set(
  APIS.flatMap((entry) => [entry.healthUrl, entry.teaserUrl]),
);

export const PAYMENT_METADATA = {
  scheme: SCHEME,
  network: NETWORK,
  networkName: "Base",
  asset: USDC_BASE,
  assetName: "USD Coin",
  assetDecimals: USDC_DECIMALS,
  payTo: PAY_TO,
  facilitator: FACILITATOR,
} as const;

export function paymentMetadataFor(api: ApiEntry) {
  return {
    ...PAYMENT_METADATA,
    paidRoutes: api.paidRoutes.map((route) => ({
      method: route.method,
      path: route.path,
      url: route.url,
      description: route.description,
      priceUsdc: route.priceUsdc,
      atomicAmount: route.atomicAmount,
      currency: "USDC",
      network: NETWORK,
      asset: USDC_BASE,
      payTo: PAY_TO,
      facilitator: FACILITATOR,
      scheme: SCHEME,
      parameters: route.parameters,
    })),
    openapi: api.openapiUrl,
    wellKnownX402: api.x402Url,
    llmsTxt: api.llmsTxtUrl,
  };
}

export function listApisPayload() {
  return {
    server: "lumi-x402-mcp",
    version: "1.0.0",
    payment: PAYMENT_METADATA,
    notice:
      "All MCP tools in this server are free. Paid x402 routes live on the APIs themselves and settle in USDC on Base. Content is informational, not financial advice.",
    apis: APIS.map((api) => ({
      id: api.id,
      name: api.name,
      description: api.description,
      baseUrl: api.baseUrl,
      tags: api.tags,
      free: {
        health: api.healthUrl,
        teaser: api.teaserUrl,
        homepage: api.homepageUrl,
        openapi: api.openapiUrl,
        wellKnownX402: api.x402Url,
        llmsTxt: api.llmsTxtUrl,
      },
      teaserTool: api.teaserTool,
      paidRoutes: paymentMetadataFor(api).paidRoutes,
    })),
  };
}

export function paymentGuidePayload() {
  return {
    title: "How to pay for Lumi x402 API routes",
    settlement: PAYMENT_METADATA,
    steps: [
      "Use the free MCP tools in this server (list_x402_apis, check_apis_health, get_*_teaser, get_x402_payment_guide). They never charge and never accept caller-supplied URLs.",
      "Inspect a live teaser, /openapi.json and /.well-known/x402 on the API you need. Confirm price, network eip155:8453 (Base), USDC contract and payTo before paying.",
      "Call a paid route with HTTP GET. Without a valid payment, the API returns HTTP 402 Payment Required and a PAYMENT-REQUIRED challenge (x402 v2, scheme exact).",
      "Pay the exact atomic USDC amount advertised for that route on Base (USDC has 6 decimals: 0.05 USDC = 50000). Send only to payTo 0xe8dfd0cd39e0eb030ca1c819f36e10b6502a1c9b.",
      "Retry the same GET including the payment proof in the request headers expected by the API (PAYMENT-SIGNATURE / X-PAYMENT), using facilitator https://facilitator.payai.network.",
      "Do not overpay, do not switch networks, and do not send funds to any other address. This MCP server never constructs, signs, or broadcasts transactions and never handles private keys.",
    ],
    headersHint: [
      "Content-Type",
      "PAYMENT-SIGNATURE",
      "Payment-Signature",
      "X-PAYMENT",
      "X-Payment",
      "PAYMENT-REQUIRED",
    ],
    disclaimer:
      "API responses are informational and are not a recommendation to buy, sell, or hold any asset. Site Intel audits public HTTP(S) endpoints only and is not a penetration test or security certification.",
  };
}
