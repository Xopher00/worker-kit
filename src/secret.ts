import type { Context, MiddlewareHandler } from "hono";

const digest = (text: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));

/** Compares two secrets in a time that does not tell how much of a guess matched. An unset secret matches nothing. */
export async function sameSecret(given: string | null | undefined, expected: string | undefined): Promise<boolean> {
  if (!given || !expected) return false;
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

export interface SharedSecretOptions {
  header: string;
  /** The header's whole value, for example `Bearer ${c.env.TOKEN}`; undefined when the secret is not set. */
  value: (c: Context) => string | undefined;
  refuse?: () => Response;
}

export function sharedSecret({ header, value, refuse }: SharedSecretOptions): MiddlewareHandler {
  return async (c, next) => {
    if (!(await sameSecret(c.req.raw.headers.get(header), value(c)))) {
      return refuse?.() ?? new Response("Unauthorized", { status: 401 });
    }
    await next();
  };
}
