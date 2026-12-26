import { describe, expect, it, mock, spyOn } from "bun:test"

import {
  attachShader,
  compileShader,
  createCubeBuffer,
  createCubeIndexBuffer,
  createProgram,
  createQuadBuffer,
  createQuadIndexBuffer,
  createShader,
  createTriangleBuffer,
  createTriangleIndexBuffer,
  createWGX,
  deleteBuffer,
  deleteProgram,
  deleteShader,
  detachShader,
  disableAttribute,
  enableAttribute,
  resizeCanvas,
  setTextureParameters,
  setUniform1,
  setUniform2,
  setUniform3,
  setUniform4,
  setUniformBlock,
  setUniformBuffer,
  setUniformMatrix,
  setUniformSampler,
  setUniformUi,
  updateBuffer,
  updateBufferPartial,
  updateTexture,
  useProgram,
  validateProgram,
  validateShader
} from "@obvia/wgx"
import { handleError } from "../src/utility/handle-error"
import { handleWarning } from "../src/utility/handle-warning"
import { createWebGL2Mock } from "./mock-webgl2"

describe("primitive buffers", () => {
  it("creates triangle, quad, and cube vertex buffers with attribute state", () => {
    const context = createWebGL2Mock()

    const triangle = createTriangleBuffer(context, 0)
    expect(triangle).not.toBeNull()
    expect(context.bufferData).toHaveBeenCalled()
    expect(context.enableVertexAttribArray).toHaveBeenCalledWith(0)
    expect(context.vertexAttribPointer).toHaveBeenCalledWith(0, 2, context.FLOAT, false, 0, 0)

    const quad = createQuadBuffer(context, 1)
    expect(quad).not.toBeNull()
    expect(context.vertexAttribPointer).toHaveBeenLastCalledWith(1, 2, context.FLOAT, false, 0, 0)

    const cube = createCubeBuffer(context, 2)
    expect(cube).not.toBeNull()
    expect(context.vertexAttribPointer).toHaveBeenLastCalledWith(2, 3, context.FLOAT, false, 0, 0)
  })

  it("creates index buffers for triangle, quad, and cube primitives", () => {
    const context = createWebGL2Mock()

    expect(createTriangleIndexBuffer(context)).not.toBeNull()
    expect(createQuadIndexBuffer(context)).not.toBeNull()
    expect(createCubeIndexBuffer(context)).not.toBeNull()
    expect(context.bufferData).toHaveBeenCalledTimes(3)
  })

  it("returns null or throws when primitive buffer creation fails", () => {
    const context = createWebGL2Mock()
    context.createBuffer = mock(() => null) as unknown as typeof context.createBuffer

    expect(createTriangleBuffer(context, 0)).toBeNull()
    expect(() => createQuadBuffer(context, 0, { strict: true })).toThrow("Failed to create WebGL2 buffer")
    expect(createTriangleIndexBuffer(context)).toBeNull()
    expect(() => createCubeIndexBuffer(context, { strict: true })).toThrow("Failed to create WebGL2 buffer")
  })
})

describe("buffer helpers", () => {
  it("deletes buffers and enforces strict null handling", () => {
    const context = createWebGL2Mock()
    const buffer = {} as WebGLBuffer

    deleteBuffer(context, buffer)
    expect(context.deleteBuffer).toHaveBeenCalledWith(buffer)

    deleteBuffer(context, null)
    expect(() => deleteBuffer(context, null, { strict: true })).toThrow("buffer is null")
  })

  it("updates whole and partial buffer contents", () => {
    const context = createWebGL2Mock()
    const buffer = {} as WebGLBuffer
    const data = new Float32Array([1, 2, 3, 4])

    updateBuffer(context, buffer, { target: context.ARRAY_BUFFER, data })
    expect(context.bindBuffer).toHaveBeenCalledWith(context.ARRAY_BUFFER, buffer)
    expect(context.bufferData).toHaveBeenCalledWith(context.ARRAY_BUFFER, data, context.STATIC_DRAW)

    updateBufferPartial(context, buffer, { target: context.ARRAY_BUFFER, data, offset: 8 })
    expect(context.bufferSubData).toHaveBeenCalledWith(context.ARRAY_BUFFER, 8, data)
  })
})

