import type { Context, MiddlewareHandler } from "hono";
/** An `oidc_tokens` binding: Cloudflare's signed statement of which Worker this is. */
export interface CardBinding {
    getToken(): Promise<string>;
}
/** Vercel's Trusted Sources read the card from this header. */
export declare const CARD_HEADER = "x-vercel-trusted-oidc-idp-token";
export declare function getCard(binding: CardBinding | undefined): Promise<string | null>;
declare module "hono" {
    interface ContextVariableMap {
        card: string;
    }
}
/** Without a card the request ends here, so none goes out unauthenticated. */
export declare function identityCard(binding: (c: Context) => CardBinding | undefined): MiddlewareHandler;
