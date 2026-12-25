import { defineConfig } from "vitest/config";
import { workerTests } from "./src/vitest.js";

export default defineConfig({ plugins: [workerTests("./test/wrangler.jsonc")] });
