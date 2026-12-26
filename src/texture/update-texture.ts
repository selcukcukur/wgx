/**
 * Update an existing texture with new image data
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `texture` – Existing WebGLTexture
 * - `image` – New source image
 *
 * **Usage**
 * ```ts
 * updateTexture(context, texture, videoElement)
 * ```
 */
export function updateTexture(
  context: WebGL2RenderingContext,
  texture: WebGLTexture,
  image: TexImageSource
): void {
  context.bindTexture(context.TEXTURE_2D, texture)
  context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, image)
  context.bindTexture(context.TEXTURE_2D, null)
}
