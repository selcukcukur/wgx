/**
 * * Configuration options for clearing framebuffer attachments
 */
export interface ClearOptions {
  /**
   * Clear color (default: transparent black)
   */
  color?: [number, number, number, number]

  /**

   * Optional depth clear value

   */
  depth?: number

  /**

   * Optional stencil clear value

   */
  stencil?: number
}

/**
 * Clear selected framebuffer attachments
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `options` – Clear color, depth, and stencil values
 *
 * **Usage**
 * ```ts
 * clear(context, {
 *   color: [0, 0, 0, 1],
 *   depth: 1
 * })
 * ```
 */
export function clear(
  context: WebGL2RenderingContext,
  options: ClearOptions = {}
): void {
  const { color = [0, 0, 0, 0], depth, stencil } = options
  let mask = context.COLOR_BUFFER_BIT

  // Configure the color attachment clear value
  context.clearColor(...color)

  // Include the depth attachment when a value is provided
  if (depth !== undefined) {
    context.clearDepth(depth)
    mask |= context.DEPTH_BUFFER_BIT
  }

  // Include the stencil attachment when a value is provided
  if (stencil !== undefined) {
    context.clearStencil(stencil)
    mask |= context.STENCIL_BUFFER_BIT
  }

  // Clear all selected attachments in a single operation
  context.clear(mask)
}
