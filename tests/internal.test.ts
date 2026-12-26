import { describe, expect, it } from "bun:test"

import {
  getTextureFormatBytesPerPixel,
  isPromiseLike,
  validateBindingIndex,
  validateBufferOptions,
  validateBufferWrite,
  validateColorTargetState,
  validateComputeWorkgroups,
  validateDepthState,
  validateDrawCounts,
  validateIndexedDrawRange,
  validateIndexBufferOffset,
  validatePrimitiveState,
  validateRenderOptions,
  validateSamplerOptions,
  validateStencilState,
  validateStencilValue,
  validateStripIndexFormat,
  validateTextureData,
  validateTextureDescriptor,
  validateTextureSize,
  validateTextureUnit,
  validateTextureWrite,
  validateUniformBufferRange,
  validateVertexBufferBindings,
  validateVertexBufferLayouts,
  validateVertexBufferOffset
} from "../src/wgx/internal"
import { parseSource } from "../src/utility/parse-source"

describe("buffer validators", () => {
  it("rejects invalid buffer options", () => {
    expect(() => validateBufferOptions(undefined, 16, [])).toThrow("at least one flag")
    expect(() => validateBufferOptions(undefined, 16, ["bogus" as "vertex"])).toThrow("unsupported flag")
    expect(() => validateBufferOptions(undefined, 16, ["vertex", "vertex"])).toThrow("more than once")
    expect(() => validateBufferOptions(undefined, 0, ["vertex"])).toThrow("positive integer")
    expect(() => validateBufferOptions(undefined, 3, ["vertex"])).not.toThrow()
    expect(() => validateBufferOptions(new Uint8Array(3), undefined, ["vertex"])).toThrow("four bytes")
    expect(validateBufferOptions(new Uint8Array(8), undefined, ["vertex"])).toBe(8)
  })

  it("rejects invalid buffer writes", () => {
    const data = new Uint8Array(8)
    expect(() => validateBufferWrite(16, data, -1)).toThrow("non-negative")
    expect(() => validateBufferWrite(16, data, 1)).toThrow("four-byte aligned")
    expect(() => validateBufferWrite(16, new Uint8Array(5), 0)).toThrow("four-byte aligned")
    expect(() => validateBufferWrite(8, data, 8)).toThrow("exceeds")
    expect(() => validateBufferWrite(16, data, 4)).not.toThrow()
  })

  it("rejects invalid buffer binding offsets", () => {
    expect(() => validateVertexBufferOffset(16, -4)).toThrow("outside the buffer")
    expect(() => validateVertexBufferOffset(16, 16)).toThrow("outside the buffer")
    expect(() => validateVertexBufferOffset(16, 2)).toThrow("four bytes")
    expect(() => validateIndexBufferOffset(16, 3, "uint16")).toThrow("aligned to 2")
    expect(() => validateIndexBufferOffset(16, 2, "uint32")).toThrow("aligned to 4")
    expect(() => validateIndexBufferOffset(16, 4, "uint32")).not.toThrow()
  })
})

describe("vertex layout validators", () => {
  it("rejects invalid vertex buffer layouts", () => {
    expect(() => validateVertexBufferLayouts([{ arrayStride: 3, attributes: [] }])).toThrow("four-byte aligned")
    expect(() => validateVertexBufferLayouts([{
      arrayStride: 8,
      attributes: [{ shaderLocation: -1, offset: 0, format: "float32x2" }]
    }])).toThrow("non-negative integer")
    expect(() => validateVertexBufferLayouts([{
      arrayStride: 8,
      attributes: [
        { shaderLocation: 0, offset: 0, format: "float32x2" },
        { shaderLocation: 0, offset: 4, format: "float32x2" }
      ]
    }])).toThrow("more than once")
    expect(() => validateVertexBufferLayouts([{
      arrayStride: 8,
      attributes: [{ shaderLocation: 0, offset: 2, format: "float32x2" }]
    }])).toThrow("four-byte aligned")
    expect(() => validateVertexBufferLayouts([{
      arrayStride: 8,
      attributes: [{ shaderLocation: 0, offset: 4, format: "float32x4" }]
    }])).toThrow("exceeds its vertex buffer stride")
    expect(() => validateVertexBufferLayouts([{
      arrayStride: 8,
      attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }]
    }])).not.toThrow()
  })
})

