import type { BaseOptions } from "../option"
import { handleError } from "../utility/handle-error"
import { getUniformLocation } from "../utility/get-uniform-location"

/**
 * Configuration options for setting a matrix uniform
 */
export interface UniformMatrixOptions extends BaseOptions {
  /**
   * Uniform name in the shader
   */
  name: string

  /**
   * Matrix values as a Float32Array
   */
  matrix: Float32Array

  /**
   * Whether to transpose the matrix before uploading
   *
   * @default false
   */
  transpose?: boolean
}

/**
 * Set a matrix uniform (mat2, mat3, mat4, or WebGL2 non-square variants) in a WebGL2 shader program
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context (WebGL2 required for non-square matrices)
 * - `program` – Linked shader program
 * - `options` – Configuration object
 *    - `name` – Uniform name in the shader
 *    - `matrix` – Matrix as a Float32Array
 *    - `transpose` – Whether to transpose the matrix (default: false)
 *    - `strict` – Throw error if uniform location or type is not found (default: false)
 *
 * **Usage**
 * ```ts
 * // mat2 (2×2 identity matrix)
 * const mat2 = new Float32Array([1, 0, 0, 1])
 * setUniformMatrix(context, program, { name: "uMat2", matrix: mat2 })
 *
 * // mat3 (3×3 identity matrix with strict mode)
 * const mat3 = new Float32Array([1,0,0, 0,1,0, 0,0,1])
 * setUniformMatrix(context, program, { name: "uMat3", matrix: mat3, strict: true })
 *
 * // mat4 (4×4 identity matrix with transpose)
 * const mat4 = new Float32Array([
 *   1,0,0,0,
 *   0,1,0,0,
 *   0,0,1,0,
 *   0,0,0,1
 * ])
 * setUniformMatrix(context, program, { name: "uMat4", matrix: mat4, transpose: true })
 *
 * // WebGL2: mat2x3
 * const mat2x3 = new Float32Array([1,0,0, 0,1,0])
 * setUniformMatrix(gl2Context, program, { name: "uMat2x3", matrix: mat2x3 })
 *
 * // WebGL2: mat3x2
 * const mat3x2 = new Float32Array([1,0,0, 0,1,0])
 * setUniformMatrix(gl2Context, program, { name: "uMat3x2", matrix: mat3x2 })
 *
 * // WebGL2: mat2x4
 * const mat2x4 = new Float32Array([1,0,0,0, 0,1,0,0])
 * setUniformMatrix(gl2Context, program, { name: "uMat2x4", matrix: mat2x4 })
 *
 * // WebGL2: mat4x2
 * const mat4x2 = new Float32Array([1,0, 0,1, 0,0, 0,0])
 * setUniformMatrix(gl2Context, program, { name: "uMat4x2", matrix: mat4x2 })
 *
 * // WebGL2: mat3x4
 * const mat3x4 = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0])
 * setUniformMatrix(gl2Context, program, { name: "uMat3x4", matrix: mat3x4 })
 *
 * // WebGL2: mat4x3
 * const mat4x3 = new Float32Array([1,0,0, 0,1,0, 0,0,1, 0,0,0])
 * setUniformMatrix(gl2Context, program, { name: "uMat4x3", matrix: mat4x3 })
 * ```
 */
export function setUniformMatrix(
  context: WebGL2RenderingContext,
  program: WebGLProgram,
  options: UniformMatrixOptions
): void {
  const { name, matrix, transpose = false, strict = false } = options

  // Get the uniform location from the shader program by name
  const location = getUniformLocation(context, program, name)

  // If the uniform location is not found, handle the error
  if (location === null) {
    handleError({
      subject : "uniform",
      context : {
        action  : "setUniformMatrix",
        result  : `Uniform "${name}" not found in shader program`
      },
      strict  : strict
    })
    return
  }

  // Query the program for the number of active uniforms
  const numUniforms = context.getProgramParameter(program, context.ACTIVE_UNIFORMS)

  // Iterate through active uniforms to find the one matching the given name
  let uniformInfo: WebGLActiveInfo | null = null
  for (let i = 0; i < numUniforms; i++) {
    const info = context.getActiveUniform(program, i)
    if (info?.name === name) {
      uniformInfo = info
      break
    }
  }

  // If no uniform info is found, handle the error
  if (!uniformInfo) {
    handleError({
      subject : "uniform",
      context : {
        action  :"setUniformMatrix",
        result  :`Uniform info for "${name}" not found`,
      },
      strict  : strict
    })
    return
  }

  // Dispatch to the correct WebGL2 function based on the uniform type
  switch (uniformInfo.type) {
    // Square matrices (available in WebGL2)
    case context.FLOAT_MAT2:
      context.uniformMatrix2fv(location, transpose, matrix)
      break
    case context.FLOAT_MAT3:
      context.uniformMatrix3fv(location, transpose, matrix)
      break
    case context.FLOAT_MAT4:
      context.uniformMatrix4fv(location, transpose, matrix)
      break

    // Non-square matrices (available only in WebGL2)
    case context.FLOAT_MAT2x3:
      context.uniformMatrix2x3fv(location, transpose, matrix)
      break
    case context.FLOAT_MAT3x2:
      context.uniformMatrix3x2fv(location, transpose, matrix)
      break
    case context.FLOAT_MAT2x4:
      context.uniformMatrix2x4fv(location, transpose, matrix)
      break
    case context.FLOAT_MAT4x2:
      context.uniformMatrix4x2fv(location, transpose, matrix)
      break
    case context.FLOAT_MAT3x4:
      context.uniformMatrix3x4fv(location, transpose, matrix)
      break
    case context.FLOAT_MAT4x3:
      context.uniformMatrix4x3fv(location, transpose, matrix)
      break

    // If the type is unsupported, handle the error
    default:
      handleError({
        subject : "uniform",
        context : {
          action  :"setUniformMatrix",
          result  :`Unsupported matrix type for uniform "${name}"`
        },
        strict  : strict
      })
  }
}
