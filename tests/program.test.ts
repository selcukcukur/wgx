import { describe, expect, it } from "bun:test"

import {
  compileShader,
  createProgramFromSources,
  createShader,
  deleteProgram,
  linkProgram,
  useProgram,
  validateProgram
} from "@obvia/wgx"
import { createWebGL2Mock } from "./mock-webgl2"

describe("shader and program", () => {
  it("creates and compiles a shader", () => {
    const context = createWebGL2Mock()
    const shader = compileShader(context, { source: "void main() {}", type: context.VERTEX_SHADER })

    expect(shader).not.toBeNull()
    expect(context.shaderSource).toHaveBeenCalledWith(shader, "void main() {}")
    expect(context.compileShader).toHaveBeenCalledWith(shader)
  })

  it("handles shader creation and compilation failures", () => {
    const context = createWebGL2Mock()
    context.createShader = () => null
    expect(createShader(context, { type: context.VERTEX_SHADER })).toBeNull()
    expect(() => createShader(context, { type: context.VERTEX_SHADER, strict: true })).toThrow("Failed to create shader")

    const failing = createWebGL2Mock()
    failing.getShaderParameter = () => false
    expect(compileShader(failing, { source: "invalid", type: failing.VERTEX_SHADER })).toBeNull()
    expect(() => compileShader(failing, { source: "invalid", type: failing.VERTEX_SHADER, strict: true })).toThrow("Shader compilation failed")
  })

  it("rejects empty shader source", () => {
    const context = createWebGL2Mock()
    expect(compileShader(context, { source: "  ", type: context.VERTEX_SHADER })).toBeNull()
    expect(() => compileShader(context, { source: "", type: context.VERTEX_SHADER, strict: true })).toThrow("Shader source code is empty")
  })

  it("creates a program from sources and cleans intermediate shaders", () => {
    const context = createWebGL2Mock()
    const program = createProgramFromSources(context, {
      vertex: "void main() {}",
      fragment: "void main() {}",
      attributes: { aPosition: 0 },
      transformFeedbackVaryings: ["vPosition"]
    })

    expect(program).not.toBeNull()
    expect(context.bindAttribLocation).toHaveBeenCalledWith(program, 0, "aPosition")
    expect(context.transformFeedbackVaryings).toHaveBeenCalledWith(program, ["vPosition"], context.INTERLEAVED_ATTRIBS)
    expect(context.detachShader).toHaveBeenCalledTimes(2)
    expect(context.deleteShader).toHaveBeenCalledTimes(2)
  })

  it("deletes the program when linking fails", () => {
    const context = createWebGL2Mock()
    context.getProgramParameter = () => false
    expect(createProgramFromSources(context, { vertex: "v", fragment: "f" })).toBeNull()
    expect(context.deleteProgram).toHaveBeenCalledTimes(1)
  })

  it("validates, uses, and deletes a linked program", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    expect(validateProgram(context, program)).toBe(true)
    useProgram(context, program)
    deleteProgram(context, program)
    expect(context.useProgram).toHaveBeenCalledWith(program)
    expect(context.deleteProgram).toHaveBeenCalledWith(program)
  })

  it("validates program activation only when requested", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram

    useProgram(context, program)
    expect(context.validateProgram).not.toHaveBeenCalled()

    useProgram(context, program, { validate: true })
    expect(context.validateProgram).toHaveBeenCalledTimes(1)
  })

  it("rejects null link inputs", () => {
    const context = createWebGL2Mock()
    expect(linkProgram(context, null, { vertexShader: null, fragmentShader: null })).toBe(false)
    expect(() => linkProgram(context, null, { vertexShader: null, fragmentShader: null, strict: true })).toThrow("Program or shader reference is null")
  })
})
