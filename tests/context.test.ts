import { describe, expect, it, mock, spyOn } from "bun:test"

import { createCanvasContext, observeContext, resizeCanvas } from "@obvia/wgx"
import { createWebGL2Mock } from "./mock-webgl2"

describe("context", () => {
  it("requests only a WebGL2 context", () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext

    expect(createCanvasContext(canvas)).toBe(context)
    expect(canvas.getContext).toHaveBeenCalledTimes(1)
    expect(canvas.getContext).toHaveBeenCalledWith("webgl2", {})
  })

  it("supports object-style context creation", () => {
    const canvas = document.createElement("canvas")
    const context = createWebGL2Mock()
    canvas.getContext = mock(() => context) as unknown as typeof canvas.getContext

    expect(createCanvasContext({ canvas, options: { alpha: false } })).toBe(context)
    expect(canvas.getContext).toHaveBeenCalledWith("webgl2", { alpha: false })
  })

  it("returns null when WebGL2 is unavailable", () => {
    const canvas = document.createElement("canvas")
    canvas.getContext = mock(() => null)

    expect(createCanvasContext(canvas)).toBeNull()
  })

  it("throws when WebGL2 is unavailable in strict mode", () => {
    const canvas = document.createElement("canvas")
    canvas.getContext = mock(() => null)

    expect(() => createCanvasContext(canvas, { strict: true })).toThrow("Failed to initialize WebGL2 context")
  })

  it("observes loss, prevents default, restores, and unsubscribes", () => {
    const canvas = document.createElement("canvas")
    const onLost = mock()
    const onRestored = mock()
    const unsubscribe = observeContext(canvas, { onLost, onRestored })
    const lost = new Event("webglcontextlost", { cancelable: true })

    canvas.dispatchEvent(lost)
    canvas.dispatchEvent(new Event("webglcontextrestored"))
    expect(lost.defaultPrevented).toBe(true)
    expect(onLost).toHaveBeenCalledTimes(1)
    expect(onRestored).toHaveBeenCalledTimes(1)

    unsubscribe()
    canvas.dispatchEvent(new Event("webglcontextrestored"))
    expect(onRestored).toHaveBeenCalledTimes(1)
  })

  it("resizes with DPR limits and invokes the callback", () => {
    const canvas = document.createElement("canvas")
    const onResize = mock()
    spyOn(canvas, "getBoundingClientRect").mockImplementation(() => ({ width: 100, height: 50 } as DOMRect))

    resizeCanvas(canvas, { source: 3, max: { dpr: 2 }, onResize })
    expect(canvas.width).toBe(200)
    expect(canvas.height).toBe(100)
    expect(onResize).toHaveBeenCalledWith(200, 100)
    resizeCanvas(canvas, { source: 3, max: { dpr: 2 }, onResize })
    expect(onResize).toHaveBeenCalledTimes(2)
  })
})
