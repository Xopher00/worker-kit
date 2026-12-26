/** Runs a Worker's tests in Cloudflare's own runtime, with local stores. No test reaches a live resource. */
export declare const workerTests: (configPath?: string) => import("vite").Plugin<any>;
