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

const TEXT = { 401: "Unauthorized", 403: "Forbidden", 503: "Service Unavailable" };
const plain = (status: AccessRefusal) => new Response(TEXT[status], { status });

declare module "hono" {
  interface ContextVariableMap {
    /** Undefined for a service token, which is no person. */
    accessPayload: CloudflareAccessIdentity | undefined;
  }
}

/** What Access says about this request. Cloudflare sets it, so no header can forge it. */
function accessOf(c: Context): CloudflareAccessContext | undefined {
  try {
    return (c.executionCtx as { access?: CloudflareAccessContext }).access;
  } catch {
    // Hono throws when a request came without an execution context.
    return undefined;
  }
}

export function accessLogin(settings: (c: Context) => AccessSettings, { refuse = plain }: AccessOptions = {}): MiddlewareHandler {
  return async (c, next) => {
    const wanted = settings(c);
    const audiences = [wanted.aud].flat().filter(Boolean);
    const onePerson = "email" in wanted;
    if (!audiences.length || (onePerson && !wanted.email)) {
      console.error("access login is not configured");
      return refuse(503);
    }
    const access = accessOf(c);
    if (!access || !audiences.includes(access.aud)) return refuse(401);
    let identity: CloudflareAccessIdentity | undefined;
    try {
      identity = await access.getIdentity();
    } catch (error) {
      console.error("access identity could not be read", error);
      return refuse(503);
    }
    if (onePerson && identity?.email?.toLowerCase() !== wanted.email?.toLowerCase()) return refuse(403);
    c.set("accessPayload", identity);
    await next();
  };
}
