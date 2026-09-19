import { describe, expect, it, mock } from "bun:test"

import { clear, createRenderLoop, draw, setViewport } from "@obvia/wgx"
import { createWebGL2Mock } from "./mock-webgl2"

describe("render", () => {
  it("clears selected attachments", () => {
    const context = createWebGL2Mock()
    clear(context, { color: [1, 0.5, 0.25, 1], depth: 1, stencil: 0 })

    expect(context.clearColor).toHaveBeenCalledWith(1, 0.5, 0.25, 1)
    expect(context.clearDepth).toHaveBeenCalledWith(1)
    expect(context.clearStencil).toHaveBeenCalledWith(0)
    expect(context.clear).toHaveBeenCalledWith(context.COLOR_BUFFER_BIT | context.DEPTH_BUFFER_BIT | context.STENCIL_BUFFER_BIT)
  })

  it.each([
    [{ mode: 4, count: 3 }, "drawArrays"],
    [{ mode: 4, count: 3, instances: 2 }, "drawArraysInstanced"],
    [{ mode: 4, count: 3, type: 5123 }, "drawElements"],
    [{ mode: 4, count: 3, type: 5123, instances: 2 }, "drawElementsInstanced"]
  ] as const)("dispatches draw options to %s", (options, method) => {
    const context = createWebGL2Mock()
    draw(context, options)
    expect(context[method]).toHaveBeenCalledTimes(1)
  })

  it("rejects invalid draw ranges", () => {
    const context = createWebGL2Mock()
    expect(() => draw(context, { mode: context.TRIANGLES, count: -1 })).toThrow(RangeError)
    expect(() => draw(context, { mode: context.TRIANGLES, count: 1, instances: 0 })).toThrow(RangeError)
  })

  it("uses drawing-buffer dimensions for the default viewport", () => {
    const context = createWebGL2Mock()
    setViewport(context)
    expect(context.viewport).toHaveBeenCalledWith(0, 0, 640, 480)
  })

  it("starts, advances, clamps delta, and stops a render loop", () => {
    const callbacks: FrameRequestCallback[] = []
    const cancel = mock()
    const originalRequestAnimationFrame = globalThis.requestAnimationFrame
    const originalCancelAnimationFrame = globalThis.cancelAnimationFrame

    globalThis.requestAnimationFrame = mock((callback: FrameRequestCallback) => {
      callbacks.push(callback)
      return callbacks.length
    })
    globalThis.cancelAnimationFrame = cancel

    try {
      const render = mock()
      const loop = createRenderLoop(render)

      loop.start()
      loop.start()
      callbacks.shift()!(100)
      callbacks.shift()!(500)

      expect(render).toHaveBeenNthCalledWith(1, { time: 100, delta: 0, frame: 0 })
      expect(render).toHaveBeenNthCalledWith(2, { time: 500, delta: 0.1, frame: 1 })
      expect(loop.running).toBe(true)
      loop.stop()
      expect(cancel).toHaveBeenCalledTimes(1)
      expect(loop.running).toBe(false)
    } finally {
      globalThis.requestAnimationFrame = originalRequestAnimationFrame
      globalThis.cancelAnimationFrame = originalCancelAnimationFrame
    }
  })
})