describe("shader helpers", () => {
  it("attaches, detaches, and deletes shaders", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const shader = {} as WebGLShader

    attachShader(context, program, shader)
    expect(context.attachShader).toHaveBeenCalledWith(program, shader)

    detachShader(context, program, shader)
    expect(context.detachShader).toHaveBeenCalledWith(program, shader)

    deleteShader(context, shader)
    expect(context.deleteShader).toHaveBeenCalledWith(shader)

    attachShader(context, null, shader)
    detachShader(context, program, null)
    deleteShader(context, null)
  })

  it("throws in strict mode for missing shader resources", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram

    expect(() => attachShader(context, null, {} as WebGLShader, { strict: true })).toThrow()
    expect(() => detachShader(context, program, null, { strict: true })).toThrow()
    expect(() => deleteShader(context, null, { strict: true })).toThrow()
  })
})

describe("texture helpers", () => {
  it("applies sampler parameters and defaults", () => {
    const context = createWebGL2Mock()

    setTextureParameters(context, context.TEXTURE_2D)
    expect(context.texParameteri).toHaveBeenCalledWith(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE)
    expect(context.texParameteri).toHaveBeenCalledWith(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE)
    expect(context.texParameteri).toHaveBeenCalledWith(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR)
    expect(context.texParameteri).toHaveBeenCalledWith(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR)

    setTextureParameters(context, context.TEXTURE_2D, context.REPEAT, context.MIRRORED_REPEAT, context.NEAREST, context.NEAREST)
    expect(context.texParameteri).toHaveBeenCalledWith(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.REPEAT)
    expect(context.texParameteri).toHaveBeenCalledWith(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.MIRRORED_REPEAT)
  })

  it("updates an existing texture and restores binding state", () => {
    const context = createWebGL2Mock()
    const texture = {} as WebGLTexture
    const image = document.createElement("canvas")

    updateTexture(context, texture, image)
    expect(context.bindTexture).toHaveBeenCalledWith(context.TEXTURE_2D, texture)
    expect(context.texImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, image
    )
    expect(context.bindTexture).toHaveBeenLastCalledWith(context.TEXTURE_2D, null)
  })
})

