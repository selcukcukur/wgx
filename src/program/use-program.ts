import type { BaseOptions } from "../option"
import { validateProgram } from "./validate-program"

/**
 * Configuration options for activating a WebGL program
 */
export interface UseProgramOptions extends BaseOptions {
  /**
   * Validate the linked program before activating it
   *
   * @default false
   */
  validate?: boolean
}

/**
 * Make a WebGL program the current active program
 *
 * **Parameters**
 * - `context` – WebGL rendering context (WebGL2)
 * - `program` – Program object created and linked with shaders
 * - `options` – Optional configuration
 *    - `validate` – Validate the program before activation (default: false)
 *    - `strict` – Throw error if program is null or validation fails (default: false)
 *
 * **Usage**
 * ```ts
 * // Create and link program
 * const program = createProgram(context)
 * linkProgram(context, program, { vertexShader, fragmentShader })
 *
 * // Activate without repeating driver validation on the render path
 * useProgram(context, program)
 *
 * // Explicit validation when required
 * useProgram(context, program, { validate: true, strict: true })
 * ```
 */
export function useProgram(
  context: WebGL2RenderingContext,
  program: WebGLProgram | null,
  options: UseProgramOptions = {}
): void {
  const { validate = false, strict = false } = options

  // Reuse validation only for null handling or when explicitly requested
  if (!program || (validate && !validateProgram(context, program, { strict }))) {
    if (!program) validateProgram(context, program, { strict })
    return
  }

  // Make the linked program active without an implicit validation round-trip
  context.useProgram(program)
}
