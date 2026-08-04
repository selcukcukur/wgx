import type { BaseOptions } from "../option"

/**

 * * Configuration for a vertex attribute stored in an array buffer

 */
export interface VertexAttributeDescriptor {
  /**
   * * Shader attribute location
   */
  location: number

  /**

   * * Number of components per vertex

   */
  size: number

  /**

   * * Component type, for example `context.FLOAT`

   */
  type: number

  /**

   * * Source array buffer

   */
  buffer: WebGLBuffer

  /**
   * Byte distance between consecutive vertices
   *
   * @default 0
   */
  stride?: number

  /**
   * Byte offset of the first component
   *
   * @default 0
   */
  offset?: number

  /**
   * Whether fixed-point values are normalized
   *
   * @default false
   */
  normalize?: boolean

  /**
   * Use `vertexAttribIPointer` for integer shader inputs
   *
   * @default false
   */
  integer?: boolean

  /**
   * Attribute advances once per this many instances
   *
   * @default 0
   */
  divisor?: number
}

/**

 * * Configuration options for creating a WebGL2 vertex array object

 */
export interface VertexArrayOptions extends BaseOptions {
  /**
   * * Attribute layouts captured by the vertex array
   */
  attributes: VertexAttributeDescriptor[]

  /**

   * * Optional index buffer captured by the vertex array

   */
  indexBuffer?: WebGLBuffer
}

/**
 * Create and configure a WebGL2 vertex array object
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `options` – Vertex array configuration
 *    - `attributes` – Attribute layouts captured by the vertex array
 *    - `indexBuffer` – Optional index buffer captured by the vertex array
 *    - `strict` – Throw error if the vertex array cannot be created (default: false)
 *
 * **Notes**
 * - Restores the previous vertex array and array buffer bindings
 * - Supports floating-point, integer, interleaved, and instanced attributes
 *
 * **Usage**
 * ```ts
 * const vertexArray = createVertexArray(context, {
 *   attributes: [{
 *     location: 0,
 *     size: 3,
 *     type: context.FLOAT,
 *     buffer: positionBuffer
 *   }],
 *   indexBuffer,
 *   strict: true
 * })
 * ```
 */
export function createVertexArray(
  context: WebGL2RenderingContext,
  options: VertexArrayOptions
): WebGLVertexArrayObject | null {
  const { attributes, indexBuffer, strict = false } = options

  // Create a new vertex array object
  const vertexArray = context.createVertexArray()

  if (!vertexArray) {
    if (strict) throw new Error("Failed to create vertex array object.")
    return null
  }

  // Preserve the current bindings so the helper does not leak state
  const previousVertexArray = context.getParameter(context.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null
  const previousArrayBuffer = context.getParameter(context.ARRAY_BUFFER_BINDING) as WebGLBuffer | null

  context.bindVertexArray(vertexArray)

  // Configure and capture every declared attribute
  for (const attribute of attributes) {
    const {
      location,
      size,
      type,
      buffer,
      stride = 0,
      offset = 0,
      normalize = false,
      integer = false,
      divisor = 0
    } = attribute

    context.bindBuffer(context.ARRAY_BUFFER, buffer)
    context.enableVertexAttribArray(location)

    if (integer) context.vertexAttribIPointer(location, size, type, stride, offset)
    else context.vertexAttribPointer(location, size, type, normalize, stride, offset)

    context.vertexAttribDivisor(location, divisor)
  }

  // Capture the optional element array buffer in the vertex array
  if (indexBuffer) context.bindBuffer(context.ELEMENT_ARRAY_BUFFER, indexBuffer)

  // Restore the bindings that were active before this helper was called
  context.bindVertexArray(previousVertexArray)
  context.bindBuffer(context.ARRAY_BUFFER, previousArrayBuffer)

  return vertexArray
}