describe("uniform helpers", () => {
  it("binds uniform blocks and buffers to binding points", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const buffer = {} as WebGLBuffer

    setUniformBlock(context, program, { name: "Matrices", index: 0 })
    expect(context.getUniformBlockIndex).toHaveBeenCalledWith(program, "Matrices")
    expect(context.uniformBlockBinding).toHaveBeenCalledWith(program, 0, 0)

    setUniformBuffer(context, { buffer, index: 2 })
    expect(context.bindBufferBase).toHaveBeenCalledWith(context.UNIFORM_BUFFER, 2, buffer)
  })

  it("reports missing uniform blocks and buffers", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    context.getUniformBlockIndex = mock(() => context.INVALID_INDEX)

    setUniformBlock(context, program, { name: "Missing", index: 0 })
    setUniformBuffer(context, { buffer: null as unknown as WebGLBuffer, index: 0 })
    expect(() => setUniformBlock(context, program, { name: "Missing", index: 0, strict: true })).toThrow()
    expect(() => setUniformBuffer(context, { buffer: null as unknown as WebGLBuffer, index: 0, strict: true })).toThrow()
  })

  it("dispatches vec3 uniform values by component type", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const location = { kind: "uniform-location" } as WebGLUniformLocation

    setUniform3(context, program, { name: "uInt", value: [1, 2, 3] })
    expect(context.uniform3i).toHaveBeenCalledWith(location, 1, 2, 3)

    setUniform3(context, program, { name: "uFloat", value: [0.5, 1.5, 2.5] })
    expect(context.uniform3f).toHaveBeenCalledWith(location, 0.5, 1.5, 2.5)

    setUniform3(context, program, { name: "uBool", value: [true, false, true] })
    expect(context.uniform3i).toHaveBeenCalledWith(location, 1, 0, 1)

    const floats = new Float32Array([1, 2, 3])
    setUniform3(context, program, { name: "uFloats", value: floats })
    expect(context.uniform3fv).toHaveBeenCalledWith(location, floats)

    const ints = new Int32Array([1, 2, 3])
    setUniform3(context, program, { name: "uInts", value: ints })
    expect(context.uniform3iv).toHaveBeenCalledWith(location, ints)
  })

  it("dispatches vec4 uniform values by component type", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const location = { kind: "uniform-location" } as WebGLUniformLocation

    setUniform4(context, program, { name: "uInt", value: [1, 2, 3, 4] })
    expect(context.uniform4i).toHaveBeenCalledWith(location, 1, 2, 3, 4)

    setUniform4(context, program, { name: "uFloat", value: [0.5, 1.5, 2.5, 3.5] })
    expect(context.uniform4f).toHaveBeenCalledWith(location, 0.5, 1.5, 2.5, 3.5)

    setUniform4(context, program, { name: "uBool", value: [true, false, true, false] })
    expect(context.uniform4i).toHaveBeenCalledWith(location, 1, 0, 1, 0)

    const floats = new Float32Array([1, 2, 3, 4])
    setUniform4(context, program, { name: "uFloats", value: floats })
    expect(context.uniform4fv).toHaveBeenCalledWith(location, floats)

    const ints = new Int32Array([1, 2, 3, 4])
    setUniform4(context, program, { name: "uInts", value: ints })
    expect(context.uniform4iv).toHaveBeenCalledWith(location, ints)
  })

  it("reports missing or unsupported uniform values", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    context.getUniformLocation = mock(() => null)

    expect(() => setUniform3(context, program, { name: "uMissing", value: [0, 0, 0], strict: true })).toThrow()
    expect(() => setUniform4(context, program, { name: "uMissing", value: [0, 0, 0, 0], strict: true })).toThrow()

    context.getUniformLocation = mock(() => ({ kind: "uniform-location" }))
    expect(() => setUniform3(context, program, {
      name: "uBad",
      value: "nope" as unknown as [number, number, number],
      strict: true
    })).toThrow()
    expect(() => setUniform4(context, program, {
      name: "uBad",
      value: "nope" as unknown as [number, number, number, number],
      strict: true
    })).toThrow()
  })
})

