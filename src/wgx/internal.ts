import type {
  WGXAddressMode,
  WGXBlendFactor,
  WGXBlendOperation,
  WGXBufferUsage,
  WGXColorWrite,
  WGXCompareFunction,
  WGXDepthState,
  WGXFilterMode,
  WGXIndexFormat,
  WGXPrimitiveTopology,
  WGXRenderOptions,
  WGXRenderPipelineOptions,
  WGXSamplerOptions,
  WGXStencilOperation,
  WGXStencilState,
  WGXTexture,
  WGXTextureData,
  WGXTextureFormat,
  WGXTextureUsage,
  WGXVertexBufferLayout,
  WGXVertexFormat
} from "./type"

/** Resolve the byte length of a buffer source without copying its contents. */
export function getBufferSourceByteLength(data: BufferSource): number {
  return data.byteLength
}

/** Resolve the byte width of one portable vertex format. */
const vertexFormatByteSizes: Record<WGXVertexFormat, number> = {
  float32   : 4,
  float32x2 : 8,
  float32x3 : 12,
  float32x4 : 16,
  float16   : 2,
  float16x2 : 4,
  float16x4 : 8,
  sint32    : 4,
  sint32x2  : 8,
  sint32x3  : 12,
  sint32x4  : 16,
  sint16    : 2,
  sint16x2  : 4,
  sint16x4  : 8,
  sint8     : 1,
  sint8x2   : 2,
  sint8x4   : 4,
  uint32    : 4,
  uint32x2  : 8,
  uint32x3  : 12,
  uint32x4  : 16,
  uint16    : 2,
  uint16x2  : 4,
  uint16x4  : 8,
  uint8     : 1,
  uint8x2   : 2,
  uint8x4   : 4,
  unorm8x2  : 2,
  unorm8x4  : 4,
  snorm8x2  : 2,
  snorm8x4  : 4,
  unorm16x2 : 4,
  unorm16x4 : 8,
  snorm16x2 : 4,
  snorm16x4 : 8
}

export function getVertexFormatByteSize(format: WGXVertexFormat): number {
  const size = vertexFormatByteSizes[format]
  if (size === undefined) throw new Error("WGX vertex format is not supported.")
  return size
}

const bufferUsages = new Set<WGXBufferUsage>(["vertex", "index", "uniform", "storage", "copy-src", "copy-dst"])

