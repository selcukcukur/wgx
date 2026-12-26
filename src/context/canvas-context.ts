import type { BaseOptions } from "../option"
import { handleError } from "../utility/handle-error"

/**
 * Configuration options for creating a WebGL2 context
 */
export interface CanvasContextOptions extends WebGLContextAttributes, BaseOptions {}

/**
 * Object-style configuration for creating a WebGL2 context
 */
export interface CanvasContextInput {
  /**
   * Canvas that owns the WebGL2 drawing buffer
   */
  canvas: HTMLCanvasElement

  /**
   * Context attributes and error-handling behavior
   */
  options?: CanvasContextOptions
}

/**
 * Safely obtain a WebGL2 rendering context from a canvas element
 *
 * **Parameters**
 * - `canvas` – Target canvas element to initialize WebGL2 on
 * - `options` – Optional context configuration
 *    - `*` – Inherits all standard WebGL2 context attributes
 *    - `strict` – Throw error if WebGL2 cannot be created (default: false)
 *
 * **Usage**
 * ```ts
 * // Silent mode (default): returns null if WebGL2 cannot be created
 * const context = createCanvasContext(canvas)
 *
 * // Strict mode: throws an error if WebGL2 cannot be created
 * const context = createCanvasContext(canvas, { antialias: true, strict: true })
 *
 * // Object-style call
 * const glFromObject = createCanvasContext({ canvas, options: { alpha: false } })
 * ```
 */
export function createCanvasContext(input: CanvasContextInput): WebGL2RenderingContext | null
export function createCanvasContext(canvas: HTMLCanvasElement, options?: CanvasContextOptions): WebGL2RenderingContext | null
export function createCanvasContext(
  input: HTMLCanvasElement | CanvasContextInput,
  legacyOptions: CanvasContextOptions = {}
): WebGL2RenderingContext | null {
  const wrapped = "canvas" in input
  const canvas = wrapped ? input.canvas : input
  const options = wrapped ? input.options ?? {} : legacyOptions
  const { strict = false, ...attributes } = options

  // Request a WebGL2 context using the provided context attributes
  const context = canvas.getContext("webgl2", attributes)

  // Delegate failure handling to the centralized error helper
  if (!context) {
    handleError({
      subject : "webgl2",
      context : {
        action  : "initialization",
        result  : "Failed to initialize WebGL2 context.",
        details : "This browser, device, or context configuration does not support WebGL2."
      },
      strict
    })
  }

  // Return the created WebGL2 context or null in silent mode
  return context
}
