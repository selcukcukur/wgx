/**
 * Execute work with a vertex array bound and restore the previous binding
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `vertexArray` – Vertex array object to bind
 * - `renderCallback` – Callback executed while the vertex array is active
 *
 * **Usage**
 * ```ts
 * withVertexArray(context, vertexArray, () => {
 *   draw(context, { mode: context.TRIANGLES, count: 3 })
 * })
 * ```
 */
export function withVertexArray<T>(
  context: WebGL2RenderingContext,
  vertexArray: WebGLVertexArrayObject | null,
  renderCallback: () => T
): T {
  const previous = context.getParameter(context.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null
  context.bindVertexArray(vertexArray)

  try {
    return renderCallback()
  } finally {
    context.bindVertexArray(previous)
  }
}
