import type { MiddlewareHandler } from "hono";

/** The path as a lenient server might read it: decoded once, backslashes as slashes, "." and ".." applied. */
function cleanPath(pathname: string): string {
  const segments: string[] = [];
  for (const segment of decodeURIComponent(pathname).replaceAll("\\", "/").split("/")) {
    if (segment === "..") segments.pop();
    else if (segment !== "" && segment !== ".") segments.push(segment);
  }
  return `/${segments.join("/")}`.toLowerCase();
}

/** Whether a path is one of `blocked` or below it, however it is spelled. A path with an encoded separator always is. */
export function isBlockedPath(pathname: string, blocked: readonly string[]): boolean {
  if (/%2f|%5c/i.test(pathname)) return true;
  let path: string;
  try {
    path = cleanPath(pathname);
  } catch {
    return true;
  }
  return blocked.some((one) => path === one || path.startsWith(`${one}/`));
}

/** Answers 404 for the paths of `blocked`, given in lower case, and everything below them. */
export function blockPaths(blocked: readonly string[]): MiddlewareHandler {
  return async (c, next) => {
    if (isBlockedPath(new URL(c.req.url).pathname, blocked)) return new Response("Not Found", { status: 404 });
    await next();
  };
}
