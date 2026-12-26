import { describe, expect, it } from "bun:test"

import {
  createBuffer,
  createFramebuffer,
  createTexture2D,
  createVertexArray,
  deleteFramebuffer,
  deleteVertexArray,
  updateBuffer,
  updateBufferPartial,
  withFramebuffer,
  withVertexArray
} from "@obvia/wgx"
import { createWebGL2Mock } from "./mock-webgl2"

describe("resources", () => {
  it("creates and uploads a buffer", () => {
    const context = createWebGL2Mock()
    const data = new Float32Array([0, 1, 2])
    const buffer = createBuffer(context, { target: context.ARRAY_BUFFER, data })

    expect(buffer).not.toBeNull()
    expect(context.bindBuffer).toHaveBeenCalledWith(context.ARRAY_BUFFER, buffer)
    expect(context.bufferData).toHaveBeenCalledWith(context.ARRAY_BUFFER, data, context.STATIC_DRAW)
  })

  it("returns null or throws when buffer creation fails", () => {
    const context = createWebGL2Mock()
    context.createBuffer = (() => null) as unknown as typeof context.createBuffer
    const options = { target: context.ARRAY_BUFFER, data: new Float32Array() }

    expect(createBuffer(context, options)).toBeNull()
    expect(() => createBuffer(context, { ...options, strict: true })).toThrow("Failed to create WebGL2 buffer")
  })

  it("updates complete and partial buffer data", () => {
    const context = createWebGL2Mock()
    const buffer = {} as WebGLBuffer
    const data = new Uint8Array([1, 2])

    updateBuffer(context, buffer, { target: context.ARRAY_BUFFER, data, usage: context.STATIC_DRAW })
    updateBufferPartial(context, buffer, { target: context.ARRAY_BUFFER, data, offset: 8 })
    expect(context.bufferData).toHaveBeenCalledWith(context.ARRAY_BUFFER, data, context.STATIC_DRAW)
    expect(context.bufferSubData).toHaveBeenCalledWith(context.ARRAY_BUFFER, 8, data)
  })

  it("creates an initialized placeholder texture", () => {
    const context = createWebGL2Mock()
    const texture = createTexture2D(context, null)

    expect(texture).not.toBeNull()
    expect(context.texImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D,
      0,
      context.RGBA,
      1,
      1,
      0,
      context.RGBA,
      context.UNSIGNED_BYTE,
      expect.any(Uint8Array)
    )
    expect(context.bindTexture).toHaveBeenLastCalledWith(context.TEXTURE_2D, null)
  })

  it("configures an image texture and generates mipmaps", () => {
    const context = createWebGL2Mock()
    const image = {} as TexImageSource
    createTexture2D(context, image, { generateMipmap: true })

    expect(context.texImage2D).toHaveBeenCalledWith(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, image)
    expect(context.generateMipmap).toHaveBeenCalledWith(context.TEXTURE_2D)
  })

  it("creates and deletes a complete framebuffer", () => {
    const context = createWebGL2Mock()
    const resource = createFramebuffer(context, { width: 128, height: 64, strict: true })!

    expect(resource.width).toBe(128)
    expect(resource.height).toBe(64)
    expect(resource.depth).not.toBeNull()
    expect(context.framebufferTexture2D).toHaveBeenCalledTimes(1)
    expect(context.framebufferRenderbuffer).toHaveBeenCalledTimes(1)

    deleteFramebuffer(context, resource)
    expect(context.deleteRenderbuffer).toHaveBeenCalledWith(resource.depth)
    expect(context.deleteTexture).toHaveBeenCalledWith(resource.texture)
    expect(context.deleteFramebuffer).toHaveBeenCalledWith(resource.framebuffer)
  })

  it("rejects invalid and incomplete framebuffers", () => {
    const context = createWebGL2Mock()
    expect(createFramebuffer(context, { width: 0, height: 1 })).toBeNull()
    expect(() => createFramebuffer(context, { width: 1, height: 0, strict: true })).toThrow(RangeError)

    context.checkFramebufferStatus = () => 0
    expect(createFramebuffer(context, { width: 1, height: 1 })).toBeNull()
    expect(context.deleteFramebuffer).toHaveBeenCalledTimes(1)
  })

  it("restores framebuffer and viewport after success and failure", () => {
    const context = createWebGL2Mock()
    const resource = createFramebuffer(context, { width: 20, height: 10, depth: false })!
    const result = withFramebuffer(context, resource, () => "rendered")

    expect(result).toBe("rendered")
    expect(context.viewport).toHaveBeenCalledWith(0, 0, 20, 10)
    expect(context.viewport).toHaveBeenLastCalledWith(1, 2, 3, 4)
    expect(() => withFramebuffer(context, resource, () => { throw new Error("render failed") })).toThrow("render failed")
    expect(context.bindFramebuffer).toHaveBeenLastCalledWith(context.FRAMEBUFFER, null)
  })

  it("creates floating-point and integer instanced vertex attributes", () => {
    const context = createWebGL2Mock()
    const vertexArray = createVertexArray(context, {
      attributes: [
        { location: 0, size: 3, type: context.FLOAT, buffer: {} as WebGLBuffer },
        { location: 1, size: 4, type: context.UNSIGNED_BYTE, buffer: {} as WebGLBuffer, integer: true, divisor: 1 }
      ],
      indexBuffer: {} as WebGLBuffer,
      strict: true
    })!

    expect(context.vertexAttribPointer).toHaveBeenCalledTimes(1)
    expect(context.vertexAttribIPointer).toHaveBeenCalledTimes(1)
    expect(context.vertexAttribDivisor).toHaveBeenCalledWith(1, 1)
    expect(context.bindBuffer).toHaveBeenCalledWith(context.ELEMENT_ARRAY_BUFFER, expect.any(Object))

    deleteVertexArray(context, vertexArray)
    expect(context.deleteVertexArray).toHaveBeenCalledWith(vertexArray)
  })

  it("scopes vertex-array binding and restores it after failure", () => {
    const context = createWebGL2Mock()
    const vertexArray = {} as WebGLVertexArrayObject
    expect(withVertexArray(context, vertexArray, () => 42)).toBe(42)
    expect(() => withVertexArray(context, vertexArray, () => { throw new Error("draw failed") })).toThrow("draw failed")
    expect(context.bindVertexArray).toHaveBeenLastCalledWith(null)
  })
})
