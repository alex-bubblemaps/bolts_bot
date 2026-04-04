import type { Chain } from "../types";

const GECKO_BASE_URL = "https://api.geckoterminal.com/api/v2";
const MAX_ADDRESSES_PER_REQUEST = 30;

const CHAIN_CONFIG: Record<Chain, { network: string; nativeMint: string }> = {
  solana: {
    network: "solana",
    nativeMint: "So11111111111111111111111111111111111111112",
  },
  ethereum: {
    network: "eth",
    nativeMint: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
  },
};

interface GeckoTokenPriceResponse {
  data: {
    attributes: {
      token_prices: Record<string, string | null>;
    };
  };
}

export async function getUsdPrices(
  tokenMints: (string | null)[],
  chain: Chain
): Promise<Map<string, number>> {
  const config = CHAIN_CONFIG[chain];
  const addresses = tokenMints.map((mint) => mint ?? config.nativeMint);
  const uniqueAddresses = [...new Set(addresses)];

  if (uniqueAddresses.length === 0) return new Map();

  const prices = new Map<string, number>();

  for (let i = 0; i < uniqueAddresses.length; i += MAX_ADDRESSES_PER_REQUEST) {
    const batch = uniqueAddresses.slice(i, i + MAX_ADDRESSES_PER_REQUEST);
    const joined = batch.join(",");
    const url = `${GECKO_BASE_URL}/simple/networks/${config.network}/token_price/${joined}`;

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`GeckoTerminal API error: ${res.status} ${await res.text()}`);
    }

    const json = (await res.json()) as GeckoTokenPriceResponse;
    const tokenPrices = json.data.attributes.token_prices;

    for (const [address, price] of Object.entries(tokenPrices)) {
      if (price !== null) {
        prices.set(address, parseFloat(price));
      }
    }

    if (i + MAX_ADDRESSES_PER_REQUEST < uniqueAddresses.length) {
      await new Promise((r) => setTimeout(r, 2100));
    }
  }

  return prices;
}

export function getPriceKey(tokenMint: string | null, chain: Chain): string {
  return tokenMint ?? CHAIN_CONFIG[chain].nativeMint;
}