describe("scalar and vector uniforms", () => {
  it("dispatches uniform1 values by component type", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const location = { kind: "uniform-location" } as WebGLUniformLocation

    setUniform1(context, program, { name: "uInt", value: 7 })
    expect(context.uniform1i).toHaveBeenCalledWith(location, 7)

    setUniform1(context, program, { name: "uFloat", value: 0.5 })
    expect(context.uniform1f).toHaveBeenCalledWith(location, 0.5)

    setUniform1(context, program, { name: "uBool", value: true })
    expect(context.uniform1i).toHaveBeenCalledWith(location, 1)

    const floats = new Float32Array([0.25])
    setUniform1(context, program, { name: "uFloats", value: floats })
    expect(context.uniform1fv).toHaveBeenCalledWith(location, floats)

    const ints = new Int32Array([3])
    setUniform1(context, program, { name: "uInts", value: ints })
    expect(context.uniform1iv).toHaveBeenCalledWith(location, ints)
  })

  it("dispatches uniform2 values by component type", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const location = { kind: "uniform-location" } as WebGLUniformLocation

    setUniform2(context, program, { name: "uInt", value: [1, 2] })
    expect(context.uniform2i).toHaveBeenCalledWith(location, 1, 2)

    setUniform2(context, program, { name: "uFloat", value: [0.5, 1.5] })
    expect(context.uniform2f).toHaveBeenCalledWith(location, 0.5, 1.5)

    setUniform2(context, program, { name: "uBool", value: [true, false] })
    expect(context.uniform2i).toHaveBeenCalledWith(location, 1, 0)

    const floats = new Float32Array([1, 2])
    setUniform2(context, program, { name: "uFloats", value: floats })
    expect(context.uniform2fv).toHaveBeenCalledWith(location, floats)

    const ints = new Int32Array([1, 2])
    setUniform2(context, program, { name: "uInts", value: ints })
    expect(context.uniform2iv).toHaveBeenCalledWith(location, ints)
  })

  it("dispatches sampler uniforms to texture units", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const location = { kind: "uniform-location" } as WebGLUniformLocation

    setUniformSampler(context, program, { name: "uTexture", unit: 3 })
    expect(context.uniform1i).toHaveBeenCalledWith(location, 3)

    setUniformSampler(context, program, { name: "uTexture", unit: -1 })
    expect(() => setUniformSampler(context, program, { name: "uTexture", unit: -1, strict: true })).toThrow()
  })

  it("dispatches unsigned integer uniforms by arity", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const location = { kind: "uniform-location" } as WebGLUniformLocation

    setUniformUi(context, program, { name: "u1", values: [1] })
    expect(context.uniform1ui).toHaveBeenCalledWith(location, 1)

    setUniformUi(context, program, { name: "u2", values: [1, 2] })
    expect(context.uniform2ui).toHaveBeenCalledWith(location, 1, 2)

    setUniformUi(context, program, { name: "u3", values: [1, 2, 3] })
    expect(context.uniform3ui).toHaveBeenCalledWith(location, 1, 2, 3)

    setUniformUi(context, program, { name: "u4", values: [1, 2, 3, 4] })
    expect(context.uniform4ui).toHaveBeenCalledWith(location, 1, 2, 3, 4)

    setUniformUi(context, program, { name: "uBad", values: [-1] })
    expect(() => setUniformUi(context, program, { name: "uBad", values: [-1], strict: true })).toThrow()

    context.getUniformLocation = mock(() => null)
    expect(() => setUniformUi(context, program, { name: "uMissing", values: [1], strict: true })).toThrow()
  })

  it("dispatches matrix uniforms by active uniform type", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const location = { kind: "uniform-location" } as WebGLUniformLocation
    const matrix = new Float32Array(16)

    context.getActiveUniform = mock(() => ({ name: "uMat", size: 1, type: context.FLOAT_MAT4 }))
    setUniformMatrix(context, program, { name: "uMat", matrix })
    expect(context.uniformMatrix4fv).toHaveBeenCalledWith(location, false, matrix)

    context.getActiveUniform = mock(() => ({ name: "uMat", size: 1, type: context.FLOAT_MAT2x3 }))
    setUniformMatrix(context, program, { name: "uMat", matrix: new Float32Array(6), transpose: true })
    expect(context.uniformMatrix2x3fv).toHaveBeenCalled()

    context.getActiveUniform = mock(() => ({ name: "uMat", size: 1, type: context.FLOAT }))
    expect(() => setUniformMatrix(context, program, {
      name: "uMat",
      matrix,
      strict: true
    })).toThrow()
  })
})

describe("canvas helpers", () => {
  it("resizes with rounding strategies, constraints, and auto-resize", () => {
    const canvas = document.createElement("canvas")
    spyOn(canvas, "getBoundingClientRect").mockImplementation(() => ({ width: 100, height: 50 } as DOMRect))
    const onResize = mock()

    resizeCanvas(canvas, { source: 3, max: { dpr: 2 }, rounding: "ceil", onResize })
    expect(canvas.width).toBe(200)
    expect(canvas.height).toBe(100)
    expect(onResize).toHaveBeenCalledWith(200, 100)

    resizeCanvas(canvas, {
      source: 1,
      min: { width: 500, height: 500 },
      max: { width: 50, height: 50 },
      autoResize: true
    })
    expect(canvas.width).toBe(50)
    window.dispatchEvent(new Event("resize"))
  })

  it("reports invalid rounding and empty bounding boxes", () => {
    const canvas = document.createElement("canvas")
    spyOn(canvas, "getBoundingClientRect").mockImplementation(() => ({ width: 0, height: 0 } as DOMRect))

    resizeCanvas(canvas, { rounding: "bogus" as "floor" })
    expect(() => resizeCanvas(canvas, { rounding: "bogus" as "floor", strict: true })).toThrow()
    resizeCanvas(canvas)
    expect(() => resizeCanvas(canvas, { strict: true })).toThrow()
  })
})

