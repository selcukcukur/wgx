import type { FramebufferResource } from "./create-framebuffer"

export function deleteFramebuffer(context: WebGL2RenderingContext, resource: FramebufferResource): void {
  if (resource.depth) context.deleteRenderbuffer(resource.depth)
  context.deleteTexture(resource.texture)
  context.deleteFramebuffer(resource.framebuffer)
}
