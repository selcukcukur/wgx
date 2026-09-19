import type { WGXBufferUsage } from "./type"

/** Resolve the byte length of a buffer source without copying its contents. */
export function getBufferSourceByteLength(data: BufferSource): number {
  return data.byteLength
}

/** Validate portable buffer creation options before touching a backend API. */
export function validateBufferOptions(
  data: BufferSource | undefined,
  size: number | undefined,
  usage: readonly WGXBufferUsage[]
): number {
  if (usage.length === 0) {
    throw new Error("WGX buffer usage must contain at least one flag.")
  }

  const byteLength = data ? getBufferSourceByteLength(data) : size ?? 0
  if (!Number.isInteger(byteLength) || byteLength <= 0) {
    throw new Error("WGX buffer size must be a positive integer.")
  }

  return byteLength
}

/** Validate a write range against the allocated resource size. */
export function validateBufferWrite(size: number, data: BufferSource, offset: number): void {
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error("WGX buffer write offset must be a non-negative integer.")
  }

  if (offset + data.byteLength > size) {
    throw new Error("WGX buffer write exceeds the allocated buffer size.")
  }
}
