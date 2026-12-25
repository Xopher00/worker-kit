import type { MiddlewareHandler } from "hono";
import { CARD_HEADER } from "./card.js";

/** Headers a client could use to pose as a proxy, to claim an address, or to pass for someone Access let in. */
const CLAIMS =
  /^(host|forwarded|x-forwarded-.*|x-real-ip|x-real-port|true-client-ip|x-client-ip|x-original-url|x-rewrite-url|x-vercel-.*|cf-access-.*)$/;
const CLOUDFLARE_COOKIE = /^(CF_|__cf)/;
const VERCEL_COOKIE = /^_vercel_/;

const plain = (status: number, text: string) => new Response(text, { status });

export function edgeGuard(): MiddlewareHandler {
  return async (c, next) => {
    const url = new URL(c.req.url);
    if (url.protocol !== "https:") return plain(403, "HTTPS required");
    if (!c.req.raw.headers.get("cf-connecting-ip")) return plain(400, "Bad Request");
    // Vercel reads its bypass controls from the query string too.
    if ([...url.searchParams.keys()].some((name) => name.toLowerCase().startsWith("x-vercel-"))) return plain(400, "Bad Request");
    await next();
  };
}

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

function originOf(address: string | undefined): URL | null {
  if (!address || !URL.canParse(address)) return null;
  const url = new URL(address);
  return url.protocol === "https:" && url.pathname === "/" && !url.search ? url : null;
}

function requestHeaders(request: Request, options: ForwardOptions): Headers {
  const headers = new Headers();
  const allowed = options.allowHeaders?.map((name) => name.toLowerCase());
  for (const [name, value] of request.headers) {
    if (CLAIMS.test(name) || options.dropHeaders?.test(name) || (allowed && !allowed.includes(name))) continue;
    if (name !== "cookie") {
      headers.append(name, value);
      continue;
    }
    const cookies = value.split(";").map((one) => one.trim());
    const kept = cookies.filter((one) => one && !CLOUDFLARE_COOKIE.test(one)).join("; ");
    if (kept) headers.set("cookie", kept);
  }
  for (const [name, value] of Object.entries(options.headers ?? {})) headers.set(name, value);
  if (options.card) headers.set(CARD_HEADER, options.card);
  return headers;
}

function clientResponse(upstream: Response, target: URL, client: URL, cookies: ForwardOptions["cookies"]): Response {
  const response = new Response(upstream.body, upstream);
  for (const name of [...response.headers.keys()]) if (name.startsWith("x-vercel-")) response.headers.delete(name);
  response.headers.delete("server");
  const set = response.headers.getSetCookie();
  response.headers.delete("set-cookie");
  if (cookies !== "none") for (const one of set) if (!VERCEL_COOKIE.test(one)) response.headers.append("set-cookie", one);
  // A redirect to the origin would reveal its name and end at its login wall.
  const location = response.headers.get("location");
  if (location && URL.canParse(location, target)) {
    const to = new URL(location, target);
    if (to.origin === target.origin) response.headers.set("location", client.origin + to.pathname + to.search + to.hash);
  }
  return response;
}

/** Hono's `proxy()` builds a new response, which would lose a WebSocket. */
export async function forward(request: Request, options: ForwardOptions): Promise<Response> {
  const target = originOf(options.origin);
  if (!target) {
    console.error("the origin is not an https address");
    return plain(503, "Service Unavailable");
  }
  const client = new URL(request.url);
  // Assigned, never resolved: "//other.host/x" resolved against the origin would replace the host.
  target.pathname = options.path ?? client.pathname;
  target.search = client.search;

  const init: RequestInit = { method: request.method, headers: requestHeaders(request, options), redirect: "manual" };
  if (request.method !== "GET" && request.method !== "HEAD") init.body = request.body;
  const fetcher: typeof fetch = options.fetcher ?? ((input, given) => fetch(input, given));
  let upstream: Response;
  try {
    upstream = await fetcher(target, init);
  } catch (error) {
    console.error("the origin was not reached", error);
    return plain(502, "Bad Gateway");
  }
  // A copy of a 101 loses its WebSocket.
  return upstream.status === 101 ? upstream : clientResponse(upstream, target, client, options.cookies);
}
