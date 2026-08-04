/**
 * * Configuration options for issuing a WebGL2 draw call
 */
export interface DrawOptions {
  /**
   * Primitive mode, for example `TRIANGLES`
   */
  mode: number

  /**

   * Number of vertices or indices to draw

   */
  count: number

  /**

   * First vertex for non-indexed drawing (default: 0)

   */
  first?: number

  /**

   * Index type for indexed drawing

   */
  type?: number

  /**

   * Index buffer byte offset (default: 0)

   */
  offset?: number

  /**

   * Number of instances to draw (default: 1)

   */
  instances?: number
}

/**
 * Issue an array, indexed, or instanced WebGL2 draw call
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `options` – Draw configuration
 *    - `mode` – Primitive mode
 *    - `count` – Number of vertices or indices
 *    - `type` – Optional index type for indexed drawing
 *    - `instances` – Number of instances (default: 1)
 *
 * **Usage**
 * ```ts
 * draw(context, { mode: context.TRIANGLES, count: 3 })
 * draw(context, {
 *   mode: context.TRIANGLES,
 *   count: 36,
 *   type: context.UNSIGNED_SHORT,
 *   instances: 100
 * })
 * ```
 */
export function draw(
  context: WebGL2RenderingContext,
  options: DrawOptions
): void {
  const { mode, count, first = 0, type, offset = 0, instances = 1 } = options

  // Reject invalid ranges before issuing a GPU command
  if (count < 0 || instances < 1) {
    throw new RangeError("Draw count must be non-negative and instances must be positive.")
  }

  // Dispatch indexed drawing when an index type is provided
  if (type !== undefined) {
    if (instances > 1) context.drawElementsInstanced(mode, count, type, offset, instances)
    else context.drawElements(mode, count, type, offset)
    return
  }

  // Dispatch non-indexed drawing
  if (instances > 1) context.drawArraysInstanced(mode, first, count, instances)
  else context.drawArrays(mode, first, count)
}
