import {
  isPromiseLike,
  validateBindingIndex,
  validateBufferOptions,
  validateBufferWrite,
  validateColorTargetState,
  validateComputeWorkgroups,
  validateDepthState,
  validateDrawCounts,
  validateIndexedDrawRange,
  validateIndexBufferOffset,
  validatePrimitiveState,
  validateRenderOptions,
  validateSamplerOptions,
  validateRenderTargets,
  validateStencilState,
  validateStencilValue,
  validateStripIndexFormat,
  validateTextureData,
  validateTextureDescriptor,
  validateTextureMipLevelCount,
  validateTextureSize,
  validateTextureWrite,
  validateUniformBufferRange,
  getTextureFormatBytesPerPixel,
  getTextureMipLevelSize,
  isDepthTextureFormat,
  validateDepthTarget,
  validateVertexBufferBindings,
  validateVertexBufferLayouts,
  validateVertexBufferOffset
} from "./internal"
import type {
  CreateWGXOptions,
  WGXBindGroup,
  WGXBindGroupOptions,
  WGXBuffer,
  WGXBufferOptions,
  WGXCapabilities,
  WGXColorWrite,
  WGXComputePass,
  WGXComputePipeline,
  WGXComputePipelineOptions,
  WGXDevice,
  WGXDeviceLostInfo,
  WGXErrorFilter,
  WGXIndexFormat,
  WGXRenderOptions,
  WGXRenderPass,
  WGXRenderPipeline,
  WGXRenderPipelineOptions,
  WGXSampler,
  WGXSamplerOptions,
  WGXShader,
  WGXShaderOptions,
  WGXStencilFaceState,
  WGXTexture,
  WGXTextureOptions
} from "./type"

interface WebGPUBufferLike {
  mapAsync(mode: string): Promise<void>
  getMappedRange(): ArrayBuffer
  unmap(): void
  destroy(): void
}

interface WebGPUShaderModuleLike {}

interface WebGPUTextureLike {
  createView(descriptor?: unknown): unknown
  destroy(): void
}

interface WebGPUSamplerLike {}
interface WebGPUBindGroupLike {}
interface WebGPUBindGroupLayoutLike {}

interface WebGPURenderPipelineLike {
  getBindGroupLayout(index: number): WebGPUBindGroupLayoutLike
}

interface WebGPUComputePipelineLike {
  getBindGroupLayout(index: number): WebGPUBindGroupLayoutLike
}

interface WebGPURenderPassLike {
  setPipeline(pipeline: WebGPURenderPipelineLike): void
  setVertexBuffer(slot: number, buffer: WebGPUBufferLike, offset?: number): void
  setIndexBuffer(buffer: WebGPUBufferLike, format: WGXIndexFormat, offset?: number): void
  setBindGroup(index: number, bindGroup: WebGPUBindGroupLike): void
  setStencilReference(reference: number): void
  setViewport(x: number, y: number, width: number, height: number, minDepth: number, maxDepth: number): void
  setScissorRect(x: number, y: number, width: number, height: number): void
  draw(vertexCount: number, instanceCount?: number, firstVertex?: number): void
  drawIndexed(indexCount: number, instanceCount?: number, firstIndex?: number): void
  pushDebugGroup(label?: string): void
  popDebugGroup(): void
  insertDebugMarker(label?: string): void
  end(): void
}

interface WebGPUComputePassLike {
  setPipeline(pipeline: WebGPUComputePipelineLike): void
  setBindGroup(index: number, bindGroup: WebGPUBindGroupLike): void
  dispatchWorkgroups(x: number, y?: number, z?: number): void
  pushDebugGroup(label?: string): void
  popDebugGroup(): void
  insertDebugMarker(label?: string): void
  end(): void
}

interface WebGPUCommandEncoderLike {
  beginRenderPass(descriptor: unknown): WebGPURenderPassLike
  beginComputePass(descriptor?: unknown): WebGPUComputePassLike
  copyBufferToBuffer(source: WebGPUBufferLike, sourceOffset: number, destination: WebGPUBufferLike, destinationOffset: number, size: number): void
  copyTextureToBuffer(source: unknown, destination: unknown, copySize: unknown): void
  finish(): unknown
}

interface WebGPUQueueLike {
  writeBuffer(buffer: WebGPUBufferLike, offset: number, data: BufferSource): void
  writeTexture(destination: unknown, data: ArrayBufferView, dataLayout: unknown, size: unknown): void
  submit(commandBuffers: readonly unknown[]): void
}

interface WebGPUDeviceLike {
  readonly features: { has(feature: string): boolean }
  readonly lost?: Promise<{ readonly reason?: string; readonly message?: string }>
  readonly limits: {
    readonly maxTextureDimension2D?: number
    readonly maxColorAttachments?: number
    readonly minUniformBufferOffsetAlignment?: number
    readonly minStorageBufferOffsetAlignment?: number
    readonly maxUniformBufferBindingSize?: number
    readonly maxStorageBufferBindingSize?: number
  }
  readonly queue: WebGPUQueueLike
  createBuffer(descriptor: unknown): WebGPUBufferLike
  createShaderModule(descriptor: unknown): WebGPUShaderModuleLike
  createRenderPipeline(descriptor: unknown): WebGPURenderPipelineLike
  createComputePipeline(descriptor: unknown): WebGPUComputePipelineLike
  createTexture(descriptor: unknown): WebGPUTextureLike
  createSampler(descriptor: unknown): WebGPUSamplerLike
  createBindGroup(descriptor: unknown): WebGPUBindGroupLike
  createCommandEncoder(): WebGPUCommandEncoderLike
  pushErrorScope(mode: string): void
  popErrorScope(): Promise<{ message: string } | null>
}

interface WebGPUAdapterLike {
  requestDevice(): Promise<WebGPUDeviceLike>
}

