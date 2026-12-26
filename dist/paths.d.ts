import type { MiddlewareHandler } from "hono";
/** Whether a path is one of `blocked` or below it, however it is spelled. A path with an encoded separator always is. */
export declare function isBlockedPath(pathname: string, blocked: readonly string[]): boolean;
/** Answers 404 for the paths of `blocked`, given in lower case, and everything below them. */
export declare function blockPaths(blocked: readonly string[]): MiddlewareHandler;
