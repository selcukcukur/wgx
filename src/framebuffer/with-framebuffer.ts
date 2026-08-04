import type { FramebufferResource } from "./create-framebuffer"

/**
 * Run a framebuffer render pass and restore the previous framebuffer and viewport
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `resource` – Framebuffer resource or null for the default framebuffer
 * - `renderCallback` – Callback executed while the framebuffer is active
 *
 * **Usage**
 * ```ts
 * withFramebuffer(context, framebuffer, () => {
 *   renderScene()
 * })
 * ```
 */
export function withFramebuffer<T>(
  context: WebGL2RenderingContext,
  resource: FramebufferResource | null,
  renderCallback: () => T
): T {
  // Preserve the active framebuffer and viewport
  const previousFramebuffer = context.getParameter(context.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
  const previousViewport = context.getParameter(context.VIEWPORT) as Int32Array

  // Bind the requested framebuffer and apply its dimensions
  context.bindFramebuffer(context.FRAMEBUFFER, resource?.framebuffer ?? null)
  if (resource) context.viewport(0, 0, resource.width, resource.height)

  try {
    return renderCallback()
  } finally {
    // Restore both values even when the render callback throws
    context.bindFramebuffer(context.FRAMEBUFFER, previousFramebuffer)
    context.viewport(
      previousViewport[0]!,
      previousViewport[1]!,
      previousViewport[2]!,
      previousViewport[3]!
    )
  }
}