/** Validate portable buffer creation options before touching a backend API. */
export function validateBufferOptions(
  data: BufferSource | undefined,
  size: number | undefined,
  usage: readonly WGXBufferUsage[]
): number {
  if (usage.length === 0) {
    throw new Error("WGX buffer usage must contain at least one flag.")
  }

  const declaredUsages = new Set<WGXBufferUsage>()
  for (const value of usage) {
    if (!bufferUsages.has(value)) throw new Error("WGX buffer usage contains an unsupported flag.")
    if (declaredUsages.has(value)) throw new Error(`WGX buffer usage \`${value}\` is declared more than once.`)
    declaredUsages.add(value)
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

/** Validate a positive two-dimensional texture size. */
export function validateTextureSize(width: number, height: number): void {
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw new Error("WGX texture dimensions must be positive integers.")
  }
}

const textureFormats = new Set<WGXTextureFormat>([
  "rgba8unorm",
  "rgba8unorm-srgb",
  "rg8unorm",
  "r8unorm",
  "depth24plus",
  "depth32float",
  "depth24plus-stencil8"
])
const depthTextureFormats = new Set<WGXTextureFormat>([
  "depth24plus",
  "depth32float",
  "depth24plus-stencil8"
])
const textureUsages = new Set<WGXTextureUsage>(["texture-binding", "storage-binding", "render-attachment", "copy-src", "copy-dst"])

/** Whether a portable texture format stores depth or depth-stencil data. */
export function isDepthTextureFormat(format: WGXTextureFormat): boolean {
  return depthTextureFormats.has(format)
}

/** Bytes per pixel for each portable texture format. */
export function getTextureFormatBytesPerPixel(format: WGXTextureFormat): number {
  if (format === "r8unorm") return 1
  if (format === "rg8unorm") return 2
  return 4
}

/** Validate portable texture format and usage flags before backend allocation. */
export function validateTextureDescriptor(format: WGXTextureFormat, usage: readonly WGXTextureUsage[]): void {
  if (!textureFormats.has(format)) throw new Error("WGX texture format is not supported.")
  if (usage.length === 0) throw new Error("WGX texture usage must contain at least one flag.")

  const declaredUsages = new Set<WGXTextureUsage>()
  for (const value of usage) {
    if (!textureUsages.has(value)) throw new Error("WGX texture usage contains an unsupported flag.")
    if (declaredUsages.has(value)) throw new Error(`WGX texture usage \`${value}\` is declared more than once.`)
    declaredUsages.add(value)
  }

  if (isDepthTextureFormat(format)) {
    if (declaredUsages.has("storage-binding") || declaredUsages.has("copy-src") || declaredUsages.has("copy-dst")) {
      throw new Error("WGX depth textures only support `texture-binding` and `render-attachment` usages.")
    }
    if (format === "depth24plus-stencil8" && declaredUsages.has("texture-binding")) {
      throw new Error("WGX `depth24plus-stencil8` textures cannot be sampled.")
    }
  }
}

/** Maximum number of mip levels supported by a texture of the given size. */
export function getTextureMaxMipLevelCount(width: number, height: number): number {
  return Math.floor(Math.log2(Math.max(width, height))) + 1
}

/** Pixel dimensions of one mip level. */
export function getTextureMipLevelSize(
  width: number,
  height: number,
  level: number
): { width: number; height: number } {
  return {
    width : Math.max(1, Math.floor(width / 2 ** level)),
    height: Math.max(1, Math.floor(height / 2 ** level))
  }
}

/** Validate a portable mip-level count against the texture dimensions. */
export function validateTextureMipLevelCount(
  mipLevelCount: number,
  width: number,
  height: number
): void {
  if (!Number.isInteger(mipLevelCount) || mipLevelCount < 1) {
    throw new Error("WGX texture mip level count must be a positive integer.")
  }
  if (mipLevelCount > getTextureMaxMipLevelCount(width, height)) {
    throw new Error("WGX texture mip level count exceeds the texture dimensions.")
  }
}

/** Validate pixel data against the requested texture region and format. */
export function validateTextureData(
  data: WGXTextureData,
  width: number,
  height: number,
  format: WGXTextureFormat = "rgba8unorm"
): void {
  const required = width * height * getTextureFormatBytesPerPixel(format)
  if (data.byteLength !== required) {
    throw new Error(`WGX ${format} texture data must contain exactly ${required} bytes.`)
  }
}

/** Validate and normalize a texture write region. */
export function validateTextureWrite(
  textureWidth: number,
  textureHeight: number,
  data: WGXTextureData,
  options: { x?: number; y?: number; width?: number; height?: number; mipLevel?: number } = {},
  format: WGXTextureFormat = "rgba8unorm",
  mipLevelCount = 1
): { x: number; y: number; width: number; height: number; mipLevel: number } {
  const mipLevel = options.mipLevel ?? 0
  if (!Number.isInteger(mipLevel) || mipLevel < 0 || mipLevel >= mipLevelCount) {
    throw new Error("WGX texture write mip level is outside the allocated mip range.")
  }

  const levelSize = getTextureMipLevelSize(textureWidth, textureHeight, mipLevel)
  const x = options.x ?? 0
  const y = options.y ?? 0
  const width = options.width ?? levelSize.width
  const height = options.height ?? levelSize.height

  if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 || width <= 0 || height <= 0) {
    throw new Error("WGX texture write region must use non-negative integer offsets and positive integer dimensions.")
  }

  if (x + width > levelSize.width || y + height > levelSize.height) {
    throw new Error("WGX texture write region exceeds the allocated mip level size.")
  }

  validateTextureData(data, width, height, format)
  return { x, y, width, height, mipLevel }
}

