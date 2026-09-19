/**
 * One WGX hot-path operation measured by the benchmark harness
 */
export interface BenchmarkCase {
  /**
   * Human-readable workload name shown in benchmark output
   */
  name: string

  /**
   * Operation executed repeatedly inside measured samples
   */
  run: () => unknown
}

/**
 * Statistical summary for one measured WGX workload
 */
export interface BenchmarkResult {
  /**
   * Workload name
   */
  name: string

  /**
   * Raw nanoseconds-per-operation samples
   */
  samples: number[]

  /**
   * Median nanoseconds per operation
   */
  p50: number

  /**
   * 95th percentile nanoseconds per operation
   */
  p95: number

  /**
   * Throughput derived from the median sample
   */
  operationsPerSecond: number
}

/**
 * Complete WGX benchmark report suitable for text and JSON output
 */
export interface BenchmarkReport {
  /**
   * Report schema version
   */
  version: 1

  /**
   * Runtime metadata available to the benchmark process
   */
  runtime: {
    bun?: string
    platform: string
    arch: string
  }

  /**
   * Measured workload results
   */
  results: BenchmarkResult[]
}

let benchmarkSink: unknown

/**
 * Return one percentile from an ordered numeric sample set
 *
 * **Parameters**
 * - `ordered` – Ascending numeric samples
 * - `fraction` – Percentile expressed in the inclusive range `[0, 1]`
 *
 * **Returns**
 * - `number` – Sample selected for the requested percentile
 */
const percentile = (
  ordered: readonly number[],
  fraction: number,
): number => {
  const index = Math.min(
    ordered.length - 1,
    Math.max(0, Math.ceil(ordered.length * fraction) - 1),
  )

  return ordered[index]!
}

/**
 * Execute one benchmark operation repeatedly while keeping its result observable
 *
 * **Parameters**
 * - `run` – Operation to execute
 * - `iterations` – Number of calls to perform
 *
 * **Returns**
 * - `void` – Stores the last operation result in the benchmark sink
 */
const execute = (
  run: () => unknown,
  iterations: number,
): void => {
  for (let index = 0; index < iterations; index++) {
    benchmarkSink = run()
  }
}

/**
 * Measure a deterministic collection of WGX hot-path operations
 *
 * **Parameters**
 * - `benchmarks` – Workloads to measure
 *
 * **Returns**
 * - `BenchmarkReport` – Median and p95 timing data for every workload
 */
export const runBenchmarks = (
  benchmarks: readonly BenchmarkCase[],
): BenchmarkReport => {
  const results = benchmarks.map((benchmark) => {
    execute(benchmark.run, 10_000)

    const samples: number[] = []
    const iterations = 250_000

    for (let sample = 0; sample < 9; sample++) {
      const startedAt = performance.now()
      execute(benchmark.run, iterations)
      const elapsedMs = performance.now() - startedAt
      samples.push((elapsedMs * 1e6) / iterations)
    }

    const ordered = [...samples].sort((left, right) => left - right)
    const p50 = percentile(ordered, 0.5)
    const p95 = percentile(ordered, 0.95)

    return {
      name: benchmark.name,
      samples,
      p50,
      p95,
      operationsPerSecond: p50 === 0 ? Number.POSITIVE_INFINITY : 1e9 / p50,
    }
  })

  return {
    version: 1,
    runtime: {
      bun: typeof Bun !== "undefined" ? Bun.version : undefined,
      platform: process.platform,
      arch: process.arch,
    },
    results,
  }
}

/**
 * Format a WGX benchmark report for terminal and GitHub Actions output
 *
 * **Parameters**
 * - `report` – Measured benchmark report
 *
 * **Returns**
 * - `string` – Multi-line human-readable benchmark report
 */
export const formatBenchmarkReport = (
  report: BenchmarkReport,
): string => {
  const lines = [
    "@obvia/wgx benchmark",
    `runtime: Bun ${report.runtime.bun ?? "unknown"} · ${report.runtime.platform}/${report.runtime.arch}`,
    "method: 9 samples × 250,000 operations after warmup · p50 and p95 reported independently",
  ]

  for (const result of report.results) {
    lines.push(
      "",
      result.name,
      `  p50 ${result.p50.toFixed(2)} ns/op`,
      `  p95 ${result.p95.toFixed(2)} ns/op`,
      `  throughput ${result.operationsPerSecond.toFixed(0)} ops/s`,
    )
  }

  // Keep the sink observable after the complete suite has finished
  if (benchmarkSink === undefined) {
    lines.push("")
  }

  return lines.join("\n")
}
