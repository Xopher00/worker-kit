import type { MiddlewareHandler } from "hono";

/** Whether a parsed path is one of `blocked` or below it. A path with an encoded separator always is. */
function isBlocked(pathname: string, blocked: readonly string[]): boolean {
  if (/%2f|%5c/i.test(pathname)) return true;
  let path: string;
  try {
    // URL parsing has already applied "." and ".." and turned backslashes into slashes.
    path = decodeURIComponent(pathname).replace(/\/+/g, "/").toLowerCase();
  } catch {
    return true;
  }
  return blocked.some((one) => path === one || path.startsWith(`${one}/`));
}

/** Answers 404 for the paths of `blocked`, given in lower case, and everything below them. */
export function blockPaths(blocked: readonly string[]): MiddlewareHandler {
  return async (c, next) => {
    if (isBlocked(new URL(c.req.url).pathname, blocked)) return new Response("Not Found", { status: 404 });
    await next();
  };
}
