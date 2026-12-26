import { afterEach, beforeEach, mock, spyOn } from "bun:test"
import { GlobalRegistrator } from "very-happy-dom"

GlobalRegistrator.register()

// very-happy-dom ships a minimal canvas element without EventTarget or layout
// APIs. WGX only needs these on canvas, so polyfill them once on the shared
// prototype instead of pulling in a heavier DOM implementation.
const canvasPrototype = Object.getPrototypeOf(document.createElement("canvas")) as HTMLCanvasElement

type CanvasListener = (event: Event) => void
const canvasListeners = new WeakMap<HTMLCanvasElement, Map<string, Set<CanvasListener>>>()

function canvasListenerMap(canvas: HTMLCanvasElement): Map<string, Set<CanvasListener>> {
  let listeners = canvasListeners.get(canvas)
  if (!listeners) {
    listeners = new Map()
    canvasListeners.set(canvas, listeners)
  }
  return listeners
}

canvasPrototype.addEventListener = function addEventListener(
  this: HTMLCanvasElement,
  type: string,
  listener: EventListenerOrEventListenerObject | null
): void {
  if (!listener) return
  const callback = typeof listener === "function" ? listener : (event: Event) => listener.handleEvent(event)
  const byType = canvasListenerMap(this)
  let set = byType.get(type)
  if (!set) {
    set = new Set()
    byType.set(type, set)
  }
  set.add(callback as CanvasListener)
}

canvasPrototype.removeEventListener = function removeEventListener(
  this: HTMLCanvasElement,
  type: string,
  listener: EventListenerOrEventListenerObject | null
): void {
  if (!listener) return
  const callback = typeof listener === "function" ? listener : (event: Event) => listener.handleEvent(event)
  canvasListeners.get(this)?.get(type)?.delete(callback as CanvasListener)
}

canvasPrototype.dispatchEvent = function dispatchEvent(this: HTMLCanvasElement, event: Event): boolean {
  for (const listener of canvasListeners.get(this)?.get(event.type) ?? []) {
    listener.call(this, event)
    if (event.defaultPrevented) break
  }
  return !event.defaultPrevented
}

canvasPrototype.getBoundingClientRect = function getBoundingClientRect(): DOMRect {
  return {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: this.width,
    bottom: this.height,
    width: this.width,
    height: this.height,
    toJSON: () => ({})
  } as DOMRect
}

beforeEach(() => {
  spyOn(console, "error").mockImplementation(() => {})
})

beforeEach(() => {
  spyOn(canvasPrototype, "getContext").mockImplementation(() => null)
})

afterEach(() => {
  mock.restore()
})
