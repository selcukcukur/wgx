import type { WGXBufferUsage, WGXIndexFormat, WGXVertexBufferLayout, WGXVertexFormat } from "./type"

/** Resolve the byte length of a buffer source without copying its contents. */
export function getBufferSourceByteLength(data: BufferSource): number {
  return data.byteLength
}

/** Resolve the byte width of one portable vertex format. */
export function getVertexFormatByteSize(format: WGXVertexFormat): number {
  const components = format.endsWith("x2") ? 2 : format.endsWith("x3") ? 3 : format.endsWith("x4") ? 4 : 1
  return components * 4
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

  if (data && byteLength % 4 !== 0) {
    throw new Error("WGX initial buffer data size must be aligned to four bytes.")
  }

  return byteLength
}

/** Validate a write range against the allocated resource size and portable alignment rules. */
export function validateBufferWrite(size: number, data: BufferSource, offset: number): void {
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error("WGX buffer write offset must be a non-negative integer.")
  }

  if (offset % 4 !== 0 || data.byteLength % 4 !== 0) {
    throw new Error("WGX buffer writes must use four-byte aligned offsets and data sizes.")
  }

  if (offset + data.byteLength > size) {
    throw new Error("WGX buffer write exceeds the allocated buffer size.")
  }
}

/** Validate a vertex buffer binding offset shared by both render backends. */
export function validateVertexBufferOffset(size: number, offset: number): void {
  if (!Number.isInteger(offset) || offset < 0 || offset >= size) {
    throw new Error("WGX vertex buffer offset is outside the buffer.")
  }

  if (offset % 4 !== 0) {
    throw new Error("WGX vertex buffer offset must be aligned to four bytes.")
  }
}

/** Validate an index buffer binding offset against its index element width. */
export function validateIndexBufferOffset(size: number, offset: number, format: WGXIndexFormat): void {
  if (!Number.isInteger(offset) || offset < 0 || offset >= size) {
    throw new Error("WGX index buffer offset is outside the buffer.")
  }

  const alignment = format === "uint32" ? 4 : 2
  if (offset % alignment !== 0) {
    throw new Error(`WGX ${format} index buffer offset must be aligned to ${alignment} bytes.`)
  }
}

/** Validate portable vertex buffer layouts before creating a backend pipeline. */
export function validateVertexBufferLayouts(layouts: readonly WGXVertexBufferLayout[]): void {
  const shaderLocations = new Set<number>()

  layouts.forEach((layout, slot) => {
    if (!Number.isInteger(layout.arrayStride) || layout.arrayStride <= 0 || layout.arrayStride % 4 !== 0) {
      throw new Error(`WGX vertex buffer slot ${slot} stride must be a positive four-byte aligned integer.`)
    }

    for (const attribute of layout.attributes) {
      if (!Number.isInteger(attribute.shaderLocation) || attribute.shaderLocation < 0) {
        throw new Error("WGX vertex attribute location must be a non-negative integer.")
      }
      if (shaderLocations.has(attribute.shaderLocation)) {
        throw new Error(`WGX vertex attribute location ${attribute.shaderLocation} is declared more than once.`)
      }
      if (!Number.isInteger(attribute.offset) || attribute.offset < 0 || attribute.offset % 4 !== 0) {
        throw new Error(`WGX vertex attribute location ${attribute.shaderLocation} offset must be a non-negative four-byte aligned integer.`)
      }
      if (attribute.offset + getVertexFormatByteSize(attribute.format) > layout.arrayStride) {
        throw new Error(`WGX vertex attribute location ${attribute.shaderLocation} exceeds its vertex buffer stride.`)
      }

      shaderLocations.add(attribute.shaderLocation)
    }
  })
}