describe("attribute enable/disable", () => {
  it("enables and disables located attributes", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram

    enableAttribute(context, program, { name: "aPosition" })
    expect(context.enableVertexAttribArray).toHaveBeenCalledWith(0)

    disableAttribute(context, program, { name: "aTexCoord" })
    expect(context.disableVertexAttribArray).toHaveBeenCalledWith(0)
  })

  it("reports missing attributes in strict and silent modes", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    context.getAttribLocation = mock(() => -1)

    enableAttribute(context, program, { name: "aMissing" })
    disableAttribute(context, program, { name: "aMissing" })
    expect(() => enableAttribute(context, program, { name: "aMissing", strict: true })).toThrow()
    expect(() => disableAttribute(context, program, { name: "aMissing", strict: true })).toThrow()
  })
})

describe("program and shader lifecycle", () => {
  it("handles program creation, validation, activation, and deletion failures", () => {
    const context = createWebGL2Mock()
    const program = { kind: "program" } as unknown as WebGLProgram

    context.createProgram = mock(() => null) as unknown as typeof context.createProgram
    expect(createProgram(context)).toBeNull()
    expect(() => createProgram(context, { strict: true })).toThrow()

    context.createProgram = mock(() => program)
    expect(createProgram(context)).toBe(program)

    expect(validateProgram(context, null)).toBe(false)
    expect(() => validateProgram(context, null, { strict: true })).toThrow()
    expect(() => deleteProgram(context, null, { strict: true })).toThrow()
    expect(() => useProgram(context, null, { strict: true })).toThrow()

    context.getProgramParameter = mock((_p: WebGLProgram, param: number) => param !== context.VALIDATE_STATUS) as typeof context.getProgramParameter
    expect(validateProgram(context, program)).toBe(false)
    expect(() => validateProgram(context, program, { strict: true })).toThrow()

    context.getProgramParameter = mock(() => true) as typeof context.getProgramParameter
    useProgram(context, program)
    expect(context.useProgram).toHaveBeenCalledWith(program)
    useProgram(context, program, { validate: true })
    deleteProgram(context, program)
    expect(context.deleteProgram).toHaveBeenCalledWith(program)
  })

  it("handles shader validation and compilation failures", () => {
    const context = createWebGL2Mock()
    const shader = { kind: "shader" } as unknown as WebGLShader

    expect(validateShader(context, null)).toBe(false)
    expect(() => validateShader(context, null, { strict: true })).toThrow()

    context.getShaderParameter = mock(() => false) as typeof context.getShaderParameter
    expect(validateShader(context, shader)).toBe(false)
    expect(() => validateShader(context, shader, { strict: true })).toThrow()

    context.getShaderParameter = mock(() => true) as typeof context.getShaderParameter
    context.createShader = mock(() => null) as unknown as typeof context.createShader
    expect(createShader(context, { type: context.VERTEX_SHADER })).toBeNull()
    expect(compileShader(context, { source: "void main() {}", type: context.VERTEX_SHADER })).toBeNull()
    expect(() => compileShader(context, { source: "void main() {}", type: context.VERTEX_SHADER, strict: true })).toThrow()

    context.createShader = mock(() => shader)
    expect(compileShader(context, { source: "", type: context.VERTEX_SHADER })).toBeNull()
    expect(() => compileShader(context, { source: "  ", type: context.VERTEX_SHADER, strict: true })).toThrow()
    expect(compileShader(context, { source: "void main() {}", type: context.VERTEX_SHADER })).toBe(shader)
  })
})