interface WebGPUCanvasContextLike {
  configure(descriptor: unknown): void
  unconfigure?(): void
  getCurrentTexture(): { createView(): unknown }
}

interface WebGPULike {
  requestAdapter(options?: { powerPreference?: WebGLPowerPreference }): Promise<WebGPUAdapterLike | null>
  getPreferredCanvasFormat(): string
}

interface WebGPUBufferResource extends WGXBuffer {
  readonly owner: symbol
  readonly native: WebGPUBufferLike
}

interface WebGPUShaderResource extends WGXShader {
  readonly owner: symbol
  readonly native: WebGPUShaderModuleLike
}

interface WebGPUPipelineResource extends WGXRenderPipeline {
  readonly owner: symbol
  readonly native: WebGPURenderPipelineLike
  readonly options: WGXRenderPipelineOptions
}

interface WebGPUComputePipelineResource extends WGXComputePipeline {
  readonly owner: symbol
  readonly native: WebGPUComputePipelineLike
  readonly options: WGXComputePipelineOptions
}

interface WebGPUTextureResource extends WGXTexture {
  readonly owner: symbol
  readonly native: WebGPUTextureLike
}

interface WebGPUSamplerResource extends WGXSampler {
  readonly owner: symbol
  readonly native: WebGPUSamplerLike
}

interface WebGPUBindGroupResource extends WGXBindGroup {
  readonly owner: symbol
  readonly pipeline: WebGPUPipelineResource | WebGPUComputePipelineResource
  readonly native: WebGPUBindGroupLike
  readonly resources: readonly (WebGPUBufferResource | WebGPUTextureResource | WebGPUSamplerResource)[]
}

const textureUsageFlags = {
  copySrc          : 0x01,
  copyDst          : 0x02,
  textureBinding   : 0x04,
  storageBinding   : 0x08,
  renderAttachment : 0x10
} as const

const bufferUsageFlags = {
  mapRead : 0x0001,
  copySrc : 0x0004,
  copyDst : 0x0008,
  index   : 0x0010,
  vertex  : 0x0020,
  uniform : 0x0040,
  storage : 0x0080
} as const

const colorWriteFlags = {
  red   : 0x1,
  green : 0x2,
  blue  : 0x4,
  alpha : 0x8
} as const

/** Resolve portable buffer usages to WebGPU buffer usage flags. */
function resolveBufferUsage(usage: WGXBufferOptions["usage"]): number {
  let flags = 0
  if (usage.includes("copy-src")) flags |= bufferUsageFlags.copySrc
  if (usage.includes("copy-dst")) flags |= bufferUsageFlags.copyDst
  if (usage.includes("index")) flags |= bufferUsageFlags.index
  if (usage.includes("vertex")) flags |= bufferUsageFlags.vertex
  if (usage.includes("uniform")) flags |= bufferUsageFlags.uniform
  if (usage.includes("storage")) flags |= bufferUsageFlags.storage

  // Initial uploads and later writes both require COPY_DST.
  return flags | bufferUsageFlags.copyDst
}

/** Resolve a portable color write mask to WebGPU color-write flags. */
function resolveColorWriteMask(writeMask: readonly WGXColorWrite[] | undefined): number {
  if (!writeMask) return 0xf
  let flags = 0
  if (writeMask.includes("red")) flags |= colorWriteFlags.red
  if (writeMask.includes("green")) flags |= colorWriteFlags.green
  if (writeMask.includes("blue")) flags |= colorWriteFlags.blue
  if (writeMask.includes("alpha")) flags |= colorWriteFlags.alpha
  return flags
}

/** Normalize one portable stencil face to WebGPU defaults. */
function resolveStencilFace(face: WGXStencilFaceState | undefined) {
  return {
    compare     : face?.compare ?? "always",
    failOp      : face?.failOp ?? "keep",
    depthFailOp : face?.depthFailOp ?? "keep",
    passOp      : face?.passOp ?? "keep"
  }
}

/** Resolve portable texture usages to WebGPU texture usage flags. */
function resolveTextureUsage(usage: WGXTextureOptions["usage"]): number {
  let flags = textureUsageFlags.copyDst
  if (usage?.includes("copy-src")) flags |= textureUsageFlags.copySrc
  if (usage?.includes("texture-binding")) flags |= textureUsageFlags.textureBinding
  if (usage?.includes("storage-binding")) flags |= textureUsageFlags.storageBinding
  if (usage?.includes("render-attachment")) flags |= textureUsageFlags.renderAttachment
  return flags
}

/** Round buffer allocations to WebGPU's four-byte size alignment. */
function alignBufferSize(size: number): number {
  return Math.ceil(size / 4) * 4
}

/** Downsample one texture level into the next mip level using a box filter. */
function downsampleTextureLevel(
  source: Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  bytesPerPixel: number,
  destWidth: number,
  destHeight: number
): Uint8Array {
  const dest = new Uint8Array(destWidth * destHeight * bytesPerPixel)
  for (let y = 0; y < destHeight; y++) {
    const sy0 = Math.floor((y * sourceHeight) / destHeight)
    const sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) * sourceHeight) / destHeight))
    for (let x = 0; x < destWidth; x++) {
      const sx0 = Math.floor((x * sourceWidth) / destWidth)
      const sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) * sourceWidth) / destWidth))
      for (let c = 0; c < bytesPerPixel; c++) {
        let sum = 0
        let count = 0
        for (let sy = sy0; sy < sy1; sy++) {
          for (let sx = sx0; sx < sx1; sx++) {
            sum += source[(sy * sourceWidth + sx) * bytesPerPixel + c] ?? 0
            count++
          }
        }
        dest[(y * destWidth + x) * bytesPerPixel + c] = Math.round(sum / count)
      }
    }
  }
  return dest
}

