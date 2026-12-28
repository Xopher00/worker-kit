import type { CardBinding } from "./card.js";

/** Real identity cards exist only on Cloudflare. */
export const fakeCard = (token = "card"): CardBinding => ({ getToken: async () => token });

/**
 * A request's context as Access leaves it, for `app.request(url, init, env, context)` or `worker.fetch`.
 * Without `email` it is a service token's. Pass `createExecutionContext()` as `context` to wait for its tasks.
 */
export function accessContext(
  aud: string,
  email?: string,
  context: object = { waitUntil() {}, passThroughOnException() {} },
): ExecutionContext {
  const access = { aud, getIdentity: async () => (email === undefined ? undefined : { email }) };
  return Object.defineProperty(context, "access", { value: access }) as ExecutionContext;
}
