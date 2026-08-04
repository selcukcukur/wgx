import { describe, expect, it } from "vitest"

import {
  bindAttribute,
  disableAttribute,
  enableAttribute,
  setUniform1,
  setUniform2,
  setUniformMatrix,
  setUniformSampler,
  setUniformUi,
  validateAttribute
} from "@obvia/webgl"
import { createWebGL2Mock } from "./mock-webgl2"

describe("attribute", () => {
  it("validates, enables, binds, and disables an attribute", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram

    expect(validateAttribute(context, program, { name: "aPosition" })).toBe(0)
    enableAttribute(context, program, { name: "aPosition" })
    bindAttribute(context, program, {
      name: "aPosition",
      size: 3,
      type: context.FLOAT,
      divisor: 2
    })
    disableAttribute(context, program, { name: "aPosition" })

    expect(context.enableVertexAttribArray).toHaveBeenCalled()
    expect(context.vertexAttribPointer).toHaveBeenCalledWith(0, 3, context.FLOAT, false, 0, 0)
    expect(context.vertexAttribDivisor).toHaveBeenCalledWith(0, 2)
  })

  it("returns -1 or throws when an attribute is missing", () => {
    const context = createWebGL2Mock()
    context.getAttribLocation = () => -1
    const program = {} as WebGLProgram

    expect(validateAttribute(context, program, { name: "missing" })).toBe(-1)
    expect(() => validateAttribute(context, program, { name: "missing", strict: true })).toThrow("not found")
  })
})

describe("uniform", () => {
  it("dispatches scalar, vector, sampler, unsigned integer, and matrix values", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram

    setUniform1(context, program, { name: "uTime", value: 1.5 })
    setUniform2(context, program, { name: "uResolution", value: [1920, 1080] })
    setUniformSampler(context, program, { name: "uTexture", unit: 3 })
    setUniformUi(context, program, { name: "uObject", values: [7, 8, 9] })
    setUniformMatrix(context, program, {
      name: "uProjection",
      matrix: new Float32Array(16)
    })

    expect(context.uniform1f).toHaveBeenCalledWith(expect.any(Object), 1.5)
    expect(context.uniform2i).toHaveBeenCalledWith(expect.any(Object), 1920, 1080)
    expect(context.uniform1i).toHaveBeenCalledWith(expect.any(Object), 3)
    expect(context.uniform3ui).toHaveBeenCalledWith(expect.any(Object), 7, 8, 9)
    expect(context.uniformMatrix4fv).toHaveBeenCalled()
  })

  it("silently skips or throws when a uniform is missing", () => {
    const context = createWebGL2Mock()
    context.getUniformLocation = () => null
    const program = {} as WebGLProgram

    expect(setUniform1(context, program, { name: "missing", value: 1 })).toBeUndefined()
    expect(() => setUniform1(context, program, { name: "missing", value: 1, strict: true })).toThrow("not found")
  })
})