/**
 * Create the WebGPU implementation used by the backend-neutral WGX device
 *
 * Returns `null` when WebGPU is unavailable so `auto` selection can fall back
 * cleanly to WebGL2.
 */
export async function createWebGPUBackend(options: CreateWGXOptions): Promise<WGXDevice | null> {
  const navigatorGpu = typeof navigator !== "undefined"
    ? (navigator as unknown as { gpu?: WebGPULike }).gpu
    : undefined
  if (!navigatorGpu) return null

  const adapter = await navigatorGpu.requestAdapter({ powerPreference: options.powerPreference })
  if (!adapter) return null

  const nativeDevice = await adapter.requestDevice()
  const context = options.canvas.getContext("webgpu") as unknown as WebGPUCanvasContextLike | null
  if (!context) return null

  const format = navigatorGpu.getPreferredCanvasFormat()
  context.configure({
    device    : nativeDevice,
    format,
    alphaMode : options.webgpu?.alphaMode ?? "premultiplied"
  })

  const owner = Symbol("wgx-webgpu-device")
  const buffers = new Set<WebGPUBufferResource>()
  const shaders = new Set<WebGPUShaderResource>()
  const pipelines = new Set<WebGPUPipelineResource>()
  const computePipelines = new Set<WebGPUComputePipelineResource>()
  const textures = new Set<WebGPUTextureResource>()
  const samplers = new Set<WebGPUSamplerResource>()
  const bindGroups = new Set<WebGPUBindGroupResource>()
  let depthTexture: WebGPUTextureLike | null = null
  let depthTextureWidth = 0
  let depthTextureHeight = 0
  let deviceState: "ready" | "lost" | "destroyed" = "ready"
  let encodingActive = false
  let submitActive = false
  let pendingSubmits: unknown[] = []
  let resolveLost!: (info: WGXDeviceLostInfo) => void
  const lost = new Promise<WGXDeviceLostInfo>(resolve => {
    resolveLost = resolve
  })

  void nativeDevice.lost?.then(info => {
    if (deviceState !== "ready") return
    deviceState = "lost"
    resolveLost({
      backend: "webgpu",
      reason: info.reason || "unknown",
      message: info.message || "The WebGPU device was lost and the WGX device must be recreated."
    })
  })

  const assertDeviceReady = () => {
    if (deviceState === "destroyed") throw new Error("WGX device has already been destroyed.")
    if (deviceState === "lost") throw new Error("WGX device has been lost and must be recreated.")
  }

  const ensureDepthAttachment = (width: number, height: number) => {
    width = Math.max(1, width)
    height = Math.max(1, height)
    if (!depthTexture || depthTextureWidth !== width || depthTextureHeight !== height) {
      depthTexture?.destroy()
      depthTexture = nativeDevice.createTexture({
        size: { width, height, depthOrArrayLayers: 1 },
        format: "depth24plus-stencil8",
        usage: textureUsageFlags.renderAttachment
      })
      depthTextureWidth = width
      depthTextureHeight = height
    }
    return depthTexture.createView()
  }

  const capabilities: WGXCapabilities = {
    depth                        : true,
    stencil                      : true,
    compute                      : true,
    timestampQuery               : nativeDevice.features.has("timestamp-query"),
    maxTextureSize               : Number(nativeDevice.limits.maxTextureDimension2D) || 0,
    maxColorAttachments          : Number(nativeDevice.limits.maxColorAttachments) || 0,
    uniformBufferOffsetAlignment : Number(nativeDevice.limits.minUniformBufferOffsetAlignment) || 1,
    storageBufferOffsetAlignment : Number(nativeDevice.limits.minStorageBufferOffsetAlignment) || 1,
    maxUniformBufferBindingSize  : Number(nativeDevice.limits.maxUniformBufferBindingSize) || 65536,
    maxStorageBufferBindingSize  : Number(nativeDevice.limits.maxStorageBufferBindingSize) || 134217728
  }

  const assertBuffer = (buffer: WGXBuffer): WebGPUBufferResource => {
    const resource = buffer as WebGPUBufferResource
    if (resource.owner !== owner || resource.backend !== "webgpu") {
      throw new Error("WGX buffer belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX buffer has already been destroyed.")
    return resource
  }

  const assertShader = (shader: WGXShader): WebGPUShaderResource => {
    const resource = shader as WebGPUShaderResource
    if (resource.owner !== owner || resource.backend !== "webgpu") {
      throw new Error("WGX shader belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX shader has already been destroyed.")
    return resource
  }

  const assertPipeline = (pipeline: WGXRenderPipeline): WebGPUPipelineResource => {
    const resource = pipeline as WebGPUPipelineResource
    if (resource.owner !== owner || resource.backend !== "webgpu") {
      throw new Error("WGX render pipeline belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX render pipeline has already been destroyed.")
    return resource
  }

  const assertComputePipeline = (pipeline: WGXComputePipeline): WebGPUComputePipelineResource => {
    const resource = pipeline as WebGPUComputePipelineResource
    if (resource.owner !== owner || resource.backend !== "webgpu") {
      throw new Error("WGX compute pipeline belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX compute pipeline has already been destroyed.")
    return resource
  }

  const assertBindablePipeline = (
    pipeline: WGXRenderPipeline | WGXComputePipeline
  ): WebGPUPipelineResource | WebGPUComputePipelineResource => {
    const resource = pipeline as WebGPUPipelineResource | WebGPUComputePipelineResource
    if (resource.owner !== owner || resource.backend !== "webgpu") {
      throw new Error("WGX pipeline belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX pipeline has already been destroyed.")
    return resource
  }

  const assertTexture = (texture: WGXTexture): WebGPUTextureResource => {
    const resource = texture as WebGPUTextureResource
    if (resource.owner !== owner || resource.backend !== "webgpu") {
      throw new Error("WGX texture belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX texture has already been destroyed.")
    return resource
  }

  const assertSampler = (sampler: WGXSampler): WebGPUSamplerResource => {
    const resource = sampler as WebGPUSamplerResource
    if (resource.owner !== owner || resource.backend !== "webgpu") {
      throw new Error("WGX sampler belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX sampler has already been destroyed.")
    return resource
  }

  const assertBindGroup = (bindGroup: WGXBindGroup): WebGPUBindGroupResource => {
    const resource = bindGroup as WebGPUBindGroupResource
    if (resource.owner !== owner || resource.backend !== "webgpu") {
      throw new Error("WGX bind group belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX bind group has already been destroyed.")
    return resource
  }

  const device: WGXDevice = {
    backend: "webgpu",
    canvas: options.canvas,
    capabilities,
    native: nativeDevice,

    get state() {
      return deviceState
    },

    lost,

    createBuffer(bufferOptions) {
      assertDeviceReady()
      const { data, size, usage } = bufferOptions
      const requestedSize = validateBufferOptions(data, size, usage)
      const allocatedSize = alignBufferSize(requestedSize)
      const native = nativeDevice.createBuffer({
        size  : allocatedSize,
        usage : resolveBufferUsage(usage),
        label : bufferOptions.label
      })
      if (data) nativeDevice.queue.writeBuffer(native, 0, data)

      let destroyed = false
      const resource: WebGPUBufferResource = {
        owner,
        backend: "webgpu",
        native,
        size: requestedSize,
        usage: [...usage],

        get destroyed() {
          return destroyed
        },

        write(source, offset = 0) {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX buffer has already been destroyed.")
          validateBufferWrite(requestedSize, source, offset)
          nativeDevice.queue.writeBuffer(native, offset, source)
        },

        async read() {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX buffer has already been destroyed.")
          if (!usage.includes("copy-src")) {
            throw new Error("WGX buffer readback requires `copy-src` usage.")
          }

          const staging = nativeDevice.createBuffer({
            size : allocatedSize,
            usage: bufferUsageFlags.mapRead | bufferUsageFlags.copyDst
          })
          try {
            const encoder = nativeDevice.createCommandEncoder()
            encoder.copyBufferToBuffer(native, 0, staging, 0, allocatedSize)
            nativeDevice.queue.submit([encoder.finish()])
            await staging.mapAsync("read-only")
            const copy = new Uint8Array(staging.getMappedRange().slice(0, requestedSize))
            staging.unmap()
            return copy
          } finally {
            staging.destroy()
          }
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          native.destroy()
          buffers.delete(resource)
        }
      }

      buffers.add(resource)
      return resource
    },

    createShader(shaderOptions: WGXShaderOptions) {
      assertDeviceReady()
      if (!shaderOptions.webgpu?.trim()) {
        throw new Error("WGX WebGPU backend requires non-empty `webgpu` WGSL source.")
      }

      const native = nativeDevice.createShaderModule({ code: shaderOptions.webgpu, label: shaderOptions.label })
      let destroyed = false
      const resource: WebGPUShaderResource = {
        owner,
        backend: "webgpu",
        native,

        get destroyed() {
          return destroyed
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          shaders.delete(resource)
        }
      }

      shaders.add(resource)
      return resource
    },

    createRenderPipeline(pipelineOptions: WGXRenderPipelineOptions) {
      assertDeviceReady()
      const shader = assertShader(pipelineOptions.shader)
      validateVertexBufferLayouts(pipelineOptions.vertex?.buffers ?? [])
      validateColorTargetState(pipelineOptions.fragment)
      validateDepthState(pipelineOptions.depth)
      validateStencilState(pipelineOptions.stencil)
      validatePrimitiveState(pipelineOptions.primitive)
      const primitive = pipelineOptions.primitive ?? {}
      const depth = pipelineOptions.depth
      const stencil = pipelineOptions.stencil
      const targetFormat = pipelineOptions.fragment?.targetFormat ?? "canvas"
      const targetFormats = pipelineOptions.fragment?.targetFormats ?? [targetFormat]
      const native = nativeDevice.createRenderPipeline({
        label: pipelineOptions.label,
        layout: "auto",
        vertex: {
          module     : shader.native,
          entryPoint : pipelineOptions.vertex?.entryPoint ?? "vertexMain",
          buffers    : pipelineOptions.vertex?.buffers ?? []
        },
        fragment: {
          module     : shader.native,
          entryPoint : pipelineOptions.fragment?.entryPoint ?? "fragmentMain",
          targets    : targetFormats.map(attachmentFormat => ({
            format    : attachmentFormat === "canvas" ? format : attachmentFormat,
            blend     : pipelineOptions.fragment?.blend,
            writeMask : resolveColorWriteMask(pipelineOptions.fragment?.writeMask)
          }))
        },
        primitive: {
          topology         : primitive.topology ?? "triangle-list",
          stripIndexFormat : primitive.stripIndexFormat,
          frontFace        : primitive.frontFace ?? "ccw",
          cullMode         : primitive.cullMode ?? "none"
        },
        depthStencil: depth || stencil
          ? {
              format            : depth?.format ?? "depth24plus-stencil8",
              depthWriteEnabled : depth ? depth.depthWriteEnabled ?? true : false,
              depthCompare      : depth ? depth.depthCompare ?? "less" : "always",
              stencilFront      : stencil ? resolveStencilFace(stencil.front) : undefined,
              stencilBack       : stencil ? resolveStencilFace(stencil.back) : undefined,
              stencilReadMask   : stencil?.readMask ?? 0xffffffff,
              stencilWriteMask  : stencil?.writeMask ?? 0xffffffff
            }
          : undefined
      })

      let destroyed = false
      const resource: WebGPUPipelineResource = {
        owner,
        backend: "webgpu",
        native,
        options: pipelineOptions,

        get destroyed() {
          return destroyed
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          for (const bindGroup of [...bindGroups]) {
            if (bindGroup.pipeline === resource) bindGroup.destroy()
          }
          pipelines.delete(resource)
        }
      }

      pipelines.add(resource)
      return resource
    },

    createComputePipeline(pipelineOptions: WGXComputePipelineOptions) {
      assertDeviceReady()
      const shader = assertShader(pipelineOptions.shader)
      const native = nativeDevice.createComputePipeline({
        label: pipelineOptions.label,
        layout     : "auto",
        compute    : {
          module     : shader.native,
          entryPoint : pipelineOptions.entryPoint ?? "computeMain"
        }
      })

      let destroyed = false
      const resource: WebGPUComputePipelineResource = {
        owner,
        backend: "webgpu",
        native,
        options: pipelineOptions,

        get destroyed() {
          return destroyed
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          for (const bindGroup of [...bindGroups]) {
            if (bindGroup.pipeline === resource) bindGroup.destroy()
          }
          computePipelines.delete(resource)
        }
      }

      computePipelines.add(resource)
      return resource
    },

    createTexture(textureOptions: WGXTextureOptions) {
      assertDeviceReady()
      const {
        width,
        height,
        format: textureFormat = "rgba8unorm",
        usage = ["texture-binding"],
        mipLevelCount = 1,
        data
      } = textureOptions

      validateTextureSize(width, height)
      if (width > capabilities.maxTextureSize || height > capabilities.maxTextureSize) {
        throw new Error("WGX texture dimensions exceed the selected backend limit.")
      }
      validateTextureDescriptor(textureFormat, usage)
      validateTextureMipLevelCount(mipLevelCount, width, height)
      if (isDepthTextureFormat(textureFormat) && data) {
        throw new Error("WGX depth textures cannot be initialized with pixel data.")
      }
      if (data) validateTextureData(data, width, height, textureFormat)

      const native = nativeDevice.createTexture({
        size         : { width, height, depthOrArrayLayers: 1 },
        mipLevelCount,
        format       : textureFormat,
        usage        : resolveTextureUsage(usage),
        label        : textureOptions.label
      })
      if (data) {
        nativeDevice.queue.writeTexture(
          { texture: native },
          data,
          { bytesPerRow: width * getTextureFormatBytesPerPixel(textureFormat) },
          { width, height, depthOrArrayLayers: 1 }
        )
      }

      let destroyed = false
      const resource: WebGPUTextureResource = {
        owner,
        backend: "webgpu",
        native,
        width,
        height,
        format: textureFormat,
        usage: [...usage],
        mipLevelCount,

        get destroyed() {
          return destroyed
        },

        write(source, writeOptions = {}) {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX texture has already been destroyed.")
          if (isDepthTextureFormat(textureFormat)) {
            throw new Error("WGX depth textures do not support CPU pixel writes.")
          }
          const region = validateTextureWrite(width, height, source, writeOptions, textureFormat, mipLevelCount)
          const levelSize = getTextureMipLevelSize(width, height, region.mipLevel)
          nativeDevice.queue.writeTexture(
            { texture: native, mipLevel: region.mipLevel, origin: { x: region.x, y: region.y, z: 0 } },
            source,
            { bytesPerRow: region.width * getTextureFormatBytesPerPixel(textureFormat) },
            { width: region.width, height: region.height, depthOrArrayLayers: 1 }
          )
        },

        async read(readOptions = {}) {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX texture has already been destroyed.")
          if (!usage.includes("copy-src")) {
            throw new Error("WGX texture readback requires `copy-src` usage.")
          }
          if (isDepthTextureFormat(textureFormat)) {
            throw new Error("WGX depth textures do not support readback.")
          }

          const mipLevel = readOptions.mipLevel ?? 0
          if (!Number.isInteger(mipLevel) || mipLevel < 0 || mipLevel >= mipLevelCount) {
            throw new Error("WGX texture read mip level is outside the allocated mip range.")
          }

          const levelSize = getTextureMipLevelSize(width, height, mipLevel)
          const bytesPerPixel = getTextureFormatBytesPerPixel(textureFormat)
          const tightRowBytes = levelSize.width * bytesPerPixel
          const bytesPerRow = Math.ceil(tightRowBytes / 256) * 256
          const stagingSize = bytesPerRow * levelSize.height
          const staging = nativeDevice.createBuffer({
            size : stagingSize,
            usage: bufferUsageFlags.mapRead | bufferUsageFlags.copyDst
          })
          try {
            const encoder = nativeDevice.createCommandEncoder()
            encoder.copyTextureToBuffer(
              { texture: native, mipLevel },
              { buffer: staging, bytesPerRow, rowsPerImage: levelSize.height },
              { width: levelSize.width, height: levelSize.height, depthOrArrayLayers: 1 }
            )
            nativeDevice.queue.submit([encoder.finish()])
            await staging.mapAsync("read-only")
            const mapped = new Uint8Array(staging.getMappedRange())
            const result = new Uint8Array(tightRowBytes * levelSize.height)
            for (let y = 0; y < levelSize.height; y++) {
              result.set(mapped.subarray(y * bytesPerRow, y * bytesPerRow + tightRowBytes), y * tightRowBytes)
            }
            staging.unmap()
            return result
          } finally {
            staging.destroy()
          }
        },

        async generateMipmaps() {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX texture has already been destroyed.")
          if (mipLevelCount <= 1) {
            throw new Error("WGX texture mipmap generation requires more than one mip level.")
          }
          if (!usage.includes("copy-src")) {
            throw new Error("WGX texture mipmap generation on WebGPU requires `copy-src` usage.")
          }

          const bytesPerPixel = getTextureFormatBytesPerPixel(textureFormat)
          let levelWidth = width
          let levelHeight = height
          let levelData = await resource.read({ mipLevel: 0 })
          for (let level = 1; level < mipLevelCount; level++) {
            const levelSize = getTextureMipLevelSize(width, height, level)
            levelData = downsampleTextureLevel(
              levelData,
              levelWidth,
              levelHeight,
              bytesPerPixel,
              levelSize.width,
              levelSize.height
            )
            resource.write(levelData, { mipLevel: level })
            levelWidth = levelSize.width
            levelHeight = levelSize.height
          }
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          native.destroy()
          textures.delete(resource)
        }
      }

      textures.add(resource)
      return resource
    },

    createSampler(samplerOptions: WGXSamplerOptions = {}) {
      assertDeviceReady()
      validateSamplerOptions(samplerOptions)
      const native = nativeDevice.createSampler({
        magFilter    : samplerOptions.magFilter ?? "linear",
        minFilter    : samplerOptions.minFilter ?? "linear",
        mipmapFilter : samplerOptions.mipmapFilter ?? "nearest",
        compare      : samplerOptions.compare,
        addressModeU : samplerOptions.addressModeU ?? "clamp-to-edge",
        addressModeV : samplerOptions.addressModeV ?? "clamp-to-edge",
        label        : samplerOptions.label
      })

      let destroyed = false
      const resource: WebGPUSamplerResource = {
        owner,
        backend: "webgpu",
        native,

        get destroyed() {
          return destroyed
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          samplers.delete(resource)
        }
      }

      samplers.add(resource)
      return resource
    },

    createBindGroup(bindGroupOptions: WGXBindGroupOptions) {
      assertDeviceReady()
      const pipeline = assertBindablePipeline(bindGroupOptions.pipeline)
      validateBindingIndex(bindGroupOptions.index, "bind-group index")

      const usedBindings = new Set<number>()
      const entries: Array<{ binding: number; resource: unknown }> = []
      const resources: Array<WebGPUBufferResource | WebGPUTextureResource | WebGPUSamplerResource> = []

      for (const entry of bindGroupOptions.entries) {
        validateBindingIndex(entry.binding, "binding number")
        if (usedBindings.has(entry.binding)) {
          throw new Error(`WGX binding ${entry.binding} is declared more than once in the bind group.`)
        }
        usedBindings.add(entry.binding)

        if ("buffer" in entry) {
          const buffer = assertBuffer(entry.buffer)
          const isUniform = buffer.usage.includes("uniform")
          const isStorage = buffer.usage.includes("storage")
          if (!isUniform && !isStorage) {
            throw new Error("WGX bind-group buffer was not created with `uniform` or `storage` usage.")
          }

          const offset = entry.offset ?? 0
          const size = entry.size ?? buffer.size - offset
          validateUniformBufferRange(
            buffer.size,
            offset,
            size,
            isUniform
              ? capabilities.uniformBufferOffsetAlignment
              : capabilities.storageBufferOffsetAlignment
          )
          const maxBindingSize = isUniform
            ? capabilities.maxUniformBufferBindingSize
            : capabilities.maxStorageBufferBindingSize
          if (size > maxBindingSize) {
            throw new Error("WGX bind-group buffer binding exceeds the backend binding-size limit.")
          }

          entries.push({ binding: entry.binding, resource: { buffer: buffer.native, offset, size } })
          resources.push(buffer)
          continue
        }

        if ("texture" in entry) {
          const texture = assertTexture(entry.texture)
          if (!texture.usage.includes("texture-binding") && !texture.usage.includes("storage-binding")) {
            throw new Error("WGX bind-group texture was not created with `texture-binding` or `storage-binding` usage.")
          }
          entries.push({
            binding : entry.binding,
            resource: texture.usage.includes("storage-binding")
              ? texture.native.createView({ baseMipLevel: 0, mipLevelCount: 1, format: texture.format })
              : texture.native.createView()
          })
          resources.push(texture)
          continue
        }

        const sampler = assertSampler(entry.sampler)
        entries.push({ binding: entry.binding, resource: sampler.native })
        resources.push(sampler)
      }

      const native = nativeDevice.createBindGroup({
        label: bindGroupOptions.label,
        layout: pipeline.native.getBindGroupLayout(bindGroupOptions.index),
        entries
      })
      let destroyed = false
      const resource: WebGPUBindGroupResource = {
        owner,
        backend: "webgpu",
        pipeline,
        index: bindGroupOptions.index,
        native,
        resources,

        get destroyed() {
          return destroyed
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          bindGroups.delete(resource)
        }
      }

      bindGroups.add(resource)
      return resource
    },

    compute(renderCallback: (pass: WGXComputePass) => void) {
      assertDeviceReady()
      if (!renderCallback) throw new Error("WGX compute callback is required.")
      if (encodingActive) throw new Error("WGX compute passes cannot be nested inside another pass.")

      const commandEncoder = nativeDevice.createCommandEncoder()
      const nativePass = commandEncoder.beginComputePass({})

      let pipeline: WebGPUComputePipelineResource | null = null
      let passActive = true

      const assertPassActive = () => {
        if (!passActive) throw new Error("WGX compute pass is no longer active.")
        assertDeviceReady()
      }

      const pass: WGXComputePass = {
        setPipeline(value) {
          assertPassActive()
          pipeline = assertComputePipeline(value)
          nativePass.setPipeline(pipeline.native)
        },

        setBindGroup(index, value) {
          assertPassActive()
          validateBindingIndex(index, "bind-group index")
          if (!pipeline) throw new Error("WGX compute pipeline must be set before binding shader resources.")
          const bindGroup = assertBindGroup(value)
          if (bindGroup.index !== index) {
            throw new Error("WGX bind group was created for a different bind-group index.")
          }
          if (bindGroup.pipeline !== pipeline) {
            throw new Error("WGX bind group belongs to a different compute pipeline.")
          }
          for (const resource of bindGroup.resources) {
            if (resource.destroyed) throw new Error("WGX bind group references a destroyed resource.")
          }
          nativePass.setBindGroup(index, bindGroup.native)
        },

        dispatchWorkgroups(x, y = 1, z = 1) {
          assertPassActive()
          if (!pipeline) throw new Error("WGX compute pipeline must be set before dispatching workgroups.")
          validateComputeWorkgroups(x, y, z)
          nativePass.dispatchWorkgroups(x, y, z)
        },

        pushDebugGroup(label) {
          assertPassActive()
          nativePass.pushDebugGroup(label)
        },

        popDebugGroup() {
          assertPassActive()
          nativePass.popDebugGroup()
        },

        insertDebugMarker(label) {
          assertPassActive()
          nativePass.insertDebugMarker(label)
        }
      }

      encodingActive = true
      try {
        const result = renderCallback(pass)
        if (isPromiseLike(result)) {
          throw new Error("WGX compute callback must be synchronous.")
        }
      } finally {
        passActive = false
        encodingActive = false
        nativePass.end()
      }

      const commandBuffer = commandEncoder.finish()
      if (submitActive) {
        pendingSubmits.push(commandBuffer)
      } else {
        nativeDevice.queue.submit([commandBuffer])
      }
    },

    render(
      input: WGXRenderOptions | ((pass: WGXRenderPass) => void),
      callback?: (pass: WGXRenderPass) => void
    ) {
      assertDeviceReady()
      const renderOptions = typeof input === "function" ? {} : input
      const renderCallback = typeof input === "function" ? input : callback
      if (!renderCallback) throw new Error("WGX render callback is required.")
      if (encodingActive) throw new Error("WGX render passes cannot be nested on the same device.")

      const renderTargets = renderOptions.targets
        ? renderOptions.targets.map(target => assertTexture(target))
        : renderOptions.target
          ? [assertTexture(renderOptions.target)]
          : null
      if (renderTargets) {
        validateRenderTargets(renderTargets, capabilities.maxColorAttachments)
      }
      const renderWidth = renderTargets?.[0]?.width ?? options.canvas.width
      const renderHeight = renderTargets?.[0]?.height ?? options.canvas.height
      const depthTarget = renderOptions.depthTarget ? assertTexture(renderOptions.depthTarget) : null
      if (depthTarget) validateDepthTarget(depthTarget, renderWidth, renderHeight)
      validateRenderOptions(renderWidth, renderHeight, renderOptions)
      const commandEncoder = nativeDevice.createCommandEncoder()
      const clearColor = renderOptions.clearColor
      const nativePass = commandEncoder.beginRenderPass({
        colorAttachments: renderTargets
          ? renderTargets.map(target => ({
              view       : target.native.createView(),
              loadOp     : clearColor ? "clear" : "load",
              clearValue : clearColor
                ? { r: clearColor[0], g: clearColor[1], b: clearColor[2], a: clearColor[3] }
                : undefined,
              storeOp: "store"
            }))
          : [{
              view       : context.getCurrentTexture().createView(),
              loadOp     : clearColor ? "clear" : "load",
              clearValue : clearColor
                ? { r: clearColor[0], g: clearColor[1], b: clearColor[2], a: clearColor[3] }
                : undefined,
              storeOp: "store"
            }],
        depthStencilAttachment: {
          view            : depthTarget ? depthTarget.native.createView() : ensureDepthAttachment(renderWidth, renderHeight),
          depthLoadOp     : renderOptions.clearDepth !== undefined ? "clear" : "load",
          depthClearValue : renderOptions.clearDepth,
          depthStoreOp    : "store",
          stencilLoadOp     : renderOptions.clearStencil !== undefined ? "clear" : "load",
          stencilClearValue : renderOptions.clearStencil,
          stencilStoreOp    : "store"
        }
      })

      if (renderOptions.viewport) {
        nativePass.setViewport(
          renderOptions.viewport[0],
          renderOptions.viewport[1],
          renderOptions.viewport[2],
          renderOptions.viewport[3],
          0,
          1
        )
      }
      if (renderOptions.scissor) {
        nativePass.setScissorRect(
          renderOptions.scissor[0],
          renderOptions.scissor[1],
          renderOptions.scissor[2],
          renderOptions.scissor[3]
        )
      }

      let pipeline: WebGPUPipelineResource | null = null
      let passActive = true
      const vertexBindings = new Map<number, { buffer: WebGPUBufferResource; offset: number }>()
      let indexBinding: { buffer: WebGPUBufferResource; format: WGXIndexFormat; offset: number } | null = null

      const assertPassActive = () => {
        if (!passActive) throw new Error("WGX render pass is no longer active.")
        assertDeviceReady()
      }

      const pass: WGXRenderPass = {
        setPipeline(value) {
          assertPassActive()
          const nextPipeline = assertPipeline(value)
          const activeFormats = renderTargets?.map(target => target.format) ?? ["canvas" as const]
          const pipelineFormats = nextPipeline.options.fragment?.targetFormats
            ?? [nextPipeline.options.fragment?.targetFormat ?? "canvas"]
          const formatsMatch = pipelineFormats.length === activeFormats.length
            && pipelineFormats.every((format, index) => format === activeFormats[index])
          if (!formatsMatch) {
            throw new Error("WGX render pipeline color target format does not match the active render target.")
          }
          if (nextPipeline.options.depth || nextPipeline.options.stencil) {
            const attachmentFormat = depthTarget?.format ?? "depth24plus-stencil8"
            const pipelineFormat = nextPipeline.options.depth?.format ?? "depth24plus-stencil8"
            if (pipelineFormat !== attachmentFormat) {
              throw new Error("WGX render pipeline depth format does not match the active depth attachment.")
            }
          }
          pipeline = nextPipeline
          nativePass.setPipeline(pipeline.native)
        },

        setVertexBuffer(slot, buffer, offset = 0) {
          assertPassActive()
          if (!Number.isInteger(slot) || slot < 0) throw new Error("WGX vertex buffer slot must be a non-negative integer.")
          const resource = assertBuffer(buffer)
          if (!resource.usage.includes("vertex")) {
            throw new Error("WGX buffer was not created with `vertex` usage.")
          }
          validateVertexBufferOffset(resource.size, offset)
          vertexBindings.set(slot, { buffer: resource, offset })
          nativePass.setVertexBuffer(slot, resource.native, offset)
        },

        setIndexBuffer(buffer, indexFormat, offset = 0) {
          assertPassActive()
          const resource = assertBuffer(buffer)
          if (!resource.usage.includes("index")) {
            throw new Error("WGX buffer was not created with `index` usage.")
          }
          validateIndexBufferOffset(resource.size, offset, indexFormat)
          indexBinding = { buffer: resource, format: indexFormat, offset }
          nativePass.setIndexBuffer(resource.native, indexFormat, offset)
        },

        setBindGroup(index, value) {
          assertPassActive()
          validateBindingIndex(index, "bind-group index")
          if (!pipeline) throw new Error("WGX render pipeline must be set before binding shader resources.")
          const bindGroup = assertBindGroup(value)
          if (bindGroup.index !== index) {
            throw new Error("WGX bind group was created for a different bind-group index.")
          }
          if (bindGroup.pipeline !== pipeline) {
            throw new Error("WGX bind group belongs to a different render pipeline.")
          }
          for (const resource of bindGroup.resources) {
            if (resource.destroyed) throw new Error("WGX bind group references a destroyed resource.")
            if (renderTargets?.includes(resource as WebGPUTextureResource)) {
              throw new Error("WGX render target texture cannot be sampled in the same render pass.")
            }
          }
          nativePass.setBindGroup(index, bindGroup.native)
        },

        setStencilReference(reference) {
          assertPassActive()
          validateStencilValue(reference, "stencil reference")
          nativePass.setStencilReference(reference)
        },

        pushDebugGroup(label) {
          assertPassActive()
          nativePass.pushDebugGroup(label)
        },

        popDebugGroup() {
          assertPassActive()
          nativePass.popDebugGroup()
        },

        insertDebugMarker(label) {
          assertPassActive()
          nativePass.insertDebugMarker(label)
        },

        draw(vertexCount, instanceCount = 1, firstVertex = 0) {
          assertPassActive()
          if (!pipeline) throw new Error("WGX render pipeline must be set before drawing.")
          validateDrawCounts(vertexCount, instanceCount, firstVertex, false)
          validateVertexBufferBindings(
            pipeline.options.vertex?.buffers ?? [],
            vertexBindings,
            vertexCount,
            instanceCount,
            firstVertex,
            false
          )
          nativePass.draw(vertexCount, instanceCount, firstVertex)
        },

        drawIndexed(indexCount, instanceCount = 1, firstIndex = 0) {
          assertPassActive()
          if (!pipeline) throw new Error("WGX render pipeline must be set before drawing.")
          if (!indexBinding) throw new Error("WGX index buffer must be set before indexed drawing.")
          validateDrawCounts(indexCount, instanceCount, firstIndex, true)
          validateVertexBufferBindings(
            pipeline.options.vertex?.buffers ?? [],
            vertexBindings,
            indexCount,
            instanceCount,
            0,
            true
          )
          const primitive = pipeline.options.primitive ?? {}
          validateStripIndexFormat(
            primitive.topology ?? "triangle-list",
            primitive.stripIndexFormat,
            indexBinding.format
          )
          validateIndexedDrawRange(indexBinding.buffer.size, indexBinding.offset, indexBinding.format, firstIndex, indexCount)
          nativePass.drawIndexed(indexCount, instanceCount, firstIndex)
        }
      }

      encodingActive = true
      try {
        const result = renderCallback(pass)
        if (isPromiseLike(result)) {
          throw new Error("WGX render callback must be synchronous.")
        }
      } finally {
        passActive = false
        encodingActive = false
        nativePass.end()
      }

      const commandBuffer = commandEncoder.finish()
      if (submitActive) {
        pendingSubmits.push(commandBuffer)
      } else {
        nativeDevice.queue.submit([commandBuffer])
      }
    },

    submit(callback: () => void) {
      assertDeviceReady()
      if (!callback) throw new Error("WGX submit callback is required.")
      if (submitActive) throw new Error("WGX submit calls cannot be nested.")
      if (encodingActive) throw new Error("WGX submit cannot be called inside a render or compute pass.")

      submitActive = true
      try {
        const result = callback()
        if (isPromiseLike(result)) {
          throw new Error("WGX submit callback must be synchronous.")
        }
      } finally {
        submitActive = false
        const pending = pendingSubmits
        pendingSubmits = []
        if (pending.length > 0) {
          nativeDevice.queue.submit(pending)
        }
      }
    },

    pushErrorScope(filter: WGXErrorFilter = "validation") {
      assertDeviceReady()
      nativeDevice.pushErrorScope(filter)
    },

    async popErrorScope() {
      assertDeviceReady()
      const error = await nativeDevice.popErrorScope()
      return error ? { message: error.message } : null
    },

    invalidateState() {
      assertDeviceReady()
    },

    destroy() {
      if (deviceState === "destroyed") return
      deviceState = "destroyed"

      for (const bindGroup of [...bindGroups]) bindGroup.destroy()
      for (const pipeline of [...pipelines]) pipeline.destroy()
      for (const computePipeline of [...computePipelines]) computePipeline.destroy()
      for (const sampler of [...samplers]) sampler.destroy()
      for (const texture of [...textures]) texture.destroy()
      for (const shader of [...shaders]) shader.destroy()
      for (const buffer of [...buffers]) buffer.destroy()
      depthTexture?.destroy()
      depthTexture = null
      context.unconfigure?.()
    }
  }

  return device
}