describe("texture validators", () => {
  it("rejects invalid texture descriptors", () => {
    expect(() => validateTextureSize(0, 4)).toThrow("positive integers")
    expect(() => validateTextureSize(2.5, 4)).toThrow("positive integers")
    expect(() => validateTextureDescriptor("rgba16float" as "rgba8unorm", ["texture-binding"])).toThrow("not supported")
    expect(() => validateTextureDescriptor("r8unorm", [])).toThrow("at least one flag")
    expect(() => validateTextureDescriptor("r8unorm", ["bogus" as "texture-binding"])).toThrow("unsupported flag")
    expect(() => validateTextureDescriptor("r8unorm", ["copy-dst", "copy-dst"])).toThrow("more than once")
    expect(() => validateTextureDescriptor("r8unorm", ["texture-binding"])).not.toThrow()
  })

  it("validates pixel data against format and region", () => {
    expect(getTextureFormatBytesPerPixel("r8unorm")).toBe(1)
    expect(getTextureFormatBytesPerPixel("rg8unorm")).toBe(2)
    expect(getTextureFormatBytesPerPixel("rgba8unorm-srgb")).toBe(4)

    expect(() => validateTextureData(new Uint8Array(3), 2, 2)).toThrow("exactly 16 bytes")
    expect(() => validateTextureData(new Uint8Array(4), 2, 2, "r8unorm")).not.toThrow()
    expect(() => validateTextureData(new Uint8Array(3), 2, 2, "r8unorm")).toThrow("exactly 4 bytes")

    expect(() => validateTextureWrite(4, 4, new Uint8Array(4), { x: -1 }, "r8unorm")).toThrow("non-negative")
    expect(() => validateTextureWrite(4, 4, new Uint8Array(4), { width: 0 }, "r8unorm")).toThrow("positive integer")
    expect(() => validateTextureWrite(4, 4, new Uint8Array(4), { x: 3, width: 2 }, "r8unorm")).toThrow("exceeds")
    expect(() => validateTextureWrite(4, 4, new Uint8Array(3), {}, "r8unorm")).toThrow("exactly 16 bytes")
    expect(validateTextureWrite(4, 4, new Uint8Array(4), { width: 2, height: 2 }, "r8unorm"))
      .toEqual({ x: 0, y: 0, width: 2, height: 2, mipLevel: 0 })
    expect(() => validateTextureWrite(4, 4, new Uint8Array(4), { mipLevel: 1 }, "r8unorm", 1))
      .toThrow("outside the allocated mip range")
    expect(() => validateTextureWrite(4, 4, new Uint8Array(1), { mipLevel: 1 }, "r8unorm", 3))
      .toThrow("exactly 4 bytes")
    expect(validateTextureWrite(4, 4, new Uint8Array(1), { mipLevel: 2 }, "r8unorm", 3))
      .toEqual({ x: 0, y: 0, width: 1, height: 1, mipLevel: 2 })
  })
})

describe("binding validators", () => {
  it("rejects invalid binding indices and texture units", () => {
    expect(() => validateBindingIndex(-1, "binding")).toThrow("non-negative")
    expect(() => validateBindingIndex(1.5, "binding")).toThrow("non-negative")
    expect(() => validateTextureUnit(-1)).toThrow("non-negative")
    expect(() => validateUniformBufferRange(256, 8, 16, 256)).toThrow("aligned to 256")
    expect(() => validateUniformBufferRange(256, 0, 3, 256)).toThrow("four-byte aligned")
    expect(() => validateUniformBufferRange(256, 0, 512, 256)).toThrow("inside the allocated")
    expect(() => validateUniformBufferRange(256, 0, 256, 256)).not.toThrow()
  })

  it("rejects invalid sampler options", () => {
    expect(() => validateSamplerOptions({ magFilter: "cubic" as "linear" })).toThrow("magnification")
    expect(() => validateSamplerOptions({ minFilter: "cubic" as "linear" })).toThrow("minification")
    expect(() => validateSamplerOptions({ addressModeU: "wrap" as "repeat" })).toThrow("horizontal")
    expect(() => validateSamplerOptions({ addressModeV: "wrap" as "repeat" })).toThrow("vertical")
    expect(() => validateSamplerOptions({ magFilter: "linear", minFilter: "nearest", addressModeU: "repeat" })).not.toThrow()
  })
})

