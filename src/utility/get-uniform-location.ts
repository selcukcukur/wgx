const uniformLocations = new WeakMap<WebGLProgram, Map<string, WebGLUniformLocation | null>>()

/**
 * Resolve and cache a uniform location for a linked WebGL2 program
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 * - `program` – Linked shader program
 * - `name` – Uniform name to resolve
 *
 * **Notes**
 * - Locations are cached per program so repeated uniform updates do not query driver state
 * - Missing uniforms are cached as `null` as well
 */
export function getUniformLocation(
  context: WebGL2RenderingContext,
  program: WebGLProgram,
  name: string
): WebGLUniformLocation | null {
  let programLocations = uniformLocations.get(program)

  if (!programLocations) {
    programLocations = new Map()
    uniformLocations.set(program, programLocations)
  }

  if (programLocations.has(name)) return programLocations.get(name) ?? null

  const location = context.getUniformLocation(program, name)
  programLocations.set(name, location)
  return location
}
