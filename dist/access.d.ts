import type { Context, MiddlewareHandler } from "hono";
export interface AccessSettings {
    aud: string | string[] | undefined;
    /** When named, only this person is admitted, and a missing value refuses everyone. */
    email?: string | undefined;
}
export type AccessRefusal = 401 | 403 | 503;
export interface AccessOptions {
    /** Answers in place of the plain refusal. */
    refuse?: (status: AccessRefusal) => Response;
}
declare module "hono" {
    interface ContextVariableMap {
        /** `getIdentity()` gives undefined for a service token, which is no person. */
        access: CloudflareAccessContext;
    }
}
export declare function accessLogin(settings: (c: Context) => AccessSettings, { refuse }?: AccessOptions): MiddlewareHandler;