describe("pipeline state validators", () => {
  it("rejects invalid primitive state", () => {
    expect(() => validatePrimitiveState({ topology: "bezier" as "point-list" })).toThrow("topology")
    expect(() => validatePrimitiveState({ stripIndexFormat: "uint64" as "uint16" })).toThrow("strip index format")
    expect(() => validatePrimitiveState({ topology: "triangle-list", stripIndexFormat: "uint16" })).toThrow("line-strip")
    expect(() => validatePrimitiveState({ frontFace: "up" as "ccw" })).toThrow("front face")
    expect(() => validatePrimitiveState({ cullMode: "sideways" as "none" })).toThrow("cull mode")
    expect(validatePrimitiveState({ topology: "triangle-strip", stripIndexFormat: "uint32", cullMode: "back" })).toBeUndefined()
    expect(validatePrimitiveState(undefined)).toBeUndefined()
  })

  it("rejects invalid strip index format combinations", () => {
    expect(() => validateStripIndexFormat("triangle-strip", undefined, "uint16")).toThrow("must declare")
    expect(() => validateStripIndexFormat("triangle-strip", "uint32", "uint16")).toThrow("must match")
    expect(() => validateStripIndexFormat("triangle-list", undefined, "uint16")).not.toThrow()
  })

  it("rejects invalid color target state", () => {
    expect(() => validateColorTargetState({ targetFormat: "depth" as "canvas" })).toThrow("target format")
    expect(() => validateColorTargetState({
      blend: { color: { srcFactor: "bogus" as "one", dstFactor: "one", operation: "add" }, alpha: { srcFactor: "one", dstFactor: "one", operation: "add" } }
    })).toThrow("blend state")
    expect(() => validateColorTargetState({
      blend: { color: { srcFactor: "one", dstFactor: "one", operation: "bogus" as "add" }, alpha: { srcFactor: "one", dstFactor: "one", operation: "add" } }
    })).toThrow("blend state")
    expect(() => validateColorTargetState({ writeMask: ["purple" as "red"] })).toThrow("write mask")
    expect(() => validateColorTargetState({ writeMask: ["red", "red"] })).toThrow("more than once")
    validateColorTargetState(undefined)
  })

  it("rejects invalid depth and stencil state", () => {
    expect(() => validateDepthState({ depthWriteEnabled: "yes" as unknown as boolean })).toThrow("boolean")
    expect(() => validateDepthState({ depthCompare: "sometimes" as "less" })).toThrow("comparison")
    validateDepthState(undefined)

    expect(() => validateStencilValue(-1, "mask")).toThrow("unsigned 32-bit")
    expect(() => validateStencilValue(0x100000000, "mask")).toThrow("unsigned 32-bit")
    expect(() => validateStencilValue(0xffffffff, "mask")).not.toThrow()

    expect(() => validateStencilState({ readMask: -1 })).toThrow("read mask")
    expect(() => validateStencilState({ writeMask: 0x100000000 })).toThrow("write mask")
    expect(() => validateStencilState({ front: { compare: "sometimes" as "always" } })).toThrow("comparison")
    expect(() => validateStencilState({ back: { failOp: "explode" as "keep" } })).toThrow("operation")
    expect(validateStencilState(undefined)).toBeUndefined()
  })
})

