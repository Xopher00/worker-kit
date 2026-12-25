import { cloudflareTest } from "@cloudflare/vitest-plugin";

/** Runs a Worker's tests in Cloudflare's own runtime, with local stores. No test reaches a live resource. */
export const workerTests = (configPath = "./wrangler.jsonc") => cloudflareTest({ wrangler: { configPath }, remoteBindings: false });
