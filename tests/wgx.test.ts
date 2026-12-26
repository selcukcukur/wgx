import { afterEach, describe, expect, it, mock } from "bun:test"

import { createWGX, type WGXRenderPass } from "@obvia/wgx"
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
    canvas.getContext = mock((type: string) => type === "webgl2" ? context : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "auto" })

    expect(wgx.backend).toBe("webgl2")
    expect(wgx.native).toBe(context)
    expect(wgx.capabilities.compute).toBe(false)
    expect(wgx.capabilities.maxTextureSize).toBe(16384)
  })

  it("creates, updates, renders, and destroys portable resources", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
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

    wgx.destroy()
    expect(vertices.destroyed).toBe(true)
    expect(shader.destroyed).toBe(true)
    expect(pipeline.destroyed).toBe(true)
  })

  it("applies portable alignment and vertex layout validation before backend work", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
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

    expect(() => wgx.createBuffer({ size: 16, usage: ["vertex", "vertex"] })).toThrow("declared more than once")
    expect(() => wgx.createTexture({
      width: 1,
      height: 1,
      usage: ["texture-binding", "texture-binding"]
    })).toThrow("declared more than once")
    expect(() => wgx.createSampler({ minFilter: "cubic" as never })).toThrow("minification filter")
    expect(() => wgx.createRenderPipeline({
      shader,
      primitive: { cullMode: "side" as never }
    })).toThrow("cull mode")
    expect(() => wgx.createRenderPipeline({
      shader,
      primitive: { topology: "triangle-list", stripIndexFormat: "uint16" }
    })).toThrow("can only be used with line-strip or triangle-strip")
    expect(() => wgx.createRenderPipeline({
      shader,
      stencil: { readMask: -1 }
    })).toThrow("unsigned 32-bit integer")
    expect(() => wgx.createRenderPipeline({
      shader,
      stencil: { front: { passOp: "discard" as never } }
    })).toThrow("stencil operation")
  })

  it("supports normalized and packed vertex formats on WebGL2", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const colors = wgx.createBuffer({
      data: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]),
      usage: ["vertex"]
    })
    const positions = wgx.createBuffer({
      data: new Float32Array([0, 0, 1, 0, 0, 1]),
      usage: ["vertex"]
    })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      vertex: {
        buffers: [
          { arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }] },
          {
            arrayStride: 4,
            attributes: [{ shaderLocation: 1, offset: 0, format: "unorm8x4" }]
          }
        ]
      }
    })

    wgx.render(pass => {
      pass.setPipeline(pipeline)
      pass.setVertexBuffer(0, positions)
      pass.setVertexBuffer(1, colors)
      pass.draw(3)
    })

    expect(context.vertexAttribPointer).toHaveBeenCalledWith(
      1, 4, context.UNSIGNED_BYTE, true, 4, 0
    )
    expect(context.vertexAttribPointer).toHaveBeenCalledWith(
      0, 2, context.FLOAT, false, 8, 0
    )

    const packed = wgx.createBuffer({
      data: new Uint8Array(8),
      usage: ["vertex"]
    })
    const packedPipeline = wgx.createRenderPipeline({
      shader,
      vertex: {
        buffers: [{
          arrayStride: 8,
          attributes: [
            { shaderLocation: 0, offset: 0, format: "uint16x2" },
            { shaderLocation: 1, offset: 4, format: "float16" }
          ]
        }]
      }
    })

    wgx.render(pass => {
      pass.setPipeline(packedPipeline)
      pass.setVertexBuffer(0, packed)
      pass.draw(1)
    })

    expect(context.vertexAttribIPointer).toHaveBeenCalledWith(
      0, 2, context.UNSIGNED_SHORT, 8, 0
    )
    expect(context.vertexAttribPointer).toHaveBeenCalledWith(
      1, 1, context.HALF_FLOAT, false, 8, 4
    )
  })

  it("binds uniform buffers, textures, and samplers through one portable bind group", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const uniforms = wgx.createBuffer({ size: 256, usage: ["uniform"] })
    const texture = wgx.createTexture({
      width: 2,
      height: 2,
      data: new Uint8Array(16)
    })
    texture.write(new Uint8Array([255, 255, 255, 255]), { x: 1, y: 1, width: 1, height: 1 })
    const sampler = wgx.createSampler({ minFilter: "nearest" })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({ shader })
    const bindGroup = wgx.createBindGroup({
      pipeline,
      index: 0,
      entries: [
        { binding: 0, buffer: uniforms, webgl2: { uniformBlock: "Globals" } },
        { binding: 1, texture, webgl2: { uniform: "uTexture", unit: 0 } },
        { binding: 2, sampler, webgl2: { unit: 0 } }
      ]
    })

    const oversized = wgx.createBuffer({ size: 70000, usage: ["uniform"] })
    expect(() => wgx.createBindGroup({
      pipeline,
      index: 1,
      entries: [{ binding: 0, buffer: oversized, webgl2: { uniformBlock: "Globals" } }]
    })).toThrow("binding-size limit")

    wgx.render(pass => {
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bindGroup)
      pass.draw(3)
    })

    expect(context.texSubImage2D).toHaveBeenCalledTimes(1)
    expect(context.uniformBlockBinding).toHaveBeenCalledWith(pipeline.native, 0, 0)
    expect(context.bindBufferRange).toHaveBeenCalledWith(context.UNIFORM_BUFFER, 0, uniforms.native, 0, 256)
    expect(context.uniform1i).toHaveBeenCalledWith(expect.any(Object), 0)
    expect(context.bindSampler).toHaveBeenCalledWith(0, sampler.native)

    texture.destroy()
    expect(() => wgx.render(pass => {
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bindGroup)
      pass.draw(3)
    })).toThrow("texture has already been destroyed")
  })

  it("tracks context loss and lets native callers invalidate cached WebGL2 state", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({ shader })

    wgx.render(pass => {
      pass.setPipeline(pipeline)
      pass.draw(3)
    })
    const useProgramCalls = (context.useProgram as unknown as ReturnType<typeof mock>).mock.calls.length

    context.useProgram({ kind: "external-program" } as unknown as WebGLProgram)
    wgx.invalidateState()
    wgx.render(pass => {
      pass.setPipeline(pipeline)
      pass.draw(3)
    })
    expect(context.useProgram).toHaveBeenCalledTimes(useProgramCalls + 2)

    const lost = wgx.lost
    canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }))
    await expect(lost).resolves.toMatchObject({ backend: "webgl2", reason: "context-lost" })
    expect(wgx.state).toBe("lost")
    expect(() => wgx.createBuffer({ size: 16, usage: ["vertex"] })).toThrow("must be recreated")

    wgx.destroy()
    expect(wgx.state).toBe("destroyed")
  })

  it("applies portable depth state and depth clears", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      depth: { depthWriteEnabled: false, depthCompare: "less-equal" }
    })

    wgx.render({ clearDepth: 1 }, pass => {
      pass.setPipeline(pipeline)
      pass.draw(3)
    })

    expect(context.clearDepth).toHaveBeenCalledWith(1)
    expect(context.clear).toHaveBeenCalledWith(context.DEPTH_BUFFER_BIT)
    expect(context.enable).toHaveBeenCalledWith(context.DEPTH_TEST)
    expect(context.depthFunc).toHaveBeenCalledWith(context.LEQUAL)
    expect(context.depthMask).toHaveBeenNthCalledWith(1, true)
    expect(context.depthMask).toHaveBeenNthCalledWith(2, false)
    expect(() => wgx.render({ clearDepth: 2 }, () => {})).toThrow("between zero and one")
  })

  it("applies portable stencil state, references, and clears", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2", webgl2: { stencil: true } })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      stencil: {
        front: { compare: "equal", depthFailOp: "decrement-clamp", passOp: "replace" },
        back: { passOp: "invert" },
        readMask: 0xff,
        writeMask: 0x0f
      }
    })

    wgx.render({ clearStencil: 0 }, pass => {
      pass.setPipeline(pipeline)
      pass.setStencilReference(3)
      pass.draw(3)
    })

    expect(wgx.capabilities.stencil).toBe(true)
    expect(context.clearStencil).toHaveBeenCalledWith(0)
    expect(context.clear).toHaveBeenCalledWith(context.STENCIL_BUFFER_BIT)
    expect(context.enable).toHaveBeenCalledWith(context.STENCIL_TEST)
    expect(context.stencilMask).toHaveBeenNthCalledWith(1, 0xffffffff)
    expect(context.stencilMask).toHaveBeenNthCalledWith(2, 0x0f)
    expect(context.stencilFuncSeparate).toHaveBeenCalledWith(context.FRONT, context.EQUAL, 3, 0xff)
    expect(context.stencilFuncSeparate).toHaveBeenCalledWith(context.BACK, context.ALWAYS, 3, 0xff)
    expect(context.stencilOpSeparate).toHaveBeenCalledWith(
      context.FRONT,
      context.KEEP,
      context.DECR,
      context.REPLACE
    )
    expect(() => wgx.render(pass => pass.setStencilReference(-1))).toThrow("unsigned 32-bit integer")
  })

  it("reports and enforces WebGL2 stencil-buffer availability", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    context.getContextAttributes = () => ({ depth: true, stencil: false } as WebGLContextAttributes)
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })

    expect(wgx.capabilities.stencil).toBe(false)
    expect(() => wgx.createRenderPipeline({ shader, stencil: {} })).toThrow("with a stencil buffer")
    expect(() => wgx.render({ clearStencil: 0 }, () => {})).toThrow("with a stencil buffer")
  })

  it("applies portable blend, color-write, and scissor state", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      fragment: {
        blend: {
          color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha", operation: "add" },
          alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" }
        },
        writeMask: ["red", "green", "blue"]
      }
    })

    wgx.render({ scissor: [8, 12, 320, 240] }, pass => {
      pass.setPipeline(pipeline)
      pass.draw(3)
    })
    wgx.render({ clearColor: [0, 0, 0, 1] }, () => {})

    expect(context.enable).toHaveBeenCalledWith(context.BLEND)
    expect(context.enable).toHaveBeenCalledWith(context.SCISSOR_TEST)
    expect(context.blendFuncSeparate).toHaveBeenCalledWith(
      context.SRC_ALPHA,
      context.ONE_MINUS_SRC_ALPHA,
      context.ONE,
      context.ONE_MINUS_SRC_ALPHA
    )
    expect(context.blendEquationSeparate).toHaveBeenCalledWith(context.FUNC_ADD, context.FUNC_ADD)
    expect(context.colorMask).toHaveBeenNthCalledWith(1, true, true, true, false)
    expect(context.colorMask).toHaveBeenNthCalledWith(2, true, true, true, true)
    expect(context.scissor).toHaveBeenCalledWith(8, 12, 320, 240)
    expect(context.disable).toHaveBeenCalledWith(context.SCISSOR_TEST)
    expect(context.clear).toHaveBeenCalledWith(context.COLOR_BUFFER_BIT)
    expect(() => wgx.render({ scissor: [0, 0, 641, 480] }, () => {})).toThrow("scissor rectangle exceeds")
  })

  it("validates portable vertex draw ranges before backend submission", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })
    const vertices = wgx.createBuffer({ size: 24, usage: ["vertex"] })
    const instances = wgx.createBuffer({ size: 16, usage: ["vertex"] })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      vertex: {
        buffers: [
          { arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x2" }] },
          {
            arrayStride: 8,
            stepMode: "instance",
            attributes: [{ shaderLocation: 1, offset: 0, format: "float32x2" }]
          }
        ]
      }
    })

    expect(() => wgx.render(pass => {
      pass.setPipeline(pipeline)
      pass.setVertexBuffer(0, vertices)
      pass.setVertexBuffer(1, instances)
      pass.draw(4)
    })).toThrow("too small for the requested vertex range")

    expect(() => wgx.render(pass => {
      pass.setPipeline(pipeline)
      pass.setVertexBuffer(0, vertices)
      pass.setVertexBuffer(1, instances)
      pass.draw(3, 3)
    })).toThrow("too small for the requested instance range")

    expect(context.drawArrays).not.toHaveBeenCalled()
  })

  it("validates indexed strip formats before backend submission", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })
    const indices = wgx.createBuffer({ size: 16, usage: ["index"] })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const missingFormat = wgx.createRenderPipeline({
      shader,
      primitive: { topology: "triangle-strip" }
    })
    const uint32Pipeline = wgx.createRenderPipeline({
      shader,
      primitive: { topology: "triangle-strip", stripIndexFormat: "uint32" }
    })

    expect(() => wgx.render(pass => {
      pass.setPipeline(missingFormat)
      pass.setIndexBuffer(indices, "uint16")
      pass.drawIndexed(4)
    })).toThrow("must declare `primitive.stripIndexFormat`")

    expect(() => wgx.render(pass => {
      pass.setPipeline(uint32Pipeline)
      pass.setIndexBuffer(indices, "uint16")
      pass.drawIndexed(4)
    })).toThrow("must match the render pipeline strip index format")

    expect(context.drawElements).not.toHaveBeenCalled()
  })

  it("keeps render passes synchronous, scoped, and non-reentrant", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    let escapedPass!: WGXRenderPass
    wgx.render(pass => {
      escapedPass = pass
    })

    expect(() => escapedPass.draw(0)).toThrow("no longer active")
    expect(() => wgx.render({ viewport: [0, 0, 641, 480] }, () => {})).toThrow("exceeds")
    expect(() => wgx.render(() => {
      wgx.render(() => {})
    })).toThrow("cannot be nested")
    expect(() => wgx.render(async () => {})).toThrow("must be synchronous")
  })

  it("renders into portable texture targets and rejects render feedback loops", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })
    const target = wgx.createTexture({
      width: 64,
      height: 32,
      usage: ["render-attachment", "texture-binding"]
    })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormat: "rgba8unorm" }
    })
    const bindGroup = wgx.createBindGroup({
      pipeline,
      index: 0,
      entries: [{
        binding: 0,
        texture: target,
        webgl2: { uniform: "uTarget", unit: 0 }
      }]
    })

    wgx.render({ target, clearColor: [0, 0, 0, 1] }, pass => {
      pass.setPipeline(pipeline)
      pass.draw(3)
    })

    expect(context.framebufferTexture2D).toHaveBeenCalledWith(
      context.FRAMEBUFFER,
      context.COLOR_ATTACHMENT0,
      context.TEXTURE_2D,
      target.native,
      0
    )
    expect(context.renderbufferStorage).toHaveBeenCalledWith(
      context.RENDERBUFFER,
      context.DEPTH24_STENCIL8,
      64,
      32
    )
    expect(context.viewport).toHaveBeenCalledWith(0, 0, 64, 32)

    expect(() => wgx.render({ target }, pass => {
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bindGroup)
    })).toThrow("cannot be sampled in the same render pass")

    const canvasPipeline = wgx.createRenderPipeline({ shader })
    expect(() => wgx.render({ target }, pass => {
      pass.setPipeline(canvasPipeline)
    })).toThrow("color target format does not match")

    target.destroy()
    expect(context.deleteFramebuffer).toHaveBeenCalledTimes(1)
    expect(context.deleteRenderbuffer).toHaveBeenCalledTimes(1)
  })

  it("rejects invalid buffer usage and cross-device resources", async () => {
    const firstCanvas = document.createElement("canvas")
    const secondCanvas = document.createElement("canvas")
    firstCanvas.getContext = mock(() => createWebGL2Mock()) as unknown as typeof firstCanvas.getContext
    secondCanvas.getContext = mock(() => createWebGL2Mock()) as unknown as typeof secondCanvas.getContext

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

  it("rejects compute pipelines, compute passes, and storage buffers", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })
    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })

    expect(wgx.capabilities.compute).toBe(false)
    expect(wgx.capabilities.storageBufferOffsetAlignment).toBe(0)
    expect(() => wgx.createBuffer({ size: 16, usage: ["storage"] })).toThrow("storage buffers")
    expect(() => wgx.createComputePipeline({ shader })).toThrow("compute pipelines")
    expect(() => wgx.compute(() => {})).toThrow("compute passes")
  })

  it("creates and updates textures in portable non-RGBA8 formats", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const srgbData = new Uint8Array(16)
    const srgb = wgx.createTexture({
      width: 2,
      height: 2,
      format: "rgba8unorm-srgb",
      data: srgbData
    })
    expect(context.texImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 0, context.SRGB8_ALPHA8, 2, 2, 0,
      context.RGBA, context.UNSIGNED_BYTE, srgbData
    )
    srgb.write(new Uint8Array(16))
    expect(context.texSubImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 0, 0, 0, 2, 2,
      context.RGBA, context.UNSIGNED_BYTE, expect.any(Uint8Array)
    )

    const r8Data = new Uint8Array(4)
    const r8 = wgx.createTexture({ width: 2, height: 2, format: "r8unorm", data: r8Data })
    expect(context.texImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 0, context.R8, 2, 2, 0,
      context.RED, context.UNSIGNED_BYTE, r8Data
    )
    r8.write(new Uint8Array(1), { x: 1, y: 1, width: 1, height: 1 })
    expect(context.texSubImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 0, 1, 1, 1, 1,
      context.RED, context.UNSIGNED_BYTE, expect.any(Uint8Array)
    )

    const rg8 = wgx.createTexture({ width: 2, height: 2, format: "rg8unorm", data: new Uint8Array(8) })
    expect(context.texImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 0, context.RG8, 2, 2, 0,
      context.RG, context.UNSIGNED_BYTE, expect.any(Uint8Array)
    )

    expect(() => wgx.createTexture({
      width: 2,
      height: 2,
      format: "r8unorm",
      data: new Uint8Array(5)
    })).toThrow("exactly 4 bytes")
    expect(rg8.format).toBe("rg8unorm")

    expect(() => wgx.createTexture({
      width: 2,
      height: 2,
      usage: ["storage-binding"]
    })).toThrow("storage textures")
  })

  it("allocates and updates mip levels on WebGL2", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const texture = wgx.createTexture({
      width: 4,
      height: 4,
      format: "r8unorm",
      usage: ["texture-binding", "copy-src"],
      mipLevelCount: 3,
      data: new Uint8Array(16)
    })
    expect(texture.mipLevelCount).toBe(3)
    expect(context.texImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 0, context.R8, 4, 4, 0,
      context.RED, context.UNSIGNED_BYTE, expect.any(Uint8Array)
    )
    expect(context.texImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 1, context.R8, 2, 2, 0,
      context.RED, context.UNSIGNED_BYTE, null
    )
    expect(context.texImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 2, context.R8, 1, 1, 0,
      context.RED, context.UNSIGNED_BYTE, null
    )

    texture.write(new Uint8Array(4), { mipLevel: 1 })
    expect(context.texSubImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 1, 0, 0, 2, 2,
      context.RED, context.UNSIGNED_BYTE, expect.any(Uint8Array)
    )
    expect(() => texture.write(new Uint8Array(4), { mipLevel: 3 })).toThrow("outside the allocated mip range")
    expect(() => wgx.createTexture({ width: 4, height: 4, mipLevelCount: 0 })).toThrow("positive integer")
    expect(() => wgx.createTexture({ width: 4, height: 4, mipLevelCount: 4 })).toThrow("exceeds")

    wgx.createSampler({ minFilter: "linear", mipmapFilter: "linear" })
    expect(context.samplerParameteri).toHaveBeenCalledWith(
      expect.anything(), context.TEXTURE_MIN_FILTER, context.LINEAR_MIPMAP_LINEAR
    )
    wgx.createSampler({ minFilter: "nearest", mipmapFilter: "nearest" })
    expect(context.samplerParameteri).toHaveBeenCalledWith(
      expect.anything(), context.TEXTURE_MIN_FILTER, context.NEAREST_MIPMAP_NEAREST
    )
  })

  it("renders to multiple color attachments on WebGL2", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const albedo = wgx.createTexture({
      width: 4, height: 4, format: "rgba8unorm", usage: ["render-attachment"]
    })
    const normal = wgx.createTexture({
      width: 4, height: 4, format: "rgba8unorm", usage: ["render-attachment"]
    })
    const other = wgx.createTexture({
      width: 8, height: 8, format: "rgba8unorm", usage: ["render-attachment"]
    })
    const unbound = wgx.createTexture({ width: 4, height: 4 })

    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormats: ["rgba8unorm", "rgba8unorm"] }
    })

    wgx.render({ targets: [albedo, normal], clearColor: [0, 0, 0, 1] }, pass => {
      pass.setPipeline(pipeline)
      pass.draw(3)
    })

    expect(context.framebufferTexture2D).toHaveBeenCalledWith(
      context.FRAMEBUFFER, context.COLOR_ATTACHMENT0, context.TEXTURE_2D,
      albedo.native, 0
    )
    expect(context.framebufferTexture2D).toHaveBeenCalledWith(
      context.FRAMEBUFFER, context.COLOR_ATTACHMENT0 + 1, context.TEXTURE_2D,
      normal.native, 0
    )
    expect(context.drawBuffers).toHaveBeenCalledWith([
      context.COLOR_ATTACHMENT0, context.COLOR_ATTACHMENT0 + 1
    ])

    const single = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormat: "rgba8unorm" }
    })
    expect(() => wgx.render({ targets: [albedo, normal] }, pass => {
      pass.setPipeline(single)
    })).toThrow("does not match")
    expect(() => wgx.render({ target: albedo, targets: [normal] }, () => {}))
      .toThrow("cannot combine")
    expect(() => wgx.render({ targets: [albedo, albedo] }, () => {}))
      .toThrow("unique")
    expect(() => wgx.render({ targets: [albedo, other] }, () => {}))
      .toThrow("same dimensions")
    expect(() => wgx.render({ targets: [albedo, unbound] }, () => {}))
      .toThrow("render-attachment")

    const mismatched = wgx.createTexture({
      width: 4, height: 4, format: "r8unorm", usage: ["render-attachment"]
    })
    expect(() => wgx.render({ targets: [albedo, mismatched] }, () => {}))
      .toThrow("identical texture formats")
  })

  it("generates mipmaps through the WebGL2 hardware path", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const texture = wgx.createTexture({
      width: 4,
      height: 4,
      format: "r8unorm",
      mipLevelCount: 3,
      data: new Uint8Array(16)
    })
    expect(context.texParameteri).toHaveBeenCalledWith(
      context.TEXTURE_2D, context.TEXTURE_MAX_LEVEL, 2
    )

    await texture.generateMipmaps()
    expect(context.generateMipmap).toHaveBeenCalledWith(context.TEXTURE_2D)

    const flat = wgx.createTexture({ width: 4, height: 4, data: new Uint8Array(64) })
    await expect(flat.generateMipmaps()).rejects.toThrow("more than one mip level")

    wgx.createSampler({ compare: "less-equal" })
    expect(context.samplerParameteri).toHaveBeenCalledWith(
      expect.anything(), context.TEXTURE_COMPARE_MODE, context.COMPARE_REF_TO_TEXTURE
    )
    expect(context.samplerParameteri).toHaveBeenCalledWith(
      expect.anything(), context.TEXTURE_COMPARE_FUNC, context.LEQUAL
    )
    expect(() => wgx.createSampler({ compare: "cubic" as "less" })).toThrow("compare function")
  })

  it("supports user depth attachments on WebGL2", async () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext
    const wgx = await createWGX({ canvas, backend: "webgl2" })

    const color = wgx.createTexture({
      width: 4, height: 4, format: "rgba8unorm", usage: ["render-attachment"]
    })
    const depth = wgx.createTexture({
      width: 4, height: 4, format: "depth24plus", usage: ["render-attachment", "texture-binding"]
    })
    const badDepth = wgx.createTexture({
      width: 4, height: 4, format: "rgba8unorm", usage: ["render-attachment"]
    })
    const unsampled = wgx.createTexture({
      width: 4, height: 4, format: "depth24plus-stencil8", usage: ["render-attachment"]
    })

    expect(context.texImage2D).toHaveBeenCalledWith(
      context.TEXTURE_2D, 0, context.DEPTH_COMPONENT24, 4, 4, 0,
      context.DEPTH_COMPONENT, context.UNSIGNED_INT, null
    )

    const shader = wgx.createShader({
      webgl2: { vertex: "void main() {}", fragment: "void main() {}" }
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormat: "rgba8unorm" },
      depth: { format: "depth24plus" }
    })

    wgx.render({ target: color, depthTarget: depth, clearDepth: 1 }, pass => {
      pass.setPipeline(pipeline)
      pass.draw(3)
    })
    expect(context.framebufferTexture2D).toHaveBeenCalledWith(
      context.FRAMEBUFFER, context.DEPTH_ATTACHMENT, context.TEXTURE_2D,
      depth.native, 0
    )

    expect(() => wgx.render({ depthTarget: depth }, () => {}))
      .toThrow("texture color target")
    expect(() => wgx.render({ target: color, depthTarget: badDepth }, () => {}))
      .toThrow("depth texture format")
    expect(() => wgx.createTexture({
      width: 4, height: 4, format: "depth24plus", usage: ["render-attachment", "copy-src"]
    })).toThrow("only support")
    expect(() => wgx.createTexture({
      width: 4, height: 4, format: "depth24plus-stencil8", usage: ["render-attachment", "texture-binding"]
    })).toThrow("cannot be sampled")

    const mismatched = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormat: "rgba8unorm" },
      depth: {}
    })
    expect(() => wgx.render({ target: color, depthTarget: depth }, pass => {
      pass.setPipeline(mismatched)
    })).toThrow("depth format")

    const ds = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormat: "rgba8unorm" },
      depth: { format: "depth24plus-stencil8" }
    })
    wgx.render({ target: color, depthTarget: unsampled }, pass => {
      pass.setPipeline(ds)
      pass.draw(3)
    })
    expect(context.framebufferTexture2D).toHaveBeenCalledWith(
      context.FRAMEBUFFER, context.DEPTH_STENCIL_ATTACHMENT, context.TEXTURE_2D,
      unsampled.native, 0
    )
  })
})

