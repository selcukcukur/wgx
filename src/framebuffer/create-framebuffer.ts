import type { BaseOptions } from "../option"
import { deleteFramebuffer } from "./delete-framebuffer"

/**

 * * Configuration options for creating a texture-backed framebuffer

 */
export interface FramebufferOptions extends BaseOptions {
  /**
   * Framebuffer width in pixels
   */
  width: number

  /**

   * Framebuffer height in pixels

   */
  height: number

  /**

   * Texture internal format (default: `RGBA`)

   */
  internalFormat?: number

  /**

   * Texture data format (default: `RGBA`)

   */
  format?: number

  /**

   * Texture data type (default: `UNSIGNED_BYTE`)

   */
  type?: number

  /**

   * Create a depth renderbuffer (default: true)

   */
  depth?: boolean

  /**

   * Texture minification filter (default: `LINEAR`)

   */
  minFilter?: number

  /**

   * Texture magnification filter (default: `LINEAR`)

   */
  magFilter?: number
}

/**

 * * Resources owned by a texture-backed framebuffer

 */
export interface FramebufferResource {
  framebuffer: WebGLFramebuffer
  texture: WebGLTexture
  depth: WebGLRenderbuffer | null
  width: number
  height: number
}

/**
 * Create a texture-backed framebuffer with an optional depth buffer
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `options` – Framebuffer configuration
 *    - `width` – Framebuffer width in pixels
 *    - `height` – Framebuffer height in pixels
 *    - `depth` – Create a depth renderbuffer (default: true)
 *    - `strict` – Throw error if creation fails (default: false)
 *
 * **Usage**
 * ```ts
 * const framebuffer = createFramebuffer(context, {
 *   width: 1024,
 *   height: 1024,
 *   depth: true,
 *   strict: true
 * })
 * ```
 */
export function createFramebuffer(
  context: WebGL2RenderingContext,
  options: FramebufferOptions
): FramebufferResource | null {
  const {
    width,
    height,
    internalFormat = context.RGBA,
    format = context.RGBA,
    type = context.UNSIGNED_BYTE,
    depth: useDepth = true,
    minFilter = context.LINEAR,
    magFilter = context.LINEAR,
    strict = false
  } = options

  // Validate the target dimensions before allocating GPU resources
  if (width <= 0 || height <= 0) {
    if (strict) throw new RangeError("Framebuffer dimensions must be greater than zero.")
    return null
  }
  // Allocate the framebuffer and its color texture
  const framebuffer = context.createFramebuffer()
  const texture = context.createTexture()
  if (!framebuffer || !texture) {
    if (framebuffer) context.deleteFramebuffer(framebuffer)
    if (texture) context.deleteTexture(texture)
    if (strict) throw new Error("Failed to allocate framebuffer resources.")
    return null
  }
  // Preserve the active framebuffer binding
  const previousFramebuffer = context.getParameter(context.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
  context.bindFramebuffer(context.FRAMEBUFFER, framebuffer)
  context.bindTexture(context.TEXTURE_2D, texture)
  context.texImage2D(context.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, null)
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, minFilter)
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, magFilter)
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE)
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE)
  context.framebufferTexture2D(context.FRAMEBUFFER, context.COLOR_ATTACHMENT0, context.TEXTURE_2D, texture, 0)

  // Allocate and attach the optional depth renderbuffer
  let depth: WebGLRenderbuffer | null = null
  if (useDepth) {
    depth = context.createRenderbuffer()
    if (depth) {
      context.bindRenderbuffer(context.RENDERBUFFER, depth)
      context.renderbufferStorage(context.RENDERBUFFER, context.DEPTH_COMPONENT16, width, height)
      context.framebufferRenderbuffer(context.FRAMEBUFFER, context.DEPTH_ATTACHMENT, context.RENDERBUFFER, depth)
    }
  }
  // Validate completeness before restoring the previous bindings
  const complete = context.checkFramebufferStatus(context.FRAMEBUFFER) === context.FRAMEBUFFER_COMPLETE
  context.bindTexture(context.TEXTURE_2D, null)
  context.bindRenderbuffer(context.RENDERBUFFER, null)
  context.bindFramebuffer(context.FRAMEBUFFER, previousFramebuffer)
  if (!complete) {
    deleteFramebuffer(context, { framebuffer, texture, depth, width, height })
    if (strict) throw new Error("Framebuffer is incomplete.")
    return null
  }
  return { framebuffer, texture, depth, width, height }
}
