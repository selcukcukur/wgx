import { createWebGL2Backend } from "./webgl2-backend"
import { createWebGPUBackend } from "./webgpu-backend"
import type { CreateWGXOptions, WGXDevice } from "./type"

/**
 * Create a backend-neutral graphics device for one canvas
 *
 * **Parameters**
 * - `options` – Device and presentation configuration
 *    - `canvas` – Canvas used as the presentation surface
 *    - `backend` – `auto`, `webgpu`, or `webgl2` (default: `auto`)
 *    - `powerPreference` – Preferred GPU power profile
 *    - `webgl2` – Additional WebGL2 context attributes used by fallback
 *    - `webgpu` – WebGPU presentation options
 *
 * **Notes**
 * - `auto` attempts WebGPU first and falls back to WebGL2
 * - Explicit backend selection never silently switches to another backend
 * - The returned device owns every resource created through its high-level API
 *
 * **Usage**
 * ```ts
 * const wgx = await createWGX({
 *   canvas,
 *   backend: "auto",
 *   powerPreference: "high-performance"
 * })
 *
 * console.log(wgx.backend)
 * ```
 */
export async function createWGX(options: CreateWGXOptions): Promise<WGXDevice> {
  const backend = options.backend ?? "auto"

  if (backend === "auto" || backend === "webgpu") {
    try {
      const device = await createWebGPUBackend(options)
      if (device) return device
    } catch (error) {
      if (backend === "webgpu") throw error
    }

    if (backend === "webgpu") {
      throw new Error("WGX could not initialize the requested WebGPU backend.")
    }
  }

  if (backend === "auto" || backend === "webgl2") {
    const device = createWebGL2Backend(options)
    if (device) return device
    if (backend === "webgl2") {
      throw new Error("WGX could not initialize the requested WebGL2 backend.")
    }
  }

  throw new Error("WGX could not initialize WebGPU or WebGL2 on this canvas.")
}
