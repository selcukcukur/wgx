import { clear, draw, setViewport } from "../src"
import {
  formatBenchmarkReport,
  runBenchmarks,
  type BenchmarkCase,
} from "./utility/benchmark"

const drawContext = {
  drawArrays: () => undefined,
} as unknown as WebGL2RenderingContext

const clearContext = {
  COLOR_BUFFER_BIT: 0x4000,
  clear: () => undefined,
  clearColor: () => undefined,
} as unknown as WebGL2RenderingContext

const viewportContext = {
  drawingBufferWidth: 1920,
  drawingBufferHeight: 1080,
  viewport: () => undefined,
} as unknown as WebGL2RenderingContext

const benchmarks: BenchmarkCase[] = [
  {
    name: "non-indexed draw dispatch",
    run: () => draw(drawContext, { mode: 4, count: 3 }),
  },
  {
    name: "color attachment clear",
    run: () => clear(clearContext, { color: [0, 0, 0, 1] }),
  },
  {
    name: "default viewport resolution",
    run: () => setViewport(viewportContext),
  },
]

const report = runBenchmarks(benchmarks)

console.log(
  formatBenchmarkReport(report),
)

// CI can request the complete raw sample set without changing local output
const jsonPath = process.env.WGX_BENCHMARK_JSON

if (jsonPath) {
  await Bun.write(
    jsonPath,
    JSON.stringify(report, null, 2) + "\n",
  )
}
