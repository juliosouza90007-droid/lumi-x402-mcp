import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { after, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  APIS,
  PAYMENT_METADATA,
} from "../src/catalog.js";
import { PAY_TO, USDC_BASE, NETWORK, FACILITATOR } from "../src/constants.js";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const serverEntry = path.join(root, "dist", "index.js");

const EXPECTED_TOOLS = [
  "list_x402_apis",
  "check_apis_health",
  "get_x402_payment_guide",
  "get_farol_latam_teaser",
  "get_perps_pulse_teaser",
  "get_poly_edge_teaser",
  "get_yield_radar_teaser",
  "get_br_intel_teaser",
  "get_site_intel_teaser",
] as const;

const startedPids = new Set<number>();

function parseText(result: { content: Array<{ type: string; text?: string }>; isError?: boolean }): unknown {
  assert.equal(result.isError ?? false, false, "tool returned isError=true");
  const text = result.content
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("\n");
  assert.ok(text.length > 0, "tool returned no text content");
  return JSON.parse(text);
}

function assertX402Block(x402: any, apiId?: string): void {
  assert.equal(x402.payTo, PAY_TO);
  assert.equal(x402.asset, USDC_BASE);
  assert.equal(x402.network, NETWORK);
  assert.equal(x402.facilitator, FACILITATOR);
  assert.equal(x402.scheme, "exact");
  assert.ok(Array.isArray(x402.paidRoutes) && x402.paidRoutes.length >= 2);
  for (const route of x402.paidRoutes) {
    assert.equal(route.payTo, PAY_TO);
    assert.equal(route.asset, USDC_BASE);
    assert.equal(route.network, NETWORK);
    assert.equal(route.facilitator, FACILITATOR);
    assert.equal(route.currency, "USDC");
    assert.match(String(route.atomicAmount), /^[0-9]+$/);
    assert.ok(typeof route.priceUsdc === "number" && route.priceUsdc > 0);
    assert.match(String(route.url), /^https:\/\/[a-z0-9-]+\.8qk1thp1\.workers\.dev\//);
  }
  if (apiId) {
    assert.ok(String(x402.openapi).startsWith(`https://${apiId}.`));
    assert.ok(String(x402.wellKnownX402).endsWith("/.well-known/x402"));
  }
}

async function withClient<T>(fn: (client: Client, transport: StdioClientTransport) => Promise<T>): Promise<T> {
  assert.ok(existsSync(serverEntry), `missing compiled server at ${serverEntry}; run npm run build`);
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverEntry],
    stderr: "pipe",
    cwd: root,
  });
  const client = new Client({ name: "lumi-x402-mcp-e2e", version: "1.0.0" });
  try {
    await client.connect(transport);
    const pid = transport.pid;
    if (typeof pid === "number") startedPids.add(pid);
    return await fn(client, transport);
  } finally {
    try {
      await client.close();
    } catch {
      await transport.close().catch(() => undefined);
    }
  }
}

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

