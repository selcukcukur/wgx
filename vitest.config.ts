import { defineConfig } from "vitest/config"
import { fileURLToPath, URL } from "node:url"

export default defineConfig({
  resolve: {
    alias: { "@obvia/webgl": fileURLToPath(new URL("./src/index.ts", import.meta.url)) }
  },
  test    : {
    dir         : "./tests",
    reporters   : ["verbose"],
    globals     : true,
    testTimeout : 50000
  }
})