describe("WGX WebGPU backend", () => {
  it("selects WebGPU first and submits portable render commands", async () => {
    const nativeBuffer = { destroy: mock() }
    const nativeTexture = { createView: mock(() => ({ kind: "texture-view" })), destroy: mock() }
    const nativeDepthTexture = { createView: mock(() => ({ kind: "depth-view" })), destroy: mock() }
    const nativePipeline = { getBindGroupLayout: mock(() => ({ kind: "bind-group-layout" })) }
    const nativePass = {
      setPipeline    : mock(),
      setVertexBuffer: mock(),
      setIndexBuffer : mock(),
      setBindGroup   : mock(),
      setStencilReference: mock(),
      setViewport    : mock(),
      setScissorRect : mock(),
      draw           : mock(),
      drawIndexed    : mock(),
      end            : mock()
    }
    const commandEncoder = {
      beginRenderPass: mock(() => nativePass),
      finish         : mock(() => ({ kind: "command-buffer" }))
    }
    const queue = {
      writeBuffer : mock(),
      writeTexture: mock(),
      submit      : mock()
    }
    let resolveNativeLost!: (info: { reason: string; message: string }) => void
    const nativeLost = new Promise<{ reason: string; message: string }>(resolve => {
      resolveNativeLost = resolve
    })
    const nativeDevice = {
      features: { has: mock((feature: string) => feature === "timestamp-query") },
      lost    : nativeLost,
      limits: { maxTextureDimension2D: 8192, maxColorAttachments: 8, minUniformBufferOffsetAlignment: 256 },
      queue,
      createBuffer        : mock(() => nativeBuffer),
      createShaderModule  : mock(() => ({ kind: "shader-module" })),
      createRenderPipeline: mock(() => nativePipeline),
      createTexture       : mock((descriptor: unknown) =>
        (descriptor as { format?: string }).format === "depth24plus-stencil8" ? nativeDepthTexture : nativeTexture
      ),
      createSampler       : mock(() => ({ kind: "sampler" })),
      createBindGroup     : mock(() => ({ kind: "bind-group" })),
      createCommandEncoder: mock(() => commandEncoder)
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.width = 640
    canvas.height = 480
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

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
      },
      fragment: {
        blend: {
          color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha", operation: "add" },
          alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" }
        },
        writeMask: ["red", "green", "blue"]
      },
      depth: { depthWriteEnabled: false, depthCompare: "less-equal" },
      stencil: {
        front: { compare: "equal", passOp: "replace" },
        readMask: 0xff,
        writeMask: 0x0f
      }
    })
    const uniforms = wgx.createBuffer({ size: 256, usage: ["uniform"] })
    const texture = wgx.createTexture({ width: 1, height: 1, data: new Uint8Array([255, 255, 255, 255]) })
    const sampler = wgx.createSampler()
    const bindGroup = wgx.createBindGroup({
      pipeline,
      index: 0,
      entries: [
        { binding: 0, buffer: uniforms },
        { binding: 1, texture },
        { binding: 2, sampler }
      ]
    })

    wgx.render({ clearColor: [0, 0, 0, 1], clearDepth: 1, clearStencil: 0, scissor: [4, 6, 320, 240] }, pass => {
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bindGroup)
      pass.setVertexBuffer(0, buffer)
      pass.setStencilReference(7)
      pass.draw(3)
    })

    expect(wgx.backend).toBe("webgpu")
    expect(wgx.state).toBe("ready")
    expect(wgx.capabilities.compute).toBe(true)
    expect(wgx.capabilities.stencil).toBe(true)
    expect(canvasContext.configure).toHaveBeenCalled()
    expect(nativePass.draw).toHaveBeenCalledWith(3, 1, 0)
    expect(nativePass.setBindGroup).toHaveBeenCalledWith(0, bindGroup.native)
    expect(nativeDevice.createRenderPipeline).toHaveBeenCalledWith(expect.objectContaining({
      fragment: expect.objectContaining({
        targets: [expect.objectContaining({
          blend: {
            color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha", operation: "add" },
            alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" }
          },
          writeMask: 0x7
        })]
      }),
      depthStencil: expect.objectContaining({
        format            : "depth24plus-stencil8",
        depthWriteEnabled : false,
        depthCompare      : "less-equal",
        stencilReadMask   : 0xff,
        stencilWriteMask  : 0x0f
      })
    }))
    expect(nativePass.setStencilReference).toHaveBeenCalledWith(7)
    expect(nativePass.setScissorRect).toHaveBeenCalledWith(4, 6, 320, 240)
    expect(commandEncoder.beginRenderPass).toHaveBeenCalledWith(expect.objectContaining({
      depthStencilAttachment: expect.objectContaining({
        depthLoadOp: "clear",
        depthClearValue: 1,
        stencilLoadOp: "clear",
        stencilClearValue: 0
      })
    }))
    expect(queue.writeTexture).toHaveBeenCalledTimes(1)
    expect(nativeDevice.createBindGroup).toHaveBeenCalledTimes(1)
    expect(queue.submit).toHaveBeenCalledTimes(1)

    const renderTarget = wgx.createTexture({
      width: 64,
      height: 32,
      usage: ["render-attachment", "texture-binding"]
    })
    const offscreenPipeline = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormat: "rgba8unorm" }
    })

    wgx.render({ target: renderTarget, clearColor: [0, 0, 0, 1] }, pass => {
      pass.setPipeline(offscreenPipeline)
      pass.draw(3)
    })

    expect(nativeDevice.createRenderPipeline).toHaveBeenLastCalledWith(expect.objectContaining({
      fragment: expect.objectContaining({
        targets: [expect.objectContaining({ format: "rgba8unorm" })]
      })
    }))
    expect(commandEncoder.beginRenderPass).toHaveBeenLastCalledWith(expect.objectContaining({
      colorAttachments: [expect.objectContaining({ view: { kind: "texture-view" } })]
    }))

    const feedbackGroup = wgx.createBindGroup({
      pipeline: offscreenPipeline,
      index: 0,
      entries: [{ binding: 0, texture: renderTarget }]
    })
    expect(() => wgx.render({ target: renderTarget }, pass => {
      pass.setPipeline(offscreenPipeline)
      pass.setBindGroup(0, feedbackGroup)
    })).toThrow("cannot be sampled in the same render pass")
    expect(queue.submit).toHaveBeenCalledTimes(2)

    expect(() => wgx.render(pass => {
      pass.setPipeline(pipeline)
      pass.setVertexBuffer(0, buffer)
      pass.draw(4)
    })).toThrow("too small for the requested vertex range")

    resolveNativeLost({ reason: "unknown", message: "GPU device reset" })
    await expect(wgx.lost).resolves.toMatchObject({
      backend: "webgpu",
      reason : "unknown",
      message: "GPU device reset"
    })
    expect(wgx.state).toBe("lost")
    expect(() => wgx.createBuffer({ size: 16, usage: ["vertex"] })).toThrow("must be recreated")

    wgx.destroy()
    expect(nativeBuffer.destroy).toHaveBeenCalledTimes(2)
    expect(nativeTexture.destroy).toHaveBeenCalledTimes(2)
    expect(nativeDepthTexture.destroy).toHaveBeenCalledTimes(3)
    expect(canvasContext.unconfigure).toHaveBeenCalledTimes(1)
    expect(wgx.state).toBe("destroyed")
  })

  it("dispatches compute workgroups through portable pipelines", async () => {
    const nativeBuffer = { destroy: mock() }
    const nativeComputePipeline = { getBindGroupLayout: mock(() => ({ kind: "bind-group-layout" })) }
    const nativeComputePass = {
      setPipeline       : mock(),
      setBindGroup      : mock(),
      dispatchWorkgroups: mock(),
      end               : mock()
    }
    const commandEncoder = {
      beginComputePass: mock(() => nativeComputePass),
      finish          : mock(() => ({ kind: "command-buffer" }))
    }
    const queue = {
      writeBuffer : mock(),
      writeTexture: mock(),
      submit      : mock()
    }
    const nativeDevice = {
      features: { has: mock(() => false) },
      limits  : {
        maxTextureDimension2D: 8192,
        maxColorAttachments: 8,
        minUniformBufferOffsetAlignment: 256,
        minStorageBufferOffsetAlignment: 256
      },
      queue,
      createBuffer         : mock(() => nativeBuffer),
      createShaderModule   : mock(() => ({ kind: "shader-module" })),
      createComputePipeline: mock(() => nativeComputePipeline),
      createBindGroup      : mock(() => ({ kind: "bind-group" })),
      createCommandEncoder : mock(() => commandEncoder)
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "webgpu" })
    const storage = wgx.createBuffer({ size: 64, usage: ["storage"] })
    const shader = wgx.createShader({
      webgpu: `
        @group(0) @binding(0) var<storage, read_write> data: array<f32>;
        @compute @workgroup_size(64)
        fn computeMain(@builtin(global_invocation_id) id: vec3u) {
          data[id.x] = 1.0;
        }
      `
    })
    const pipeline = wgx.createComputePipeline({ shader })
    const bindGroup = wgx.createBindGroup({
      pipeline,
      index: 0,
      entries: [{ binding: 0, buffer: storage }]
    })

    expect(wgx.capabilities.compute).toBe(true)
    expect(wgx.capabilities.storageBufferOffsetAlignment).toBe(256)
    expect(nativeDevice.createBuffer).toHaveBeenCalledWith(expect.objectContaining({
      usage: expect.any(Number)
    }))
    expect(nativeDevice.createComputePipeline).toHaveBeenCalledWith(expect.objectContaining({
      compute: expect.objectContaining({ entryPoint: "computeMain" })
    }))

    wgx.compute(pass => {
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bindGroup)
      pass.dispatchWorkgroups(4, 2, 1)
    })

    expect(nativeComputePass.setPipeline).toHaveBeenCalledWith(nativeComputePipeline)
    expect(nativeComputePass.setBindGroup).toHaveBeenCalledWith(0, bindGroup.native)
    expect(nativeComputePass.dispatchWorkgroups).toHaveBeenCalledWith(4, 2, 1)
    expect(nativeComputePass.end).toHaveBeenCalledTimes(1)
    expect(queue.submit).toHaveBeenCalledTimes(1)

    expect(() => wgx.compute(pass => {
      pass.dispatchWorkgroups(0)
    })).toThrow("pipeline must be set")
    expect(() => wgx.compute(pass => {
      pass.setPipeline(pipeline)
      pass.dispatchWorkgroups(0)
    })).toThrow("X dimension")

    pipeline.destroy()
    expect(pipeline.destroyed).toBe(true)
    expect(bindGroup.destroyed).toBe(true)
  })

  it("batches render and compute passes into one queue submission", async () => {
    let encoderCount = 0
    const renderPass = {
      setPipeline: mock(), setVertexBuffer: mock(), setIndexBuffer: mock(),
      setBindGroup: mock(), setStencilReference: mock(), setViewport: mock(),
      setScissorRect: mock(), draw: mock(), drawIndexed: mock(), end: mock()
    }
    const computePass = {
      setPipeline: mock(), setBindGroup: mock(), dispatchWorkgroups: mock(), end: mock()
    }
    const queue = { writeBuffer: mock(), writeTexture: mock(), submit: mock() }
    const nativeDevice = {
      features: { has: mock(() => false) },
      limits  : {
        maxTextureDimension2D: 8192,
        maxColorAttachments: 8,
        minUniformBufferOffsetAlignment: 256,
        minStorageBufferOffsetAlignment: 256
      },
      queue,
      createTexture        : mock(() => ({ createView: mock(() => ({ kind: "view" })), destroy: mock() })),
      pushErrorScope       : mock(),
      popErrorScope        : mock(async (): Promise<{ message: string } | null> => ({ message: "validation failed" })),
      createCommandEncoder: mock(() => {
        const id = ++encoderCount
        return {
          beginRenderPass: mock(() => renderPass),
          beginComputePass: mock(() => computePass),
          finish: mock(() => ({ kind: "command-buffer", id }))
        }
      })
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "webgpu" })

    wgx.render(() => {})
    expect(queue.submit).toHaveBeenCalledTimes(1)
    expect(queue.submit).toHaveBeenLastCalledWith([{ kind: "command-buffer", id: 1 }])

    wgx.submit(() => {
      wgx.render(() => {})
      wgx.compute(() => {})
      wgx.render({ clearColor: [0, 0, 0, 1] }, () => {})
    })
    expect(queue.submit).toHaveBeenCalledTimes(2)
    expect(queue.submit).toHaveBeenLastCalledWith([
      { kind: "command-buffer", id: 2 },
      { kind: "command-buffer", id: 3 },
      { kind: "command-buffer", id: 4 }
    ])

    expect(() => wgx.submit(() => {
      wgx.submit(() => {})
    })).toThrow("cannot be nested")

    expect(() => wgx.render(() => {
      wgx.submit(() => {})
    })).toThrow("inside a render or compute pass")

    expect(() => wgx.submit(async () => {})).toThrow("must be synchronous")

    expect(() => wgx.submit(() => {
      wgx.render(() => {})
      throw new Error("boom")
    })).toThrow("boom")
    expect(queue.submit).toHaveBeenCalledTimes(3)
    expect(queue.submit).toHaveBeenLastCalledWith([{ kind: "command-buffer", id: 6 }])

    wgx.pushErrorScope("out-of-memory")
    expect(nativeDevice.pushErrorScope).toHaveBeenCalledWith("out-of-memory")
    await expect(wgx.popErrorScope()).resolves.toEqual({ message: "validation failed" })
    nativeDevice.popErrorScope = mock(async (): Promise<{ message: string } | null> => null)
    await expect(wgx.popErrorScope()).resolves.toBeNull()
  })

  it("uploads textures with format-aware byte strides", async () => {
    const nativeTexture = { createView: mock(() => ({ kind: "view" })), destroy: mock() }
    const queue = { writeBuffer: mock(), writeTexture: mock(), submit: mock() }
    const nativeDevice = {
      features: { has: mock(() => false) },
      limits  : {
        maxTextureDimension2D: 8192,
        maxColorAttachments: 8,
        minUniformBufferOffsetAlignment: 256,
        minStorageBufferOffsetAlignment: 256
      },
      queue,
      createBuffer         : mock(() => ({ destroy: mock() })),
      createShaderModule   : mock(() => ({ kind: "shader-module" })),
      createComputePipeline: mock(() => ({ getBindGroupLayout: mock() })),
      createRenderPipeline : mock(() => ({ getBindGroupLayout: mock() })),
      createTexture        : mock(() => nativeTexture),
      createSampler        : mock(() => ({ kind: "sampler" })),
      createBindGroup      : mock(() => ({ kind: "bind-group" })),
      createCommandEncoder : mock(() => ({
        beginRenderPass: mock(() => ({
          setPipeline: mock(), setVertexBuffer: mock(), setIndexBuffer: mock(),
          setBindGroup: mock(), setStencilReference: mock(), setViewport: mock(),
          setScissorRect: mock(), draw: mock(), drawIndexed: mock(), end: mock()
        })),
        finish: mock(() => ({ kind: "command-buffer" }))
      }))
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "webgpu" })
    const r8 = wgx.createTexture({ width: 4, height: 2, format: "r8unorm", data: new Uint8Array(8) })
    expect(queue.writeTexture).toHaveBeenCalledWith(
      { texture: nativeTexture },
      expect.any(Uint8Array),
      { bytesPerRow: 4 },
      { width: 4, height: 2, depthOrArrayLayers: 1 }
    )

    r8.write(new Uint8Array(2), { x: 1, y: 0, width: 2, height: 1 })
    expect(queue.writeTexture).toHaveBeenLastCalledWith(
      { texture: nativeTexture, mipLevel: 0, origin: { x: 1, y: 0, z: 0 } },
      expect.any(Uint8Array),
      { bytesPerRow: 2 },
      { width: 2, height: 1, depthOrArrayLayers: 1 }
    )

    expect(() => wgx.createTexture({
      width: 2,
      height: 2,
      format: "rg8unorm",
      data: new Uint8Array(7)
    })).toThrow("exactly 8 bytes")
  })

  it("reads back buffers through staging copies on WebGPU", async () => {
    const sourceBuffer = {
      mapAsync: mock(async () => {}),
      getMappedRange: mock(() => new ArrayBuffer(0)),
      unmap: mock(),
      destroy: mock()
    }
    const stagingBuffer = {
      mapAsync: mock(async () => {}),
      getMappedRange: mock(() => new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer),
      unmap: mock(),
      destroy: mock()
    }
    const encoder = {
      copyBufferToBuffer: mock(),
      finish: mock(() => ({ kind: "command-buffer" }))
    }
    const queue = { writeBuffer: mock(), writeTexture: mock(), submit: mock() }
    const nativeDevice = {
      features: { has: mock(() => false) },
      limits  : {
        maxTextureDimension2D: 8192,
        maxColorAttachments: 8,
        minUniformBufferOffsetAlignment: 256,
        minStorageBufferOffsetAlignment: 256
      },
      queue,
      createBuffer: mock((descriptor: { usage: number }) =>
        (descriptor.usage & 0x01) === 0x01 ? stagingBuffer : sourceBuffer
      ),
      createCommandEncoder: mock(() => encoder)
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "webgpu" })
    const buffer = wgx.createBuffer({ data: new Uint8Array(8), usage: ["copy-src"] })

    const result = await buffer.read()
    expect(result.byteLength).toBe(8)
    expect(new Uint8Array(result)).toEqual(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))
    expect(encoder.copyBufferToBuffer).toHaveBeenCalledWith(sourceBuffer, 0, stagingBuffer, 0, 8)
    expect(stagingBuffer.mapAsync).toHaveBeenCalledWith("read-only")
    expect(stagingBuffer.unmap).toHaveBeenCalledTimes(1)
    expect(stagingBuffer.destroy).toHaveBeenCalledTimes(1)
    expect(queue.submit).toHaveBeenCalledTimes(1)

    const vertexOnly = wgx.createBuffer({ size: 8, usage: ["vertex"] })
    await expect(vertexOnly.read()).rejects.toThrow("copy-src")
  })

  it("reads back textures through padded staging rows on WebGPU", async () => {
    const nativeTexture = { createView: mock(() => ({ kind: "view" })), destroy: mock() }
    const stagingBuffer = {
      mapAsync: mock(async () => {}),
      getMappedRange: mock(() => {
        const mapped = new Uint8Array(512)
        for (let i = 0; i < mapped.length; i++) mapped[i] = i & 0xff
        return mapped.buffer
      }),
      unmap: mock(),
      destroy: mock()
    }
    const encoder = {
      copyBufferToBuffer: mock(),
      copyTextureToBuffer: mock(),
      finish: mock(() => ({ kind: "command-buffer" }))
    }
    const queue = { writeBuffer: mock(), writeTexture: mock(), submit: mock() }
    const nativeDevice = {
      features: { has: mock(() => false) },
      limits  : {
        maxTextureDimension2D: 8192,
        maxColorAttachments: 8,
        minUniformBufferOffsetAlignment: 256,
        minStorageBufferOffsetAlignment: 256
      },
      queue,
      createBuffer: mock((descriptor: { usage: number }) =>
        (descriptor.usage & 0x01) === 0x01 ? stagingBuffer : { mapAsync: mock(), getMappedRange: mock(), unmap: mock(), destroy: mock() }
      ),
      createTexture: mock(() => nativeTexture),
      createCommandEncoder: mock(() => encoder)
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "webgpu" })
    const texture = wgx.createTexture({
      width: 4,
      height: 2,
      format: "r8unorm",
      usage: ["copy-src"],
      data: new Uint8Array(8)
    })

    expect(nativeDevice.createTexture).toHaveBeenCalledWith(expect.objectContaining({
      usage: expect.any(Number)
    }))

    const result = await texture.read()
    expect(result).toBeInstanceOf(Uint8Array)
    expect(result.byteLength).toBe(8)
    expect(Array.from(result)).toEqual([0, 1, 2, 3, 0, 1, 2, 3])
    expect(encoder.copyTextureToBuffer).toHaveBeenCalledWith(
      { texture: nativeTexture, mipLevel: 0 },
      { buffer: stagingBuffer, bytesPerRow: 256, rowsPerImage: 2 },
      { width: 4, height: 2, depthOrArrayLayers: 1 }
    )
    expect(stagingBuffer.mapAsync).toHaveBeenCalledWith("read-only")
    expect(stagingBuffer.destroy).toHaveBeenCalledTimes(1)

    const sampled = wgx.createTexture({ width: 1, height: 1 })
    await expect(sampled.read()).rejects.toThrow("copy-src")
  })

  it("supports mip levels on WebGPU textures", async () => {
    const nativeTexture = { createView: mock(() => ({ kind: "view" })), destroy: mock() }
    const stagingBuffer = {
      mapAsync: mock(async () => {}),
      getMappedRange: mock(() => new Uint8Array(1024).fill(7).buffer),
      unmap: mock(),
      destroy: mock()
    }
    const encoder = {
      copyBufferToBuffer: mock(),
      copyTextureToBuffer: mock(),
      finish: mock(() => ({ kind: "command-buffer" }))
    }
    const queue = { writeBuffer: mock(), writeTexture: mock(), submit: mock() }
    const nativeDevice = {
      features: { has: mock(() => false) },
      limits  : {
        maxTextureDimension2D: 8192,
        maxColorAttachments: 8,
        minUniformBufferOffsetAlignment: 256,
        minStorageBufferOffsetAlignment: 256
      },
      queue,
      createBuffer         : mock(() => stagingBuffer),
      createTexture        : mock(() => nativeTexture),
      createSampler        : mock(() => ({ kind: "sampler" })),
      createCommandEncoder : mock(() => encoder)
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "webgpu" })
    const texture = wgx.createTexture({
      width: 4,
      height: 4,
      format: "r8unorm",
      usage: ["texture-binding", "copy-src"],
      mipLevelCount: 3,
      data: new Uint8Array(16),
      label: "mip-chain"
    })
    expect(texture.mipLevelCount).toBe(3)
    expect(nativeDevice.createTexture).toHaveBeenCalledWith(expect.objectContaining({
      mipLevelCount: 3,
      label: "mip-chain"
    }))

    texture.write(new Uint8Array(4), { mipLevel: 1 })
    expect(queue.writeTexture).toHaveBeenLastCalledWith(
      { texture: nativeTexture, mipLevel: 1, origin: { x: 0, y: 0, z: 0 } },
      expect.any(Uint8Array),
      { bytesPerRow: 2 },
      { width: 2, height: 2, depthOrArrayLayers: 1 }
    )

    const level1 = await texture.read({ mipLevel: 1 })
    expect(level1.byteLength).toBe(4)
    expect(encoder.copyTextureToBuffer).toHaveBeenLastCalledWith(
      { texture: nativeTexture, mipLevel: 1 },
      { buffer: stagingBuffer, bytesPerRow: 256, rowsPerImage: 2 },
      { width: 2, height: 2, depthOrArrayLayers: 1 }
    )

    expect(() => texture.write(new Uint8Array(1), { mipLevel: 3 })).toThrow("outside the allocated mip range")
    await expect(texture.read({ mipLevel: 9 })).rejects.toThrow("outside the allocated mip range")

    wgx.createSampler({ minFilter: "linear", mipmapFilter: "linear", label: "trilinear" })
    expect(nativeDevice.createSampler).toHaveBeenCalledWith(expect.objectContaining({
      minFilter: "linear",
      mipmapFilter: "linear",
      label: "trilinear"
    }))

    await texture.generateMipmaps()
    expect(queue.writeTexture).toHaveBeenLastCalledWith(
      { texture: nativeTexture, mipLevel: 2, origin: { x: 0, y: 0, z: 0 } },
      expect.any(Uint8Array),
      { bytesPerRow: 1 },
      { width: 1, height: 1, depthOrArrayLayers: 1 }
    )
    const mip1Write = queue.writeTexture.mock.calls.at(-2)
    expect(mip1Write?.[0]).toEqual({ texture: nativeTexture, mipLevel: 1, origin: { x: 0, y: 0, z: 0 } })
    expect(mip1Write?.[2]).toEqual({ bytesPerRow: 2 })
    expect(mip1Write?.[3]).toEqual({ width: 2, height: 2, depthOrArrayLayers: 1 })
    expect(new Uint8Array(mip1Write?.[1] as Uint8Array)).toEqual(new Uint8Array([7, 7, 7, 7]))
  })

  it("renders to multiple color attachments on WebGPU", async () => {
    const nativeTexture = { createView: mock(() => ({ kind: "texture-view" })), destroy: mock() }
    const nativeDepthTexture = { createView: mock(() => ({ kind: "depth-view" })), destroy: mock() }
    const nativePipeline = { getBindGroupLayout: mock(() => ({ kind: "bind-group-layout" })) }
    const nativePass = {
      setPipeline    : mock(),
      setVertexBuffer: mock(),
      setIndexBuffer : mock(),
      setBindGroup   : mock(),
      setStencilReference: mock(),
      setViewport    : mock(),
      setScissorRect : mock(),
      draw           : mock(),
      drawIndexed    : mock(),
      end            : mock()
    }
    const commandEncoder = {
      beginRenderPass: mock(() => nativePass),
      finish         : mock(() => ({ kind: "command-buffer" }))
    }
    const queue = { writeBuffer: mock(), writeTexture: mock(), submit: mock() }
    const nativeDevice = {
      features: { has: mock(() => false) },
      limits  : {
        maxTextureDimension2D: 8192,
        maxColorAttachments: 8,
        minUniformBufferOffsetAlignment: 256,
        minStorageBufferOffsetAlignment: 256
      },
      queue,
      createBuffer        : mock(() => ({ destroy: mock() })),
      createShaderModule  : mock(() => ({ kind: "shader-module" })),
      createRenderPipeline: mock(() => nativePipeline),
      createTexture       : mock((descriptor: { format?: string }) =>
        descriptor.format === "depth24plus-stencil8" ? nativeDepthTexture : nativeTexture
      ),
      createSampler       : mock(() => ({ kind: "sampler" })),
      createBindGroup     : mock(() => ({ kind: "bind-group" })),
      createCommandEncoder: mock(() => commandEncoder)
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "webgpu" })
    const albedo = wgx.createTexture({
      width: 4, height: 4, format: "rgba8unorm", usage: ["render-attachment"]
    })
    const normal = wgx.createTexture({
      width: 4, height: 4, format: "r8unorm", usage: ["render-attachment"]
    })
    const shader = wgx.createShader({
      webgpu: `
        @vertex fn vertexMain() -> @builtin(position) vec4f { return vec4f(); }
        @fragment fn fragmentMain() -> @location(0) vec4f { return vec4f(1.0); }
      `
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormats: ["rgba8unorm", "r8unorm"] }
    })

    wgx.render({ targets: [albedo, normal], clearColor: [0, 0, 0, 1] }, pass => {
      pass.setPipeline(pipeline)
      pass.draw(3)
    })

    expect(commandEncoder.beginRenderPass).toHaveBeenCalledWith(expect.objectContaining({
      colorAttachments: [
        expect.objectContaining({ view: { kind: "texture-view" }, loadOp: "clear" }),
        expect.objectContaining({ view: { kind: "texture-view" }, loadOp: "clear" })
      ]
    }))
    expect(nativePass.draw).toHaveBeenCalledWith(3, 1, 0)
    expect(queue.submit).toHaveBeenCalledTimes(1)

    const mismatched = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormats: ["r8unorm", "rgba8unorm"] }
    })
    expect(() => wgx.render({ targets: [albedo, normal] }, pass => {
      pass.setPipeline(mismatched)
    })).toThrow("does not match")
  })

  it("renders depth into a user depth texture on WebGPU", async () => {
    const nativeTexture = { createView: mock(() => ({ kind: "texture-view" })), destroy: mock() }
    const nativeDepthTexture = { createView: mock(() => ({ kind: "depth-view" })), destroy: mock() }
    const nativePipeline = { getBindGroupLayout: mock(() => ({ kind: "bind-group-layout" })) }
    const nativePass = {
      setPipeline    : mock(),
      setVertexBuffer: mock(),
      setIndexBuffer : mock(),
      setBindGroup   : mock(),
      setStencilReference: mock(),
      setViewport    : mock(),
      setScissorRect : mock(),
      draw           : mock(),
      drawIndexed    : mock(),
      end            : mock()
    }
    const commandEncoder = {
      beginRenderPass: mock(() => nativePass),
      finish         : mock(() => ({ kind: "command-buffer" }))
    }
    const queue = { writeBuffer: mock(), writeTexture: mock(), submit: mock() }
    const nativeDevice = {
      features: { has: mock(() => false) },
      limits  : {
        maxTextureDimension2D: 8192,
        maxColorAttachments: 8,
        minUniformBufferOffsetAlignment: 256,
        minStorageBufferOffsetAlignment: 256
      },
      queue,
      createBuffer        : mock(() => ({ destroy: mock() })),
      createShaderModule  : mock(() => ({ kind: "shader-module" })),
      createRenderPipeline: mock(() => nativePipeline),
      createTexture       : mock((descriptor: { format?: string }) =>
        descriptor.format === "depth24plus-stencil8" ? nativeDepthTexture : nativeTexture
      ),
      createSampler       : mock(() => ({ kind: "sampler" })),
      createBindGroup     : mock(() => ({ kind: "bind-group" })),
      createCommandEncoder: mock(() => commandEncoder)
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "webgpu" })
    const color = wgx.createTexture({
      width: 4, height: 4, format: "rgba8unorm", usage: ["render-attachment"]
    })
    const depth = wgx.createTexture({
      width: 4, height: 4, format: "depth24plus", usage: ["render-attachment", "texture-binding"]
    })
    const shader = wgx.createShader({
      webgpu: `
        @vertex fn vertexMain() -> @builtin(position) vec4f { return vec4f(); }
        @fragment fn fragmentMain() -> @location(0) vec4f { return vec4f(1.0); }
      `
    })
    const pipeline = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormat: "rgba8unorm" },
      depth: { format: "depth24plus" }
    })
    expect(nativeDevice.createRenderPipeline).toHaveBeenCalledWith(expect.objectContaining({
      depthStencil: expect.objectContaining({ format: "depth24plus" })
    }))

    wgx.render({ target: color, depthTarget: depth, clearDepth: 1 }, pass => {
      pass.setPipeline(pipeline)
      pass.draw(3)
    })

    expect(commandEncoder.beginRenderPass).toHaveBeenCalledWith(expect.objectContaining({
      depthStencilAttachment: expect.objectContaining({
        view: { kind: "texture-view" },
        depthClearValue: 1
      })
    }))

    const wrongFormat = wgx.createRenderPipeline({
      shader,
      fragment: { targetFormat: "rgba8unorm" },
      depth: {}
    })
    expect(() => wgx.render({ target: color, depthTarget: depth }, pass => {
      pass.setPipeline(wrongFormat)
    })).toThrow("depth format")

    expect(() => wgx.createTexture({
      width: 4, height: 4, format: "depth24plus", data: new Uint8Array(4), usage: ["render-attachment"]
    })).toThrow("pixel data")
  })

  it("creates storage textures for compute bind groups on WebGPU", async () => {
    const nativeTexture = { createView: mock(() => ({ kind: "view" })), destroy: mock() }
    const nativeComputePipeline = { getBindGroupLayout: mock(() => ({ kind: "bind-group-layout" })) }
    const queue = { writeBuffer: mock(), writeTexture: mock(), submit: mock() }
    const nativeDevice = {
      features: { has: mock(() => false) },
      limits  : {
        maxTextureDimension2D: 8192,
        maxColorAttachments: 8,
        minUniformBufferOffsetAlignment: 256,
        minStorageBufferOffsetAlignment: 256
      },
      queue,
      createBuffer         : mock(() => ({ destroy: mock() })),
      createShaderModule   : mock(() => ({ kind: "shader-module" })),
      createComputePipeline: mock(() => nativeComputePipeline),
      createRenderPipeline : mock(() => ({ getBindGroupLayout: mock() })),
      createTexture        : mock(() => nativeTexture),
      createSampler        : mock(() => ({ kind: "sampler" })),
      createBindGroup      : mock(() => ({ kind: "bind-group" })),
      createCommandEncoder : mock(() => ({
        beginComputePass: mock(() => ({
          setPipeline: mock(), setBindGroup: mock(), dispatchWorkgroups: mock(), end: mock()
        })),
        finish: mock(() => ({ kind: "command-buffer" }))
      }))
    }
    const gpu = {
      requestAdapter: mock(async () => ({ requestDevice: mock(async () => nativeDevice) })),
      getPreferredCanvasFormat: mock(() => "bgra8unorm")
    }
    Object.defineProperty(navigator, "gpu", { configurable: true, value: gpu })

    const canvasContext = {
      configure       : mock(),
      unconfigure     : mock(),
      getCurrentTexture: mock(() => ({ createView: mock(() => ({ kind: "view" })) }))
    }
    const canvas = document.createElement("canvas")
    canvas.getContext = mock((type: string) => type === "webgpu" ? canvasContext : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "webgpu" })
    const storageTexture = wgx.createTexture({
      width: 8,
      height: 8,
      format: "rgba8unorm",
      usage: ["storage-binding"]
    })

    expect(nativeDevice.createTexture).toHaveBeenCalledWith(expect.objectContaining({
      usage: 0x0a
    }))

    const shader = wgx.createShader({
      webgpu: `
        @group(0) @binding(0) var outputTexture: texture_storage_2d<rgba8unorm, write>;
        @compute @workgroup_size(8)
        fn computeMain(@builtin(global_invocation_id) id: vec3u) {
          textureStore(outputTexture, id.xy, vec4f(1.0));
        }
      `
    })
    const pipeline = wgx.createComputePipeline({ shader })
    const bindGroup = wgx.createBindGroup({
      pipeline,
      index: 0,
      entries: [{ binding: 0, texture: storageTexture }]
    })

    wgx.compute(pass => {
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, bindGroup)
      pass.dispatchWorkgroups(1)
    })
    expect(queue.submit).toHaveBeenCalledTimes(1)
  })

  it("falls back when automatic WebGPU initialization fails", async () => {
    Object.defineProperty(navigator, "gpu", {
      configurable: true,
      value: {
        requestAdapter: mock(async () => { throw new Error("adapter failure") }),
        getPreferredCanvasFormat: mock()
      }
    })
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock((type: string) => type === "webgl2" ? context : null) as unknown as typeof canvas.getContext

    const wgx = await createWGX({ canvas, backend: "auto" })

    expect(wgx.backend).toBe("webgl2")
  })

  it("does not silently fall back when WebGPU is explicitly required", async () => {
    Object.defineProperty(navigator, "gpu", {
      configurable: true,
      value: { requestAdapter: mock(async () => null), getPreferredCanvasFormat: mock() }
    })
    const canvas = document.createElement("canvas")

    await expect(createWGX({ canvas, backend: "webgpu" })).rejects.toThrow("requested WebGPU")
  })
})
