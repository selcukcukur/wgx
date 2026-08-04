import type { BaseOptions } from "../option"
import { compileShader } from "../shader/compile-shader"
import { createProgram } from "./create-program"
import { linkProgram } from "./link-program"

export interface ProgramSourceOptions extends BaseOptions {
  vertex: string
  fragment: string
  attributes?: Record<string, number>
  transformFeedbackVaryings?: string[]
  transformFeedbackMode?: number
}

/**
 * Compile and link a complete WebGL2 program from GLSL sources
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `options` – Program source configuration
 *    - `vertex` – Vertex shader GLSL source
 *    - `fragment` – Fragment shader GLSL source
 *    - `attributes` – Optional attribute name-to-location mapping
 *    - `transformFeedbackVaryings` – Optional transform feedback outputs
 *    - `transformFeedbackMode` – Transform feedback storage mode
 *    - `strict` – Throw error if compilation or linking fails (default: false)
 *
 * **Notes**
 * - Compiled shaders are detached and deleted after linking
 * - Failed programs are deleted before returning or throwing
 *
 * **Usage**
 * ```ts
 * const program = createProgramFromSources(context, {
 *   vertex: vertexSource,
 *   fragment: fragmentSource,
 *   attributes: { aPosition: 0 },
 *   strict: true
 * })
 * ```
 */
export function createProgramFromSources(
  context: WebGL2RenderingContext,
  options: ProgramSourceOptions
): WebGLProgram | null {
  const { vertex, fragment, attributes, transformFeedbackVaryings, transformFeedbackMode, strict = false } = options
  // Compile both shader stages before allocating the program
  const vertexShader = compileShader(context, { source: vertex, type: context.VERTEX_SHADER, strict })
  const fragmentShader = compileShader(context, { source: fragment, type: context.FRAGMENT_SHADER, strict })
  if (!vertexShader || !fragmentShader) return null

  // Create the program only when both shaders compile successfully
  const program = createProgram(context, { strict })
  if (!program) {
    context.deleteShader(vertexShader)
    context.deleteShader(fragmentShader)
    return null
  }

  // Bind deterministic attribute locations before linking
  for (const [name, location] of Object.entries(attributes ?? {})) {
    context.bindAttribLocation(program, location, name)
  }
  // Configure optional transform feedback outputs before linking
  if (transformFeedbackVaryings?.length) {
    context.transformFeedbackVaryings(
      program,
      transformFeedbackVaryings,
      transformFeedbackMode ?? context.INTERLEAVED_ATTRIBS
    )
  }

  // Link the program and release intermediate shader objects
  const linked = linkProgram(context, program, { vertexShader, fragmentShader, strict })
  context.detachShader(program, vertexShader)
  context.detachShader(program, fragmentShader)
  context.deleteShader(vertexShader)
  context.deleteShader(fragmentShader)
  if (!linked) {
    context.deleteProgram(program)
    return null
  }
  return program
}
