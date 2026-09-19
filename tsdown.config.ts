import { defineConfig } from "tsdown"

/**
 * Build every public WGX entrypoint for ESM and CommonJS consumers
 */
export default defineConfig({
  // Keep every documented package subpath as an explicit public entrypoint
  entry: [
    "src/index.ts",
    "src/*/index.ts",
  ],

  // Preserve public subpath directories relative to the source root
  root: "src",

  // Write distributable artifacts into the package output directory
  outDir: "dist",

  // Compile referenced modules independently so subpath imports stay lightweight
  unbundle: true,

  // Support modern ESM consumers while retaining the existing CommonJS surface
  format: ["esm", "cjs"],

  // WGX targets browser graphics APIs rather than Node-specific runtime behavior
  platform: "browser",

  // Remove stale artifacts before every build
  clean: true,

  // Match the package's browser-facing JavaScript baseline
  target: "es2022",

  // Generate source maps for compiled runtime modules
  sourcemap: true,

  // Emit TypeScript declarations with matching declaration source maps
  dts: {
    sourcemap: true,
  },

  // Remove unreachable and unused code during compilation
  treeshake: true,
})
