import type { Context, MiddlewareHandler } from "hono";

/** An `oidc_tokens` binding: Cloudflare's signed statement of which Worker this is. */
export interface CardBinding {
  getToken(): Promise<string>;
}

/** Vercel's Trusted Sources read the card from this header. */
export const CARD_HEADER = "x-vercel-trusted-oidc-idp-token";

export async function getCard(binding: CardBinding | undefined): Promise<string | null> {
  try {
    return (await binding?.getToken()) || null;
  } catch (error) {
    console.error("identity card not issued", error);
    return null;
  }
}

declare module "hono" {
  interface ContextVariableMap {
    card: string;
  }
}

/** Without a card the request ends here, so none goes out unauthenticated. */
export function identityCard(binding: (c: Context) => CardBinding | undefined): MiddlewareHandler {
  return async (c, next) => {
    const card = await getCard(binding(c));
    if (!card) return new Response("Service Unavailable", { status: 503 });
    c.set("card", card);
    await next();
  };
}
