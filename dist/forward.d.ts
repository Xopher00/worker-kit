import type { MiddlewareHandler } from "hono";
export declare function edgeGuard(): MiddlewareHandler;
export interface ForwardOptions {
    origin: string | undefined;
    card?: string;
    path?: string;
    allowHeaders?: string[];
    dropHeaders?: RegExp;
    headers?: Record<string, string>;
    cookies?: "pass" | "none";
    fetcher?: typeof fetch;
}
/** Hono's `proxy()` builds a new response, which would lose a WebSocket. */
export declare function forward(request: Request, options: ForwardOptions): Promise<Response>;