describe("draw and render validators", () => {
  it("rejects invalid draw counts", () => {
    expect(() => validateDrawCounts(-1, 1, 0, false)).toThrow("vertex count")
    expect(() => validateDrawCounts(1, 0, 0, false)).toThrow("instance count")
    expect(() => validateDrawCounts(1, 1, -1, false)).toThrow("first vertex")
    expect(() => validateDrawCounts(1, 1, -1, true)).toThrow("first index")
    expect(validateDrawCounts(3, 2, 0, false)).toBeUndefined()
  })

  it("rejects missing or undersized vertex bindings", () => {
    const layouts = [{
      arrayStride: 8,
      stepMode: "vertex" as const,
      attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" as const }]
    }]
    const small = { buffer: { size: 8 }, offset: 0 }

    expect(() => validateVertexBufferBindings(layouts, new Map(), 3, 1, 0, false)).toThrow("required")
    expect(() => validateVertexBufferBindings(layouts, new Map([[0, small]]), 3, 1, 0, false)).toThrow("too small")

    const indexed = { buffer: { size: 4 }, offset: 0 }
    expect(validateVertexBufferBindings(layouts, new Map([[0, indexed]]), 3, 1, 0, true)).toBeUndefined()

    const instanceLayouts = [{
      arrayStride: 8,
      stepMode: "instance" as const,
      attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" as const }]
    }]
    expect(() => validateVertexBufferBindings(instanceLayouts, new Map([[0, small]]), 3, 2, 0, false)).toThrow("instance range")
  })

  it("rejects out-of-range indexed draws", () => {
    expect(() => validateIndexedDrawRange(8, 0, "uint16", 0, 5)).toThrow("exceeds")
    expect(validateIndexedDrawRange(8, 0, "uint16", 0, 4)).toBeUndefined()
  })

  it("rejects invalid render options", () => {
    expect(() => validateRenderOptions(64, 64, { clearColor: [Number.NaN, 0, 0, 1] })).toThrow("finite")
    expect(() => validateRenderOptions(64, 64, { clearDepth: 1.5 })).toThrow("between zero and one")
    expect(() => validateRenderOptions(64, 64, { clearStencil: -1 })).toThrow("unsigned 32-bit")
    expect(() => validateRenderOptions(64, 64, { viewport: [0, 0, Number.NaN, 4] })).toThrow("finite")
    expect(() => validateRenderOptions(64, 64, { viewport: [-1, 0, 4, 4] })).toThrow("non-negative")
    expect(() => validateRenderOptions(64, 64, { viewport: [0, 0, 65, 4] })).toThrow("exceeds")
    expect(() => validateRenderOptions(64, 64, { scissor: [0, 0, 1.5, 4] })).toThrow("integers")
    expect(() => validateRenderOptions(64, 64, { scissor: [-1, 0, 4, 4] })).toThrow("non-negative")
    expect(() => validateRenderOptions(64, 64, { scissor: [0, 0, 65, 4] })).toThrow("exceeds")
    expect(validateRenderOptions(64, 64, {
      clearColor: [0, 0, 0, 1],
      clearDepth: 1,
      clearStencil: 0,
      viewport: [0, 0, 64, 64],
      scissor: [0, 0, 32, 32]
    })).toBeUndefined()
  })

  it("rejects invalid compute workgroups", () => {
    expect(() => validateComputeWorkgroups(0, 1, 1)).toThrow("X dimension")
    expect(() => validateComputeWorkgroups(1, -1, 1)).toThrow("Y dimension")
    expect(() => validateComputeWorkgroups(1, 1, 1.5)).toThrow("Z dimension")
    expect(validateComputeWorkgroups(2, 2, 2)).toBeUndefined()
  })
})

describe("misc utilities", () => {
  it("detects promise-like values", () => {
    expect(isPromiseLike(Promise.resolve())).toBe(true)
    expect(isPromiseLike({ then: () => {} })).toBe(true)
    expect(isPromiseLike({})).toBe(false)
    expect(isPromiseLike(null)).toBe(false)
    expect(isPromiseLike(42)).toBe(false)
  })

  it("falls back to unknown source info for unparsable stacks", () => {
    const original = Error.stackTraceLimit
    try {
      Error.stackTraceLimit = 0
      expect(parseSource()).toEqual({ file: "unknown", line: -1, column: -1 })
    } finally {
      Error.stackTraceLimit = original
    }
  })
})