/** Validate a shader binding number or bind-group index. */
export function validateBindingIndex(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`WGX ${label} must be a non-negative integer.`)
  }
}

/** Validate a WebGL2 texture or sampler unit. */
export function validateTextureUnit(unit: number): void {
  if (!Number.isInteger(unit) || unit < 0) {
    throw new Error("WGX WebGL2 texture unit must be a non-negative integer.")
  }
}

/** Validate a uniform-buffer subrange against backend alignment and allocation limits. */
export function validateUniformBufferRange(
  bufferSize: number,
  offset: number,
  size: number,
  alignment: number
): void {
  if (!Number.isInteger(offset) || offset < 0 || offset % alignment !== 0) {
    throw new Error(`WGX uniform-buffer offset must be aligned to ${alignment} bytes.`)
  }

  if (!Number.isInteger(size) || size <= 0 || size % 4 !== 0 || offset + size > bufferSize) {
    throw new Error("WGX uniform-buffer binding range must be four-byte aligned and remain inside the allocated buffer.")
  }
}

const filterModes = new Set<WGXFilterMode>(["nearest", "linear"])
const addressModes = new Set<WGXAddressMode>(["clamp-to-edge", "repeat", "mirror-repeat"])

/** Validate portable sampler state before creating a backend sampler. */
export function validateSamplerOptions(options: WGXSamplerOptions): void {
  if (options.magFilter !== undefined && !filterModes.has(options.magFilter)) {
    throw new Error("WGX sampler magnification filter is not supported.")
  }
  if (options.minFilter !== undefined && !filterModes.has(options.minFilter)) {
    throw new Error("WGX sampler minification filter is not supported.")
  }
  if (options.mipmapFilter !== undefined && !filterModes.has(options.mipmapFilter)) {
    throw new Error("WGX sampler mipmap filter is not supported.")
  }
  if (options.compare !== undefined && !compareFunctions.has(options.compare)) {
    throw new Error("WGX sampler compare function is not supported.")
  }
  if (options.addressModeU !== undefined && !addressModes.has(options.addressModeU)) {
    throw new Error("WGX sampler horizontal address mode is not supported.")
  }
  if (options.addressModeV !== undefined && !addressModes.has(options.addressModeV)) {
    throw new Error("WGX sampler vertical address mode is not supported.")
  }
}

const primitiveTopologies = new Set<WGXPrimitiveTopology>([
  "point-list",
  "line-list",
  "line-strip",
  "triangle-list",
  "triangle-strip"
])

/** Validate portable primitive state before creating a backend pipeline. */
export function validatePrimitiveState(primitive: WGXRenderPipelineOptions["primitive"]): void {
  if (!primitive) return
  if (primitive.topology !== undefined && !primitiveTopologies.has(primitive.topology)) {
    throw new Error("WGX primitive topology is not supported.")
  }
  if (primitive.stripIndexFormat !== undefined && primitive.stripIndexFormat !== "uint16" && primitive.stripIndexFormat !== "uint32") {
    throw new Error("WGX strip index format is not supported.")
  }
  if (
    primitive.stripIndexFormat !== undefined &&
    primitive.topology !== "line-strip" &&
    primitive.topology !== "triangle-strip"
  ) {
    throw new Error("WGX strip index format can only be used with line-strip or triangle-strip topology.")
  }
  if (primitive.frontFace !== undefined && primitive.frontFace !== "ccw" && primitive.frontFace !== "cw") {
    throw new Error("WGX primitive front face is not supported.")
  }
  if (
    primitive.cullMode !== undefined &&
    primitive.cullMode !== "none" &&
    primitive.cullMode !== "front" &&
    primitive.cullMode !== "back"
  ) {
    throw new Error("WGX primitive cull mode is not supported.")
  }
}

