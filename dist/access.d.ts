import type { Context, MiddlewareHandler } from "hono";
export interface AccessSettings {
    team: string | undefined;
    aud: string | string[] | undefined;
    email?: string;
}
export declare function accessLogin(settings: (c: Context) => AccessSettings): MiddlewareHandler;
