/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest"

import { createWGX } from "@obvia/wgx"
import { createWebGL2Mock } from "./mock-webgl2"

const originalGpu = Object.getOwnPropertyDescriptor(navigator, "gpu")

afterEach(() => {
  if (originalGpu) {
    Object.defineProperty(navigator, "gpu", originalGpu)
  } else {
    Reflect.deleteProperty(navigator, "gpu")
  }
})

describe("WGX WebGL2 backend", () => {
  it("falls back to WebGL2 when WebGPU is unavailable", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = vi.fn((type: string) => type === "webgl2" ? context : null) as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "auto" })

    expect(wgx.backend).toBe("webgl2")
    expect(wgx.native).toBe(context)
    expect(wgx.capabilities.compute).toBe(false)
    expect(wgx.capabilities.maxTextureSize).toBe(16384)
  })

  it("creates, updates, renders, and disposes portable resources", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = vi.fn().mockReturnValue(context)
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const vertices = wgx.createBuffer({
      data: new Float32Array([-1, -1, 1, -1, 0, 1]),
      usage: ["vertex"]
    })
    vertices.write(new Float32Array([0, 0]), 0)

    const shader = wgx.createShader({
      webgl2: {
        vertex: "void main() {}",
        fragment: "void main() {}",
        attributes: { aPosition: 0 }
      }
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      vertex: {
        buffers: [{
          arrayStride: 8,
          attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }]
        }]
      }
    })

    wgx.render({ clearColor: [0, 0, 0, 1] }, pass => {
      pass.setPipeline(pipeline)
      pass.setVertexBuffer(0, vertices)
      pass.draw(3)
    })
    wgx.render(pass => {
      pass.setPipeline(pipeline)
      pass.setVertexBuffer(0, vertices)
      pass.draw(3)
    })

    expect(context.bufferSubData).toHaveBeenCalled()
    expect(context.useProgram).toHaveBeenCalledTimes(1)
    expect(context.createVertexArray).toHaveBeenCalledTimes(1)
    expect(context.drawArrays).toHaveBeenCalledTimes(2)

    wgx.dispose()
    expect(vertices.destroyed).toBe(true)
    expect(shader.destroyed).toBe(true)
    expect(pipeline.destroyed).toBe(true)
  })

  it("applies portable alignment and vertex layout validation before backend work", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = vi.fn().mockReturnValue(context)
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    expect(() => wgx.createBuffer({
      data: new Uint8Array([1, 2, 3]),
      usage: ["vertex"]
    })).toThrow("aligned to four bytes")

    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })

    expect(() => wgx.createRenderPipeline({
      shader,
      vertex: {
        buffers: [{
          arrayStride: 8,
          attributes: [{ shaderLocation: 0, offset: 4, format: "float32x2" }]
        }]
      }
    })).toThrow("exceeds its vertex buffer stride")
  })

  it("rejects invalid buffer usage and cross-device resources", async () => {
    const firstCanvas = document.createElement("canvas")
    const secondCanvas = document.createElement("canvas")
    firstCanvas.getContext = vi.fn().mockReturnValue(createWebGL2Mock())
    secondCanvas.getContext = vi.fn().mockReturnValue(createWebGL2Mock())

    const first = await createWGX({ canvas: firstCanvas, backend: "webgl2" })
    const second = await createWGX({ canvas: secondCanvas, backend: "webgl2" })
    const buffer = first.createBuffer({ size: 16, usage: ["vertex"] })
    const shader = second.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = second.createRenderPipeline({ shader })

    expect(() => buffer.write(new Float32Array(8))).toThrow("exceeds")
    expect(() => {
      second.render(pass => {
        pass.setPipeline(pipeline)
        pass.setVertexBuffer(0, buffer)
      })
    }).toThrow("different device")
  })
})

describe("WGX WebGPU backend", () => {
  it("selects WebGPU first and submits portable render commands", async () => {
    const nativeBuffer = { destroy: vi.fn() }
    const nativePass = {
      setPipeline    : vi.fn(),
      setVertexBuffer: vi.fn(),
      setIndexBuffer : vi.fn(),
      setViewport    : vi.fn(),
      draw           : vi.fn(),
      drawIndexed    : vi.fn(),
      end            : vi.fn()
    }
    const commandEncoder = {
      beginRenderPass: vi.fn(() => nativePass),
      finish         : vi.fn(() => ({ kind: "command-buffer" }))
    }
    const queue = {
      writeBuffer: vi.fn(),
      submit     : vi.fn()
    }
    const nativeDevice = {
      features: { has: vi.fn((feature: string) => feature === "timestamp-query") },
      limits: { maxTextureDimension2D: 8192, maxColorAttachments: 8 },
      queue,
      createBuffer        : vi.fn(() => nativeBuffer),
      createShaderModule  : vi.fn(() => ({ kind: "shader-module" })),
      createRenderPipeline: vi.fn(() => ({ kind: "render-pipeline" })),
      createCommandEncoder: vi.fn(() => commandEncoder)
    }
    const gpu = {
      requestAdapter: vi.fn(async () => ({ requestDevice: vi.fn(async () => nativeDevice) })),
      getPreferredCanvasFormat: vi.fn(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : vi.fn(),
      unconfigure     : vi.fn(),
      getCurrentTexture: vi.fn(() => ({ createView: vi.fn(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = vi.fn((type: string) => type === "webgpu" ? canvasContext : null) as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "auto" })
    const buffer = wgx.createBuffer({
      data: new Float32Array([0, 0, 1, 0, 0, 1]),
      usage: ["vertex"]
    })
    const shader = wgx.createShader({
      webgpu: `
        @vertex fn vertexMain() -> @builtin(position) vec4f { return vec4f(); }
        @fragment fn fragmentMain() -> @location(0) vec4f { return vec4f(1.0); }
      `
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      vertex: {
        buffers: [{
          arrayStride: 8,
          attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }]
        }]
      }
    })

    wgx.render({ clearColor: [0, 0, 0, 1] }, pass => {
      pass.setPipeline(pipeline)
      pass.setVertexBuffer(0, buffer)
      pass.draw(3)
    })

    expect(wgx.backend).toBe("webgpu")
    expect(wgx.capabilities.compute).toBe(true)
    expect(canvasContext.configure).toHaveBeenCalled()
    expect(nativePass.draw).toHaveBeenCalledWith(3, 1, 0)
    expect(queue.submit).toHaveBeenCalledOnce()

    wgx.dispose()
    expect(nativeBuffer.destroy).toHaveBeenCalledOnce()
    expect(canvasContext.unconfigure).toHaveBeenCalledOnce()
  })

  it("falls back when automatic WebGPU initialization fails", async () => {
    Object.defineProperty(navigator, "gpu", {
      configurable: true,
      value: {
        requestAdapter: vi.fn(async () => { throw new Error("adapter failure") }),
        getPreferredCanvasFormat: vi.fn()
      }
    })
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = vi.fn((type: string) => type === "webgl2" ? context : null) as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "auto" })

    expect(wgx.backend).toBe("webgl2")
  })

  it("does not silently fall back when WebGPU is explicitly required", async () => {
    Object.defineProperty(navigator, "gpu", {
      configurable: true,
      value: { requestAdapter: vi.fn(async () => null), getPreferredCanvasFormat: vi.fn() }
    })
    const canvas = document.createElement("canvas")

    await expect(createWGX({ canvas, backend: "webgpu" })).rejects.toThrow("requested WebGPU")
  })
})
