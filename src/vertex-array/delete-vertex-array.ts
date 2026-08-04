/**
 * Delete a WebGL2 vertex array object
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `vertexArray` – Vertex array object to delete
 *
 * **Usage**
 * ```ts
 * deleteVertexArray(context, vertexArray)
 * ```
 */
export function deleteVertexArray(
  context: WebGL2RenderingContext,
  vertexArray: WebGLVertexArrayObject | null
): void {
  if (vertexArray) context.deleteVertexArray(vertexArray)
}
