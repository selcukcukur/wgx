import { describe, expect, it, mock } from "bun:test"

import { createToolkit, createToolkitFromCanvas } from "@obvia/wgx"
import { createWebGL2Mock } from "./mock-webgl2"

describe("toolkit", () => {
  it("creates a toolkit directly from a WebGL2 context", () => {
    const context = createWebGL2Mock()
    const toolkit = createToolkit(context)

    expect(toolkit.context).toBe(context)
  })

  it("creates a toolkit from a canvas", () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext

    const toolkit = createToolkitFromCanvas(canvas, { alpha: false })
    expect(toolkit?.context).toBe(context)
    expect(canvas.getContext).toHaveBeenCalledWith("webgl2", { alpha: false })
  })

  it("returns null when a canvas cannot create WebGL2", () => {
    const canvas = document.createElement("canvas")
    canvas.getContext = mock(() => null)

    expect(createToolkitFromCanvas(canvas)).toBeNull()
  })

  it("creates vertex and index buffers without repeated targets", () => {
    const context = createWebGL2Mock()
    const toolkit = createToolkit(context)
    const vertices = new Float32Array([0, 1, 2])
    const indices = new Uint16Array([0, 1, 2])

    const vertexBuffer = toolkit.createVertexBuffer(vertices)
    const indexBuffer = toolkit.createIndexBuffer(indices, { usage: context.DYNAMIC_DRAW })

    expect(vertexBuffer).toBeDefined()
    expect(indexBuffer).toBeDefined()
    expect(context.bufferData).toHaveBeenCalledWith(context.ARRAY_BUFFER, vertices, context.STATIC_DRAW)
    expect(context.bufferData).toHaveBeenCalledWith(context.ELEMENT_ARRAY_BUFFER, indices, context.DYNAMIC_DRAW)
  })

  it("creates and tracks programs, textures, framebuffers, and vertex arrays", () => {
    const context = createWebGL2Mock()
    const toolkit = createToolkit(context)
    const buffer = toolkit.createVertexBuffer(new Float32Array([0, 1, 2]))
    const program = toolkit.createProgram({ vertex: "vertex", fragment: "fragment" })
    const texture = toolkit.createTexture(null)
    const framebuffer = toolkit.createFramebuffer({ width: 16, height: 16 })
    const vertexArray = toolkit.createVertexArray({
      attributes: [{ location: 0, size: 3, type: context.FLOAT, buffer }]
    })

    expect(program).toBeDefined()
    expect(texture).toBeDefined()
    expect(framebuffer).toBeDefined()
    expect(vertexArray).toBeDefined()
  })

  it("delegates render operations without repeating the context", () => {
    const context = createWebGL2Mock()
    const toolkit = createToolkit(context)

    toolkit.setViewport()
    toolkit.clear({ color: [0, 0, 0, 1], depth: 1 })
    toolkit.draw({ mode: context.TRIANGLES, count: 3 })

    expect(context.viewport).toHaveBeenCalledWith(0, 0, 640, 480)
    expect(context.clear).toHaveBeenCalled()
    expect(context.drawArrays).toHaveBeenCalledWith(context.TRIANGLES, 0, 3)
  })

  it("creates and draws an indexed mesh with one high-level call", () => {
    const context = createWebGL2Mock()
    const toolkit = createToolkit(context)
    const mesh = toolkit.createMesh({
      attributes: [{
        location: 0,
        size: 3,
        type: context.FLOAT,
        data: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])
      }],
      indices: new Uint16Array([0, 1, 2]),
      indexType: context.UNSIGNED_SHORT,
      count: 3
    })

    toolkit.drawMesh(mesh)
    expect(mesh.vertexBuffers).toHaveLength(1)
    expect(mesh.indexBuffer).not.toBeNull()
    expect(context.drawElements).toHaveBeenCalledWith(
      context.TRIANGLES,
      3,
      context.UNSIGNED_SHORT,
      0
    )
  })

  it("provides scoped framebuffer and vertex-array operations", () => {
    const context = createWebGL2Mock()
    const toolkit = createToolkit(context)
    const framebuffer = toolkit.createFramebuffer({ width: 16, height: 16 })
    const vertexArray = toolkit.createVertexArray({ attributes: [] })
    const renderCallback = mock(() => "rendered")

    expect(toolkit.withFramebuffer(framebuffer, renderCallback)).toBe("rendered")
    expect(toolkit.withVertexArray(vertexArray, renderCallback)).toBe("rendered")
    expect(renderCallback).toHaveBeenCalledTimes(2)
  })

  it("disposes every tracked resource once and remains idempotent", () => {
    const context = createWebGL2Mock()
    const toolkit = createToolkit(context)
    const buffer = toolkit.createVertexBuffer(new Float32Array([0, 1, 2]))
    toolkit.createProgram({ vertex: "vertex", fragment: "fragment" })
    toolkit.createTexture(null)
    toolkit.createFramebuffer({ width: 16, height: 16 })
    toolkit.createVertexArray({
      attributes: [{ location: 0, size: 3, type: context.FLOAT, buffer }]
    })

    toolkit.destroy()
    const deletionCounts = {
      buffers     : (context.deleteBuffer as unknown as ReturnType<typeof mock>).mock.calls.length,
      framebuffers: (context.deleteFramebuffer as unknown as ReturnType<typeof mock>).mock.calls.length,
      programs    : (context.deleteProgram as unknown as ReturnType<typeof mock>).mock.calls.length,
      textures    : (context.deleteTexture as unknown as ReturnType<typeof mock>).mock.calls.length,
      vertexArrays: (context.deleteVertexArray as unknown as ReturnType<typeof mock>).mock.calls.length
    }

    toolkit.destroy()
    expect((context.deleteBuffer as unknown as ReturnType<typeof mock>).mock.calls).toHaveLength(deletionCounts.buffers)
    expect((context.deleteFramebuffer as unknown as ReturnType<typeof mock>).mock.calls).toHaveLength(deletionCounts.framebuffers)
    expect((context.deleteProgram as unknown as ReturnType<typeof mock>).mock.calls).toHaveLength(deletionCounts.programs)
    expect((context.deleteTexture as unknown as ReturnType<typeof mock>).mock.calls).toHaveLength(deletionCounts.textures)
    expect((context.deleteVertexArray as unknown as ReturnType<typeof mock>).mock.calls).toHaveLength(deletionCounts.vertexArrays)
  })
})
