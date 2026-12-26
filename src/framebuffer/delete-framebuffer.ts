import type { FramebufferResource } from "./create-framebuffer"

/**
 * Delete a texture-backed framebuffer and free its GPU resources
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `resource` – Framebuffer resource to delete
 *
 * **Usage**
 * ```ts
 * deleteFramebuffer(context, framebuffer)
 * ```
 */
export function deleteFramebuffer(context: WebGL2RenderingContext, resource: FramebufferResource): void {
  if (resource.depth) context.deleteRenderbuffer(resource.depth)
  context.deleteTexture(resource.texture)
  context.deleteFramebuffer(resource.framebuffer)
}