describe("uniform error paths", () => {
  it("reports missing uniform locations for scalar, vector, matrix, and sampler setters", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    context.getUniformLocation = mock(() => null)

    const strict = { strict: true }
    expect(() => setUniform1(context, program, { name: "u1", value: 1, ...strict })).toThrow()
    expect(() => setUniform2(context, program, { name: "u2", value: [1, 2], ...strict })).toThrow()
    expect(() => setUniformMatrix(context, program, { name: "uM", matrix: new Float32Array(4), ...strict })).toThrow()
    expect(() => setUniformSampler(context, program, { name: "uT", unit: 0, ...strict })).toThrow()
  })

  it("reports unsupported scalar and vector uniform values", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const bad = "nope" as unknown as never

    expect(() => setUniform1(context, program, { name: "u1", value: bad, strict: true })).toThrow()
    expect(() => setUniform2(context, program, { name: "u2", value: bad, strict: true })).toThrow()
    setUniform1(context, program, { name: "u1", value: bad })
    setUniform2(context, program, { name: "u2", value: bad })
  })

  it("reports uniform info lookup failures and dispatches all matrix types", () => {
    const context = createWebGL2Mock()
    const program = {} as WebGLProgram
    const location = { kind: "uniform-location" } as WebGLUniformLocation

    context.getActiveUniform = mock(() => ({ name: "other", size: 1, type: context.FLOAT }))
    expect(() => setUniformMatrix(context, program, {
      name: "uMat",
      matrix: new Float32Array(4),
      strict: true
    })).toThrow()

    const cases: Array<[number, Float32Array]> = [
      [context.FLOAT_MAT2, new Float32Array(4)],
      [context.FLOAT_MAT3, new Float32Array(9)],
      [context.FLOAT_MAT2x4, new Float32Array(8)],
      [context.FLOAT_MAT4x2, new Float32Array(8)],
      [context.FLOAT_MAT3x4, new Float32Array(12)],
      [context.FLOAT_MAT4x3, new Float32Array(12)]
    ]
    for (const [type, matrix] of cases) {
      context.getActiveUniform = mock(() => ({ name: "uMat", size: 1, type }))
      setUniformMatrix(context, program, { name: "uMat", matrix, transpose: true })
    }
    expect(context.uniformMatrix2fv).toHaveBeenCalledWith(location, true, cases[0]?.[1])
    expect(context.uniformMatrix3fv).toHaveBeenCalled()
    expect(context.uniformMatrix2x4fv).toHaveBeenCalled()
    expect(context.uniformMatrix4x2fv).toHaveBeenCalled()
    expect(context.uniformMatrix3x4fv).toHaveBeenCalled()
    expect(context.uniformMatrix4x3fv).toHaveBeenCalled()
  })
})

describe("error handler subjects", () => {
  it("throws specialized errors for every subject", () => {
    const context = { action: "test", result: "failed" }
    const strict = { strict: true }

    expect(() => handleError({ subject: "buffer", context, ...strict })).toThrow("Buffer")
    expect(() => handleError({ subject: "attribute", context, ...strict })).toThrow("Attribute")
    expect(() => handleError({ subject: "uniform", context, ...strict })).toThrow("Uniform")
    expect(() => handleError({ subject: "texture", context, ...strict })).toThrow("Texture")
    expect(() => handleError({ subject: "canvas", context, ...strict })).toThrow("Canvas")
    expect(() => handleError({ subject: "webgl2", context, ...strict })).toThrow("WebGL")
    expect(() => handleError({ subject: "shader", context, ...strict })).toThrow("Shader")
    expect(() => handleError({ subject: "program", context, ...strict })).toThrow("Program")
    handleError({ subject: "webgl2", context, strict: false })
  })
})

