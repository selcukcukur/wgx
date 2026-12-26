import type { BaseOptions } from "../option"

export interface TextureOptions extends BaseOptions {
  internalFormat?: number
  format?: number
  type?: number
  wrapS?: number
  wrapT?: number
  minFilter?: number
  magFilter?: number
  generateMipmap?: boolean
}

/**
 * Create and initialize a 2D texture
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `image` – Source image (HTMLImageElement, HTMLCanvasElement, HTMLVideoElement, HTMLCanvasElement, etc.)
 * - `options` – Optional texture configuration:
 *   - `internalFormat` – Internal format (default: `context.RGBA`)
 *   - `format` – Format (default: `context.RGBA`)
 *   - `type` – Data type (default: `context.UNSIGNED_BYTE`)
 *   - `wrapS` – Horizontal wrapping mode (default: `context.CLAMP_TO_EDGE`)
 *   - `wrapT` – Vertical wrapping mode (default: `context.CLAMP_TO_EDGE`)
 *   - `minFilter` – Minification filter (default: `context.LINEAR`)
 *   - `magFilter` – Magnification filter (default: `context.LINEAR`)
 *   - `generateMipmap` – Whether to generate mipmaps (default: `false`)
 *
 * **Usage**
 * ```ts
 * // Fragment shader example:
 * // uniform sampler2D uTexture;
 *
 * // Load an image and create a texture with default parameters
 * const texture = createTexture2D(context, image)
 *
 * // Or customize parameters (e.g. repeat wrapping and mipmaps)
 * const texture = createTexture2D(context, image, {
 *   wrapS: context.REPEAT,
 *   wrapT: context.REPEAT,
 *   minFilter: context.LINEAR_MIPMAP_LINEAR,
 *   generateMipmap: true
 * })
 *
 * // Bind texture to unit 0 and assign sampler
 * context.activeTexture(context.TEXTURE0)
 * context.bindTexture(context.TEXTURE_2D, texture)
 * setUniformSampler(context, program, "uTexture", 0)
 * ```
 */
export function createTexture2D(
  context: WebGL2RenderingContext,
  image: TexImageSource | null,
  options: TextureOptions = {}
): WebGLTexture | null {
  const {
    internalFormat = context.RGBA,
    format = context.RGBA,
    type = context.UNSIGNED_BYTE,
    wrapS = context.CLAMP_TO_EDGE,
    wrapT = context.CLAMP_TO_EDGE,
    minFilter = context.LINEAR,
    magFilter = context.LINEAR,
    generateMipmap = false,
    strict = false
  } = options

  const texture = context.createTexture()
  if (!texture) {
    if (strict) throw new Error("Failed to create texture")
    return null
  }

  context.bindTexture(context.TEXTURE_2D, texture)
  if (image) context.texImage2D(context.TEXTURE_2D, 0, internalFormat, format, type, image)
  else context.texImage2D(context.TEXTURE_2D, 0, internalFormat, 1, 1, 0, format, type, new Uint8Array([0, 0, 0, 0]))

  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, wrapS)
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, wrapT)
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, minFilter)
  context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, magFilter)

  if (generateMipmap) {
    context.generateMipmap(context.TEXTURE_2D)
  }

  context.bindTexture(context.TEXTURE_2D, null)
  return texture
}
