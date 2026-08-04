/**
 * Set the WebGL2 viewport to the drawing buffer or explicit dimensions
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `width` – Viewport width (default: drawing buffer width)
 * - `height` – Viewport height (default: drawing buffer height)
 *
 * **Usage**
 * ```ts
 * setViewport(context)
 * setViewport(context, 1920, 1080)
 * ```
 */
export function setViewport(
  context: WebGL2RenderingContext,
  width = context.canvas.width,
  height = context.canvas.height
): void {
  context.viewport(0, 0, width, height)
}
