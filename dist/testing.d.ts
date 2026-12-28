import type { CardBinding } from "./card.js";
/** Real identity cards exist only on Cloudflare. */
export declare const fakeCard: (token?: string) => CardBinding;
/**
 * A request's context as Access leaves it, for `app.request(url, init, env, context)` or `worker.fetch`.
 * Without `email` it is a service token's. Pass `createExecutionContext()` as `context` to wait for its tasks.
 */
export declare function accessContext(aud: string, email?: string, context?: object): ExecutionContext;