/** Validate indexed strip drawing against the pipeline-fixed index format. */
export function validateStripIndexFormat(
  topology: WGXPrimitiveTopology,
  stripIndexFormat: WGXIndexFormat | undefined,
  boundIndexFormat: WGXIndexFormat
): void {
  if (topology !== "line-strip" && topology !== "triangle-strip") return
  if (!stripIndexFormat) {
    throw new Error("WGX indexed strip pipelines must declare `primitive.stripIndexFormat`.")
  }
  if (stripIndexFormat !== boundIndexFormat) {
    throw new Error("WGX indexed strip buffer format must match the render pipeline strip index format.")
  }
}

const blendFactors = new Set<WGXBlendFactor>([
  "zero",
  "one",
  "src",
  "one-minus-src",
  "src-alpha",
  "one-minus-src-alpha",
  "dst",
  "one-minus-dst",
  "dst-alpha",
  "one-minus-dst-alpha",
  "src-alpha-saturated"
])

const blendOperations = new Set<WGXBlendOperation>(["add", "subtract", "reverse-subtract", "min", "max"])
const colorWrites = new Set<WGXColorWrite>(["red", "green", "blue", "alpha"])

/** Validate optional color-target state before creating a backend pipeline. */
export function validateColorTargetState(fragment: WGXRenderPipelineOptions["fragment"]): void {
  if (!fragment) return

  if (fragment.targetFormat !== undefined && fragment.targetFormat !== "canvas" && !textureFormats.has(fragment.targetFormat)) {
    throw new Error("WGX color target format is not supported.")
  }

  if (fragment.targetFormat !== undefined && fragment.targetFormats !== undefined) {
    throw new Error("WGX color target options cannot combine `targetFormat` and `targetFormats`.")
  }

  if (fragment.targetFormats !== undefined) {
    if (fragment.targetFormats.length === 0) {
      throw new Error("WGX color target formats must contain at least one entry.")
    }
    for (const targetFormat of fragment.targetFormats) {
      if (targetFormat === "canvas") {
        if (fragment.targetFormats.length !== 1) {
          throw new Error("WGX `canvas` color target format is only valid as the single attachment.")
        }
        continue
      }
      if (!textureFormats.has(targetFormat)) {
        throw new Error("WGX color target format is not supported.")
      }
    }
  }

  if (fragment.blend) {
    for (const component of [fragment.blend.color, fragment.blend.alpha]) {
      if (
        !component ||
        !blendFactors.has(component.srcFactor) ||
        !blendFactors.has(component.dstFactor) ||
        !blendOperations.has(component.operation)
      ) {
        throw new Error("WGX blend state contains an unsupported factor or operation.")
      }
    }
  }

  if (fragment.writeMask) {
    const channels = new Set<WGXColorWrite>()
    for (const channel of fragment.writeMask) {
      if (!colorWrites.has(channel)) throw new Error("WGX color write mask contains an unsupported channel.")
      if (channels.has(channel)) throw new Error(`WGX color write channel \`${channel}\` is declared more than once.`)
      channels.add(channel)
    }
  }
}

const compareFunctions = new Set<WGXCompareFunction>([
  "never",
  "less",
  "equal",
  "less-equal",
  "greater",
  "not-equal",
  "greater-equal",
  "always"
])

/** Validate optional depth state before creating a backend pipeline. */
export function validateDepthState(depth: WGXDepthState | undefined): void {
  if (!depth) return
  if (depth.depthWriteEnabled !== undefined && typeof depth.depthWriteEnabled !== "boolean") {
    throw new Error("WGX depth write state must be a boolean.")
  }
  if (depth.depthCompare !== undefined && !compareFunctions.has(depth.depthCompare)) {
    throw new Error("WGX depth comparison function is not supported.")
  }
  if (depth.format !== undefined && !depthTextureFormats.has(depth.format)) {
    throw new Error("WGX depth attachment format is not supported.")
  }
}

