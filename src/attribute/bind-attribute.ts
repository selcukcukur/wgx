import type { BaseOptions } from "../option"

import { validateAttribute } from "./validate-attribute"

/**
 * Configuration options for binding a vertex attribute
 */
export interface BindAttributeOptions extends BaseOptions {
  /**
   * Attribute name in the shader (e.g. "aPosition")
   */
  name: string

  /**
   * Number of components per attribute (e.g. 2 for vec2, 3 for vec3)
   */
  size: number

  /**
   * Data type of each component (e.g. context.FLOAT)
   */
  type: number

  /**
   * Byte offset between consecutive attributes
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
   * Normalize integer data values to [0,1] or [-1,1]
   *
   * @default false
   */
  normalize?: boolean

  /**
   * Divisor for instanced rendering (WebGL2)
   *
   * @default 0
   */
  divisor?: number

  /**
   * Force integer attribute binding (WebGL2)
   *
   * When omitted, the shader attribute type is detected automatically
   */
  integer?: boolean
}

/**
 * Bind a vertex attribute to the currently bound buffer
 *
 * **Parameters**
 * - `context` – Target WebGL rendering context (WebGL2)
 * - `program` – Linked shader program
 * - `options` – Attribute binding configuration
 *    - `name` – Attribute name in the shader (e.g. "aPosition")
 *    - `size` – Number of components per attribute (e.g. 2 for vec2, 3 for vec3)
 *    - `type` – Data type of each component (e.g. context.FLOAT, context.UNSIGNED_BYTE)
 *    - `stride` – Byte offset between consecutive attributes (optional, default: 0)
 *    - `offset` – Byte offset of the first component (optional, default: 0)
 *    - `strict` – Throw error if attribute is not found (optional, default: false)
 *    - `normalize` – Normalize integer data values to [0,1] or [-1,1] (optional, default: false, WebGL2)
 *    - `divisor` – Divisor for instanced rendering (optional, default: 0, WebGL2)
 *    - `integer` – Force integer attribute binding; otherwise infer it from shader metadata (optional, WebGL2)
 *
 * **Usage**
 * ```ts
 * // Vertex shader example:
 * // in vec3 aPosition;
 *
 * // Bind the "aPosition" attribute to a buffer (float attribute)
 * bindAttribute(context, program, { name: "aPosition", size: 3, type: context.FLOAT })
 *
 * // Enforce strict mode: throw error if missing
 * bindAttribute(context, program, {
 *   name: "aPosition",
 *   size: 3,
 *   type: context.FLOAT,
 *   strict: true
 * })
 *
 * // Normalize unsigned byte colors to [0,1]
 * bindAttribute(context, program, {
 *   name: "aColor",
 *   size: 4,
 *   type: context.UNSIGNED_BYTE,
 *   normalize: true
 * })
 *
 * // Integer attribute binding (WebGL2)
 * // attribute ivec4 aBoneIDs;
 * bindAttribute(context, program, {
 *   name: "aBoneIDs",
 *   size: 4,
 *   type: context.UNSIGNED_BYTE,
 *   integer: true
 * })
 *
 * // Instanced rendering (WebGL2)
 * bindAttribute(context, program, {
 *   name: "aOffset",
 *   size: 2,
 *   type: context.FLOAT,
 *   divisor: 1
 * })
 * ```
 */
export function bindAttribute(
  context: WebGL2RenderingContext,
  program: WebGLProgram,
  options: BindAttributeOptions
): void {
  // Extract attribute options from the provided configuration
  const {
    name,
    size,
    type,
    stride = 0,
    offset = 0,
    divisor = 0,
    normalize = false,
    integer,
    strict = false
  } = options

  // Validate attribute existence and get its location in the shader program
  const location = validateAttribute(context, program, { name, strict })

  // Only proceed if the attribute exists
  if (location !== -1) {
    // Enable the vertex attribute array at the given location
    context.enableVertexAttribArray(location)

    let isIntegerAttribute = integer ?? false

    if (integer === undefined) {
      // Active-attribute metadata is indexed independently from shader locations
      const activeCount = context.getProgramParameter(program, context.ACTIVE_ATTRIBUTES) as number
      for (let index = 0; index < activeCount; index += 1) {
        const attributeInfo = context.getActiveAttrib(program, index)
        if (!attributeInfo || attributeInfo.name !== name) continue

        isIntegerAttribute =
          attributeInfo.type === context.INT ||
          attributeInfo.type === context.INT_VEC2 ||
          attributeInfo.type === context.INT_VEC3 ||
          attributeInfo.type === context.INT_VEC4 ||
          attributeInfo.type === context.UNSIGNED_INT ||
          attributeInfo.type === context.UNSIGNED_INT_VEC2 ||
          attributeInfo.type === context.UNSIGNED_INT_VEC3 ||
          attributeInfo.type === context.UNSIGNED_INT_VEC4
        break
      }
    }

    if (isIntegerAttribute && "vertexAttribIPointer" in context) {
      // WebGL2: bind integer attribute (ivec/uvec types)
      context.vertexAttribIPointer(location, size, type, stride, offset)
    } else {
      // Default: bind float attribute (vec types)
      context.vertexAttribPointer(location, size, type, normalize, stride, offset)
    }

    // WebGL2: support instanced rendering (per-instance attributes)
    if ("vertexAttribDivisor" in context && divisor > 0) {
      context.vertexAttribDivisor(location, divisor)
    }
  }
}
