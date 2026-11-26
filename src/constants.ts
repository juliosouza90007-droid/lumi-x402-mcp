/**
 * Canonical x402 payment constants, verified live on 2026-11-26 against
 * each API's `/.well-known/x402` and `/openapi.json`.
 *
 * This package never holds, reads, or transmits private keys, seeds, or
 * API secrets. `PAY_TO` is Julio Souza's public receive-only USDC address
 * on Base.
 */
export const PAY_TO = "0xe8dfd0cd39e0eb030ca1c819f36e10b6502a1c9b";
export const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const NETWORK = "eip155:8453";
export const NETWORK_NAME = "Base";
export const FACILITATOR = "https://facilitator.payai.network";
export const SCHEME = "exact";
export const USDC_DECIMALS = 6;
export const ASSET_NAME = "USD Coin";
export const ASSET_VERSION = "2";

export const FETCH_TIMEOUT_MS = 15_000;
export const FETCH_MAX_BYTES = 256 * 1024;

export const SERVER_NAME = "lumi-x402-mcp";
export const SERVER_VERSION = "1.0.0";
export const SERVER_TITLE = "Lumi x402 APIs";

export function isCanonicalPayTo(value: string | undefined | null): boolean {
  if (!value) return false;
  return value.trim().toLowerCase() === PAY_TO.toLowerCase();
}
