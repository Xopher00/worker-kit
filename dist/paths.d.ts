import type { MiddlewareHandler } from "hono";
/** Answers 404 for the paths of `blocked`, given in lower case, and everything below them. */
export declare function blockPaths(blocked: readonly string[]): MiddlewareHandler;