const stencilOperations = new Set<WGXStencilOperation>([
  "keep",
  "zero",
  "replace",
  "invert",
  "increment-clamp",
  "decrement-clamp",
  "increment-wrap",
  "decrement-wrap"
])

/** Validate one unsigned 32-bit stencil value or mask. */
export function validateStencilValue(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw new Error(`WGX ${label} must be an unsigned 32-bit integer.`)
  }
}

/** Validate optional stencil state before creating a backend pipeline. */
export function validateStencilState(stencil: WGXStencilState | undefined): void {
  if (!stencil) return

  if (stencil.readMask !== undefined) validateStencilValue(stencil.readMask, "stencil read mask")
  if (stencil.writeMask !== undefined) validateStencilValue(stencil.writeMask, "stencil write mask")

  for (const face of [stencil.front, stencil.back]) {
    if (!face) continue
    if (face.compare !== undefined && !compareFunctions.has(face.compare)) {
      throw new Error("WGX stencil comparison function is not supported.")
    }
    for (const operation of [face.failOp, face.depthFailOp, face.passOp]) {
      if (operation !== undefined && !stencilOperations.has(operation)) {
        throw new Error("WGX stencil operation is not supported.")
      }
    }
  }
}

/** Validate draw counts shared by indexed and non-indexed render commands. */
export function validateDrawCounts(count: number, instanceCount: number, first: number, indexed: boolean): void {
  const countLabel = indexed ? "index" : "vertex"
  const firstLabel = indexed ? "first index" : "first vertex"

  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`WGX ${countLabel} count must be a non-negative integer.`)
  }
  if (!Number.isInteger(instanceCount) || instanceCount <= 0) {
    throw new Error("WGX instance count must be a positive integer.")
  }
  if (!Number.isInteger(first) || first < 0) {
    throw new Error(`WGX ${firstLabel} must be a non-negative integer.`)
  }
}

/** Validate required vertex bindings and ranges before backend submission. */
export function validateVertexBufferBindings(
  layouts: readonly WGXVertexBufferLayout[],
  bindings: ReadonlyMap<number, { buffer: { readonly size: number }; offset: number }>,
  drawCount: number,
  instanceCount: number,
  firstVertex: number,
  indexed: boolean
): void {
  layouts.forEach((layout, slot) => {
    const binding = bindings.get(slot)
    if (!binding) {
      throw new Error(`WGX vertex buffer slot ${slot} is required by the active pipeline.`)
    }

    if (drawCount > 0 && layout.stepMode === "instance") {
      const attributeEnd = layout.attributes.reduce(
        (maximum, attribute) => Math.max(maximum, attribute.offset + getVertexFormatByteSize(attribute.format)),
        0
      )
      const required = binding.offset + (instanceCount - 1) * layout.arrayStride + attributeEnd
      if (required > binding.buffer.size) {
        throw new Error(`WGX vertex buffer slot ${slot} is too small for the requested instance range.`)
      }
      return
    }

    if (indexed || drawCount === 0) return

    const attributeEnd = layout.attributes.reduce(
      (maximum, attribute) => Math.max(maximum, attribute.offset + getVertexFormatByteSize(attribute.format)),
      0
    )
    const required = binding.offset + (firstVertex + drawCount - 1) * layout.arrayStride + attributeEnd
    if (required > binding.buffer.size) {
      throw new Error(`WGX vertex buffer slot ${slot} is too small for the requested vertex range.`)
    }
  })
}

/** Validate an indexed draw range against the bound index buffer. */
export function validateIndexedDrawRange(
  bufferSize: number,
  offset: number,
  format: WGXIndexFormat,
  firstIndex: number,
  indexCount: number
): void {
  const byteSize = format === "uint32" ? 4 : 2
  if (offset + (firstIndex + indexCount) * byteSize > bufferSize) {
    throw new Error("WGX indexed draw exceeds the bound index buffer.")
  }
}

