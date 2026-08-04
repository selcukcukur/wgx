/**
 * * Configuration options for observing the WebGL2 context lifecycle
 */
export interface ContextLifecycleOptions {
  /**
   * * Callback invoked when the WebGL2 context is lost
   */
  onLost?: (event: WebGLContextEvent) => void

  /**

   * * Callback invoked when the WebGL2 context is restored

   */
  onRestored?: (event: WebGLContextEvent) => void

  /**
   * Prevent the default context-loss behavior
   *
   * @default true
   */
  preventDefault?: boolean
}

/**
 * Observe WebGL2 context loss and restoration events
 *
 * **Parameters**
 * - `canvas` – Canvas that owns the WebGL2 context
 * - `options` – Context lifecycle callbacks and behavior
 *    - `onLost` – Callback invoked when the context is lost
 *    - `onRestored` – Callback invoked when the context is restored
 *    - `preventDefault` – Allow the context to be restored (default: true)
 *
 * **Usage**
 * ```ts
 * const unsubscribe = observeContext(canvas, {
 *   onLost: () => stopRendering(),
 *   onRestored: () => rebuildResources()
 * })
 *
 * unsubscribe()
 * ```
 */
export function observeContext(
  canvas: HTMLCanvasElement,
  options: ContextLifecycleOptions = {}
): () => void {
  // Forward the context loss event and allow the browser to restore it
  const handleContextLost = (event: Event) => {
    if (options.preventDefault !== false) event.preventDefault()
    options.onLost?.(event as WebGLContextEvent)
  }

  // Forward the context restoration event to the consumer
  const handleContextRestored = (event: Event) => {
    options.onRestored?.(event as WebGLContextEvent)
  }

  // Register both lifecycle listeners
  canvas.addEventListener("webglcontextlost", handleContextLost)
  canvas.addEventListener("webglcontextrestored", handleContextRestored)

  // Return a cleanup function that removes both listeners
  return () => {
    canvas.removeEventListener("webglcontextlost", handleContextLost)
    canvas.removeEventListener("webglcontextrestored", handleContextRestored)
  }
}