describe("canvas auto-resize failure", () => {
  it("reports listener attachment failures in strict mode", () => {
    const canvas = document.createElement("canvas")
    spyOn(canvas, "getBoundingClientRect").mockImplementation(() => ({ width: 100, height: 100 } as DOMRect))
    spyOn(window, "addEventListener").mockImplementation(() => {
      throw new Error("listener failed")
    })

    resizeCanvas(canvas, { autoResize: true })
    expect(() => resizeCanvas(canvas, { autoResize: true, strict: true })).toThrow()
  })
})

describe("buffer readback", () => {
  it("reads buffer contents through the copy-read binding on WebGL2", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const buffer = wgx.createBuffer({ data: new Uint8Array(8), usage: ["copy-src"] })
    const result = await buffer.read()

    expect(result.byteLength).toBe(8)
    expect(new Uint8Array(result)[0]).toBe(0x5a)
    expect(context.bindBuffer).toHaveBeenCalledWith(context.COPY_READ_BUFFER, buffer.native)
    expect(context.getBufferSubData).toHaveBeenCalledWith(
      context.COPY_READ_BUFFER, 0, expect.any(Uint8Array)
    )

    const vertexOnly = wgx.createBuffer({ size: 8, usage: ["vertex"] })
    await expect(vertexOnly.read()).rejects.toThrow("copy-src")
  })

  it("reads texture pixels through a temporary framebuffer on WebGL2", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const texture = wgx.createTexture({
      width: 4,
      height: 2,
      format: "r8unorm",
      usage: ["copy-src"],
      data: new Uint8Array(8)
    })
    const result = await texture.read()

    expect(result).toBeInstanceOf(Uint8Array)
    expect(result.byteLength).toBe(8)
    expect(result[0]).toBe(3)
    expect(context.createFramebuffer).toHaveBeenCalled()
    expect(context.framebufferTexture2D).toHaveBeenCalledWith(
      context.FRAMEBUFFER, context.COLOR_ATTACHMENT0, context.TEXTURE_2D, texture.native, 0
    )
    expect(context.readPixels).toHaveBeenCalledWith(
      0, 0, 4, 2, context.RED, context.UNSIGNED_BYTE, result
    )
    expect(context.deleteFramebuffer).toHaveBeenCalled()

    const sampled = wgx.createTexture({ width: 1, height: 1 })
    await expect(sampled.read()).rejects.toThrow("copy-src")
  })
})

describe("device creation failures", () => {
  it("throws when the requested backend cannot initialize", async () => {
    const canvas = document.createElement("canvas")
    canvas.getContext = mock(() => null) as unknown as typeof canvas.getContext

    await expect(createWGX({ canvas, backend: "webgl2" })).rejects.toThrow("WebGL2")
    await expect(createWGX({ canvas, backend: "auto" })).rejects.toThrow("WebGPU or WebGL2")
  })

  it("executes submit batches synchronously on WebGL2", async () => {
    const canvas = document.createElement("canvas")
    canvas.getContext = mock(() => createWebGL2Mock()) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const order: string[] = []
    wgx.submit(() => {
      order.push("first")
      wgx.render(() => { order.push("render") })
      order.push("second")
    })
    expect(order).toEqual(["first", "render", "second"])

    expect(() => wgx.submit(async () => {})).toThrow("must be synchronous")
    expect(() => wgx.submit(() => {
      wgx.render(pass => {
        wgx.submit(() => {})
      })
    })).toThrow("inside a render pass")
  })

  it("drains pending GL errors through popErrorScope", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    wgx.pushErrorScope("validation")
    await expect(wgx.popErrorScope()).resolves.toBeNull()

    context.getError = mock(() => 0x0502)
    await expect(wgx.popErrorScope()).resolves.toEqual({ message: "WebGL2 error 0x502" })
  })
})

describe("warning handler", () => {
  it("logs structured warnings only in strict mode", () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})

    handleWarning({
      subject: "webgl2",
      context: { action: "test", result: "silent" },
      strict: false
    })
    expect(warn).not.toHaveBeenCalled()

    handleWarning({
      subject: "webgl2",
      context: { action: "test", result: "loud", details: "extra" },
      strict: true
    })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.[0]).toContain("loud")
  })
})
