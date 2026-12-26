/**
 * Set texture parameters (wrapping and filtering)
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `target` – Texture target (e.g. `context.TEXTURE_2D`)
 * - `wrapS` – Horizontal wrapping mode (default: `context.CLAMP_TO_EDGE`)
 * - `wrapT` – Vertical wrapping mode (default: `context.CLAMP_TO_EDGE`)
 * - `minFilter` – Minification filter (default: `context.LINEAR`)
 * - `magFilter` – Magnification filter (default: `context.LINEAR`)
 *
 * **Usage**
 * ```ts
 * context.bindTexture(context.TEXTURE_2D, texture)
 * setTextureParameters(context, context.TEXTURE_2D, context.REPEAT, context.REPEAT, context.NEAREST, context.NEAREST)
 * ```
 */
export function setTextureParameters(
  context: WebGL2RenderingContext,
  target: number,
  wrapS: number = context.CLAMP_TO_EDGE,
  wrapT: number = context.CLAMP_TO_EDGE,
  minFilter: number = context.LINEAR,
  magFilter: number = context.LINEAR
): void {
  context.texParameteri(target, context.TEXTURE_WRAP_S, wrapS)
  context.texParameteri(target, context.TEXTURE_WRAP_T, wrapT)
  context.texParameteri(target, context.TEXTURE_MIN_FILTER, minFilter)
  context.texParameteri(target, context.TEXTURE_MAG_FILTER, magFilter)
}
