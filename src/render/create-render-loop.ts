/**
 * * Values supplied to every render-loop callback
 */
export interface RenderLoopFrame {
  /**
   * * Current high-resolution timestamp in milliseconds
   */
  time: number

  /**

   * * Time elapsed since the previous frame in seconds

   */
  delta: number

  /**

   * * Number of frames rendered since the loop started

   */
  frame: number
}

/**

 * * Controller returned by `createRenderLoop`

 */
export interface RenderLoop {
  /**
   * * Start or resume rendering
   */
  start(): void

  /**

   * * Stop rendering and cancel the pending animation frame

   */
  stop(): void

  /**

   * * Whether the loop is currently active

   */
  readonly running: boolean
}

/**
 * Create a controllable animation frame render loop
 *
 * **Parameters**
 * - `renderCallback` – Callback invoked for every animation frame
 *    - `time` – Current high-resolution timestamp in milliseconds
 *    - `delta` – Time elapsed since the previous frame in seconds
 *    - `frame` – Number of frames rendered since the loop started
 *
 * **Notes**
 * - Delta time is clamped to 100ms to avoid large simulation jumps
 * - Calling `start` while running or `stop` while stopped has no effect
 *
 * **Usage**
 * ```ts
 * const loop = createRenderLoop(({ time, delta, frame }) => {
 *   updateScene(delta)
 *   renderScene(time, frame)
 * })
 *
 * loop.start()
 * loop.stop()
 * ```
 */
export function createRenderLoop(renderCallback: (frame: RenderLoopFrame) => void): RenderLoop {
  let animationFrame = 0
  let previousTime = 0
  let frameCount = 0
  let running = false

  const renderFrame = (time: number) => {
    if (!running) return

    const delta = previousTime === 0 ? 0 : Math.min((time - previousTime) / 1000, 0.1)
    previousTime = time
    renderCallback({ time, delta, frame: frameCount++ })
    animationFrame = requestAnimationFrame(renderFrame)
  }

  return {
    start() {
      if (running) return
      running = true
      previousTime = 0
      animationFrame = requestAnimationFrame(renderFrame)
    },
    stop() {
      if (!running) return
      running = false
      cancelAnimationFrame(animationFrame)
    },
    get running() {
      return running
    }
  }
}
