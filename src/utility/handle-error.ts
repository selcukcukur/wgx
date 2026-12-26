import { parseSource } from "./parse-source"
import { parseContext } from "./parse-context"

/**
 * Structured context object for WebGL2 errors
 */
export type WebGL2ErrorContext = {
  /**
   * Operation being performed when the error occurred (e.g. "compilation", "linking", "binding")
   */
  action: string

  /**
   * Short description of the error outcome (e.g. "Failed to compile shader")
   */
  result: string

  /**
   * Additional information about the error (optional, e.g. GLSL compiler log or driver message)
   */
  details?: string

  /**
   * Source file path where the error originated (auto-extracted if available)
   */
  file?: string

  /**
   * Line number in the source file (auto-extracted if available)
   */
  line?: number

  /**
   * Column number in the source file (auto-extracted if available)
   */
  column?: number
}

/**
 * Enumerated subject types for WebGL2 errors
 */
export type WebGL2ErrorType =
  | "webgl2"
  | "shader"
  | "program"
  | "buffer"
  | "attribute"
  | "uniform"
  | "texture"
  | "canvas"

/**
 * Base class for all related errors
 *
 * **Parameters**
 * - `subject` – Error subject (shader, program, buffer, attribute, uniform, texture, canvas)
 * - `context` – Object containing error details, typed as `WebGL2ErrorContext`
 *
 * **Usage**
 * ```ts
 * throw new WebGL2Error("shader", {
 *   action: "compilation",
 *   result: "GLSL source could not be compiled",
 *   details: "unexpected token"
 * })
 * ```
 *
 * **Output**
 * ```
 * [shader error]
 * - action    : compilation
 * - result    : GLSL source could not be compiled
 * - details   : unexpected token
 * - file      : /src/shader.ts
 * - line      : 42
 * - column    : 13
 * ```
 */
export class WebGL2Error extends Error {
  constructor(subject: string, context: WebGL2ErrorContext) {
    // Enrich context with file/line/column info
    Object.assign(context, parseSource())

    // Build structured error message with aligned keys
    const message = parseContext(subject, "error", context)

    super(message)
    this.name = "WebGL2Error"
  }
}

/**
 * Error thrown when a shader operation fails
 */
export class ShaderError extends WebGL2Error {
  constructor(context: WebGL2ErrorContext) {
    super("Shader", context)
    this.name = "ShaderError"
  }
}

/**
 * Error thrown when a program operation fails
 */
export class ProgramError extends WebGL2Error {
  constructor(context: WebGL2ErrorContext) {
    super("Program", context)
    this.name = "ProgramError"
  }
}

/**
 * Error thrown when a buffer operation fails
 */
export class BufferError extends WebGL2Error {
  constructor(context: WebGL2ErrorContext) {
    super("Buffer", context)
    this.name = "BufferError"
  }
}

/**
 * Error thrown when an attribute operation fails
 */
export class AttributeError extends WebGL2Error {
  constructor(context: WebGL2ErrorContext) {
    super("Attribute", context)
    this.name = "AttributeError"
  }
}

/**
 * Error thrown when a uniform operation fails
 */
export class UniformError extends WebGL2Error {
  constructor(context: WebGL2ErrorContext) {
    super("Uniform", context)
    this.name = "UniformError"
  }
}

/**
 * Error thrown when a texture operation fails
 */
export class TextureError extends WebGL2Error {
  constructor(context: WebGL2ErrorContext) {
    super("Texture", context)
    this.name = "TextureError"
  }
}

/**
 * Error thrown when a canvas operation fails
 */
export class CanvasError extends WebGL2Error {
  constructor(context: WebGL2ErrorContext) {
    super("Canvas", context)
    this.name = "CanvasError"
  }
}

/**
 * Centralized error handling
 *
 * **Parameters**
 * - `subject`  – Error subject (`"shader" | "program" | "buffer" | "attribute" | "uniform" | "texture" | "canvas" | "webgl2"`)
 * - `context`  – Error details object typed as `WebGL2ErrorContext`
 * - `strict`   – Whether to throw an error (`true`) or return `false` (`false`)
 *
 * **Usage**
 * ```ts
 * // Shader error
 * handleError({
 *   subject: "shader",
 *   context: {
 *     action: "compilation",
 *     result: "GLSL source could not be compiled",
 *     details: "unexpected token"
 *   },
 *   strict: true
 * })
 *
 * // General WebGL2 error (e.g. WebGL2 not supported)
 * handleError({
 *   subject: "webgl2",
 *   context: {
 *     action: "initialization",
 *     result: "WebGL2 not supported in this environment"
 *   },
 *   strict: true
 * })
 * ```
 */
export function handleError({
  subject,
  context,
  strict = false
}: {
  subject: WebGL2ErrorType
  context: WebGL2ErrorContext
  strict?: boolean
}): void {
  // If strict is false → skip silently, do nothing
  if (!strict) return

  // Based on the subject type, throw the corresponding specialized error
  switch (subject) {
    case "shader":
      // Shader compilation or linking error
      throw new ShaderError(context)
    case "program":
      // Program creation or linking error
      throw new ProgramError(context)
    case "buffer":
      // Buffer binding or initialization error
      throw new BufferError(context)
    case "attribute":
      // Attribute binding or lookup error
      throw new AttributeError(context)
    case "uniform":
      // Uniform setting or lookup error
      throw new UniformError(context)
    case "texture":
      // Texture creation, binding, or upload error
      throw new TextureError(context)
    case "canvas":
      // Canvas initialization or rendering error
      throw new CanvasError(context)
    case "webgl2":
      // General WebGL2 environment error
      throw new WebGL2Error("WebGL2", context)
  }
}