test("stdio MCP server lists tools and returns live teasers with intact x402 metadata", async () => {
  await withClient(async (client, transport) => {
    const listed = await client.listTools();
    const names = listed.tools.map((tool) => tool.name).sort();
    assert.deepEqual(names, [...EXPECTED_TOOLS].sort());
    assert.equal(listed.tools.length, EXPECTED_TOOLS.length);

    const catalog = parseText(await client.callTool({ name: "list_x402_apis", arguments: {} })) as any;
    assert.equal(catalog.payment.payTo, PAY_TO);
    assert.equal(catalog.payment.asset, USDC_BASE);
    assert.equal(catalog.payment.network, NETWORK);
    assert.equal(catalog.payment.facilitator, FACILITATOR);
    assert.equal(catalog.apis.length, 6);
    const ids = catalog.apis.map((api: { id: string }) => api.id);
    assert.deepEqual(ids, APIS.map((api) => api.id));
    for (const api of catalog.apis) {
      assertX402Block({ ...PAYMENT_METADATA, paidRoutes: api.paidRoutes, openapi: api.free.openapi, wellKnownX402: api.free.wellKnownX402 }, api.id);
      assert.ok(api.free.teaser.endsWith("/v1/teaser"));
      assert.ok(api.free.wellKnownX402.endsWith("/.well-known/x402"));
    }
    const farol = catalog.apis.find((api: { id: string }) => api.id === "farol-latam");
    assert.equal(farol.free.health, "https://farol-latam.8qk1thp1.workers.dev/v1/saude");
    const sessao = farol.paidRoutes.find((r: { path: string }) => r.path === "/v1/sessao");
    const ticker = farol.paidRoutes.find((r: { path: string }) => r.path === "/v1/ticker/{codigo}");
    assert.equal(sessao.priceUsdc, 0.15);
    assert.equal(sessao.atomicAmount, "150000");
    assert.equal(ticker.priceUsdc, 0.03);
    assert.equal(ticker.atomicAmount, "30000");

    const health = parseText(await client.callTool({ name: "check_apis_health", arguments: {} })) as any;
    assert.equal(health.results.length, 6, JSON.stringify(health, null, 2));
    assert.equal(health.allHealthy, true, JSON.stringify(health, null, 2));
    for (const row of health.results) {
      assert.equal(row.ok, true, JSON.stringify(row, null, 2));
      assert.equal(row.httpStatus, 200);
      assert.equal(row.body.ok, true);
      assert.ok(row.body.produto);
    }

    const farolTeaser = parseText(await client.callTool({ name: "get_farol_latam_teaser", arguments: {} })) as any;
    assert.equal(farolTeaser.ok, true);
    assert.equal(farolTeaser.httpStatus, 200);
    assert.equal(farolTeaser.fetchedFrom, "https://farol-latam.8qk1thp1.workers.dev/v1/teaser");
    assert.equal(farolTeaser.teaser.produto, "Farol LatAm");
    assert.equal(farolTeaser.teaser.tipo, "teaser");
    assert.ok(farolTeaser.teaser.vies_win);
    assertX402Block(farolTeaser.x402, "farol-latam");
    assert.equal(farolTeaser.x402.paidRoutes.length, 3);

    const brTeaser = parseText(await client.callTool({ name: "get_br_intel_teaser", arguments: {} })) as any;
    assert.equal(brTeaser.ok, true);
    assert.equal(brTeaser.httpStatus, 200);
    assert.equal(brTeaser.fetchedFrom, "https://br-intel.8qk1thp1.workers.dev/v1/teaser");
    assert.equal(brTeaser.teaser.produto, "BR Intel");
    assert.equal(brTeaser.teaser.tipo, "teaser");
    assert.ok("selic_meta_pct" in brTeaser.teaser || "ptax_usdbrl" in brTeaser.teaser || "tickers" in brTeaser.teaser);
    assertX402Block(brTeaser.x402, "br-intel");
    const macro = brTeaser.x402.paidRoutes.find((r: { path: string }) => r.path === "/v1/macro");
    const cnpj = brTeaser.x402.paidRoutes.find((r: { path: string }) => r.path === "/v1/cnpj/{cnpj}");
    assert.equal(macro.priceUsdc, 0.04);
    assert.equal(macro.atomicAmount, "40000");
    assert.equal(cnpj.priceUsdc, 0.06);
    assert.equal(cnpj.atomicAmount, "60000");

    assert.ok(typeof transport.pid === "number");
  });
});

after(async () => {
  // Give the stdio child a moment to exit after client.close(), then fail if anything remains.
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    const alive = [...startedPids].filter(processAlive);
    if (alive.length === 0) return;
    await delay(100);
  }
  const leftover = [...startedPids].filter(processAlive);
  for (const pid of leftover) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // ignore
    }
  }
  assert.equal(leftover.length, 0, `MCP server child process still running: ${leftover.join(", ")}`);
});