/** Validate a list of color render-target textures shared by both backends. */
export function validateRenderTargets(
  targets: readonly WGXTexture[],
  maxColorAttachments: number
): void {
  if (targets.length === 0) {
    throw new Error("WGX render targets must contain at least one texture.")
  }
  if (targets.length > maxColorAttachments) {
    throw new Error("WGX render target count exceeds the backend limit.")
  }

  const first = targets[0] as WGXTexture
  const seen = new Set<WGXTexture>()
  for (const target of targets) {
    if (seen.has(target)) {
      throw new Error("WGX render target textures must be unique.")
    }
    seen.add(target)
    if (!target.usage.includes("render-attachment")) {
      throw new Error("WGX render target texture was not created with `render-attachment` usage.")
    }
    if (target.width !== first.width || target.height !== first.height) {
      throw new Error("WGX render target textures must share the same dimensions.")
    }
  }
}

/** Validate a user-supplied depth render-target texture. */
export function validateDepthTarget(target: WGXTexture, width: number, height: number): void {
  if (!isDepthTextureFormat(target.format)) {
    throw new Error("WGX depth render target must use a depth texture format.")
  }
  if (!target.usage.includes("render-attachment")) {
    throw new Error("WGX depth render target texture was not created with `render-attachment` usage.")
  }
  if (target.width !== width || target.height !== height) {
    throw new Error("WGX depth render target must match the color target dimensions.")
  }
}

/** Validate render-pass options against the active render target. */
export function validateRenderOptions(width: number, height: number, options: WGXRenderOptions): void {
  if (options.target && options.targets) {
    throw new Error("WGX render options cannot combine `target` and `targets`.")
  }
  if (options.clearColor && !options.clearColor.every(Number.isFinite)) {
    throw new Error("WGX clear color values must be finite numbers.")
  }
  if (options.clearDepth !== undefined && (!Number.isFinite(options.clearDepth) || options.clearDepth < 0 || options.clearDepth > 1)) {
    throw new Error("WGX clear depth must be a finite number between zero and one.")
  }
  if (options.clearStencil !== undefined) validateStencilValue(options.clearStencil, "clear stencil")

  if (options.viewport) {
    const [x, y, viewportWidth, viewportHeight] = options.viewport
    if (![x, y, viewportWidth, viewportHeight].every(Number.isFinite)) {
      throw new Error("WGX viewport values must be finite numbers.")
    }
    if (x < 0 || y < 0 || viewportWidth <= 0 || viewportHeight <= 0) {
      throw new Error("WGX viewport offsets must be non-negative and dimensions must be positive.")
    }
    if (x + viewportWidth > width || y + viewportHeight > height) {
      throw new Error("WGX viewport exceeds the active render target.")
    }
  }

  if (options.scissor) {
    const [x, y, scissorWidth, scissorHeight] = options.scissor
    if (![x, y, scissorWidth, scissorHeight].every(Number.isInteger)) {
      throw new Error("WGX scissor values must be integers.")
    }
    if (x < 0 || y < 0 || scissorWidth <= 0 || scissorHeight <= 0) {
      throw new Error("WGX scissor offsets must be non-negative and dimensions must be positive.")
    }
    if (x + scissorWidth > width || y + scissorHeight > height) {
      throw new Error("WGX scissor rectangle exceeds the active render target.")
    }
  }
}

/** Validate compute dispatch dimensions shared by compute-capable backends. */
export function validateComputeWorkgroups(x: number, y: number, z: number): void {
  if (!Number.isInteger(x) || x <= 0) {
    throw new Error("WGX dispatch X dimension must be a positive integer.")
  }
  if (!Number.isInteger(y) || y <= 0) {
    throw new Error("WGX dispatch Y dimension must be a positive integer.")
  }
  if (!Number.isInteger(z) || z <= 0) {
    throw new Error("WGX dispatch Z dimension must be a positive integer.")
  }
}

/** Return whether a render callback returned an asynchronous result. */
export function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  if ((typeof value !== "object" || value === null) && typeof value !== "function") return false
  return typeof (value as { then?: unknown }).then === "function"
}
