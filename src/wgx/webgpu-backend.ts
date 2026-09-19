import { validateBufferOptions, validateBufferWrite } from "./internal"
import type {
  CreateWGXOptions,
  WGXBuffer,
  WGXBufferOptions,
  WGXCapabilities,
  WGXDevice,
  WGXIndexFormat,
  WGXRenderOptions,
  WGXRenderPass,
  WGXRenderPipeline,
  WGXRenderPipelineOptions,
  WGXShader,
  WGXShaderOptions
} from "./type"

interface WebGPUBufferLike {
  destroy(): void
}

interface WebGPUShaderModuleLike {}
interface WebGPURenderPipelineLike {}

interface WebGPURenderPassLike {
  setPipeline(pipeline: WebGPURenderPipelineLike): void
  setVertexBuffer(slot: number, buffer: WebGPUBufferLike, offset?: number): void
  setIndexBuffer(buffer: WebGPUBufferLike, format: WGXIndexFormat, offset?: number): void
  setViewport(x: number, y: number, width: number, height: number, minDepth: number, maxDepth: number): void
  draw(vertexCount: number, instanceCount?: number, firstVertex?: number): void
  drawIndexed(indexCount: number, instanceCount?: number, firstIndex?: number): void
  end(): void
}

interface WebGPUCommandEncoderLike {
  beginRenderPass(descriptor: unknown): WebGPURenderPassLike
  finish(): unknown
}

interface WebGPUQueueLike {
  writeBuffer(buffer: WebGPUBufferLike, offset: number, data: BufferSource): void
  submit(commandBuffers: readonly unknown[]): void
}

interface WebGPUDeviceLike {
  readonly features: { has(feature: string): boolean }
  readonly limits: {
    readonly maxTextureDimension2D?: number
    readonly maxColorAttachments?: number
  }
  readonly queue: WebGPUQueueLike
  createBuffer(descriptor: unknown): WebGPUBufferLike
  createShaderModule(descriptor: unknown): WebGPUShaderModuleLike
  createRenderPipeline(descriptor: unknown): WebGPURenderPipelineLike
  createCommandEncoder(): WebGPUCommandEncoderLike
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
}

const bufferUsageFlags = {
  copySrc : 0x0004,
  copyDst : 0x0008,
  index   : 0x0010,
  vertex  : 0x0020,
  uniform : 0x0040
} as const

/** Resolve portable buffer usages to WebGPU buffer usage flags. */
function resolveBufferUsage(usage: WGXBufferOptions["usage"]): number {
  let flags = 0
  if (usage.includes("copy-src")) flags |= bufferUsageFlags.copySrc
  if (usage.includes("copy-dst")) flags |= bufferUsageFlags.copyDst
  if (usage.includes("index")) flags |= bufferUsageFlags.index
  if (usage.includes("vertex")) flags |= bufferUsageFlags.vertex
  if (usage.includes("uniform")) flags |= bufferUsageFlags.uniform

  // Initial uploads and later writes both require COPY_DST.
  return flags | bufferUsageFlags.copyDst
}

/** Round buffer allocations to WebGPU's four-byte size alignment. */
function alignBufferSize(size: number): number {
  return Math.ceil(size / 4) * 4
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
  let disposed = false

  const capabilities: WGXCapabilities = {
    compute             : true,
    timestampQuery      : nativeDevice.features.has("timestamp-query"),
    maxTextureSize      : Number(nativeDevice.limits.maxTextureDimension2D) || 0,
    maxColorAttachments : Number(nativeDevice.limits.maxColorAttachments) || 0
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

  const device: WGXDevice = {
    backend: "webgpu",
    canvas: options.canvas,
    capabilities,
    native: nativeDevice,

    createBuffer(bufferOptions) {
      if (disposed) throw new Error("WGX device has already been disposed.")
      const { data, size, usage } = bufferOptions
      const requestedSize = validateBufferOptions(data, size, usage)
      const allocatedSize = alignBufferSize(requestedSize)
      const native = nativeDevice.createBuffer({
        size  : allocatedSize,
        usage : resolveBufferUsage(usage)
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
          if (destroyed) throw new Error("WGX buffer has already been destroyed.")
          validateBufferWrite(requestedSize, source, offset)
          nativeDevice.queue.writeBuffer(native, offset, source)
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
      if (disposed) throw new Error("WGX device has already been disposed.")
      if (!shaderOptions.webgpu?.trim()) {
        throw new Error("WGX WebGPU backend requires non-empty `webgpu` WGSL source.")
      }

      const native = nativeDevice.createShaderModule({ code: shaderOptions.webgpu })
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
      if (disposed) throw new Error("WGX device has already been disposed.")
      const shader = assertShader(pipelineOptions.shader)
      const primitive = pipelineOptions.primitive ?? {}
      const native = nativeDevice.createRenderPipeline({
        layout: "auto",
        vertex: {
          module     : shader.native,
          entryPoint : pipelineOptions.vertex?.entryPoint ?? "vertexMain",
          buffers    : pipelineOptions.vertex?.buffers ?? []
        },
        fragment: {
          module     : shader.native,
          entryPoint : pipelineOptions.fragment?.entryPoint ?? "fragmentMain",
          targets    : [{ format }]
        },
        primitive: {
          topology  : primitive.topology ?? "triangle-list",
          frontFace : primitive.frontFace ?? "ccw",
          cullMode  : primitive.cullMode ?? "none"
        }
      })

      let destroyed = false
      const resource: WebGPUPipelineResource = {
        owner,
        backend: "webgpu",
        native,

        get destroyed() {
          return destroyed
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          pipelines.delete(resource)
        }
      }

      pipelines.add(resource)
      return resource
    },

    render(
      input: WGXRenderOptions | ((pass: WGXRenderPass) => void),
      callback?: (pass: WGXRenderPass) => void
    ) {
      if (disposed) throw new Error("WGX device has already been disposed.")
      const renderOptions = typeof input === "function" ? {} : input
      const renderCallback = typeof input === "function" ? input : callback
      if (!renderCallback) throw new Error("WGX render callback is required.")

      const commandEncoder = nativeDevice.createCommandEncoder()
      const clearColor = renderOptions.clearColor
      const nativePass = commandEncoder.beginRenderPass({
        colorAttachments: [{
          view       : context.getCurrentTexture().createView(),
          loadOp     : clearColor ? "clear" : "load",
          clearValue : clearColor
            ? { r: clearColor[0], g: clearColor[1], b: clearColor[2], a: clearColor[3] }
            : undefined,
          storeOp: "store"
        }]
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

      let indexBinding: { buffer: WebGPUBufferResource; format: WGXIndexFormat; offset: number } | null = null

      const pass: WGXRenderPass = {
        setPipeline(value) {
          nativePass.setPipeline(assertPipeline(value).native)
        },

        setVertexBuffer(slot, buffer, offset = 0) {
          if (!Number.isInteger(slot) || slot < 0) throw new Error("WGX vertex buffer slot must be a non-negative integer.")
          const resource = assertBuffer(buffer)
          if (!resource.usage.includes("vertex")) {
            throw new Error("WGX buffer was not created with `vertex` usage.")
          }
          if (!Number.isInteger(offset) || offset < 0 || offset >= resource.size) {
            throw new Error("WGX vertex buffer offset is outside the buffer.")
          }
          nativePass.setVertexBuffer(slot, resource.native, offset)
        },

        setIndexBuffer(buffer, indexFormat, offset = 0) {
          const resource = assertBuffer(buffer)
          if (!resource.usage.includes("index")) {
            throw new Error("WGX buffer was not created with `index` usage.")
          }
          if (!Number.isInteger(offset) || offset < 0 || offset >= resource.size) {
            throw new Error("WGX index buffer offset is outside the buffer.")
          }
          indexBinding = { buffer: resource, format: indexFormat, offset }
          nativePass.setIndexBuffer(resource.native, indexFormat, offset)
        },

        draw(vertexCount, instanceCount = 1, firstVertex = 0) {
          if (!Number.isInteger(vertexCount) || vertexCount < 0) {
            throw new Error("WGX vertex count must be a non-negative integer.")
          }
          if (!Number.isInteger(instanceCount) || instanceCount <= 0) {
            throw new Error("WGX instance count must be a positive integer.")
          }
          if (!Number.isInteger(firstVertex) || firstVertex < 0) {
            throw new Error("WGX first vertex must be a non-negative integer.")
          }
          nativePass.draw(vertexCount, instanceCount, firstVertex)
        },

        drawIndexed(indexCount, instanceCount = 1, firstIndex = 0) {
          if (!indexBinding) throw new Error("WGX index buffer must be set before indexed drawing.")
          if (!Number.isInteger(indexCount) || indexCount < 0) {
            throw new Error("WGX index count must be a non-negative integer.")
          }
          if (!Number.isInteger(instanceCount) || instanceCount <= 0) {
            throw new Error("WGX instance count must be a positive integer.")
          }
          if (!Number.isInteger(firstIndex) || firstIndex < 0) {
            throw new Error("WGX first index must be a non-negative integer.")
          }

          const byteSize = indexBinding.format === "uint32" ? 4 : 2
          if (indexBinding.offset + (firstIndex + indexCount) * byteSize > indexBinding.buffer.size) {
            throw new Error("WGX indexed draw exceeds the bound index buffer.")
          }
          nativePass.drawIndexed(indexCount, instanceCount, firstIndex)
        }
      }

      try {
        renderCallback(pass)
      } finally {
        nativePass.end()
      }

      nativeDevice.queue.submit([commandEncoder.finish()])
    },

    dispose() {
      if (disposed) return
      disposed = true

      for (const pipeline of [...pipelines]) pipeline.destroy()
      for (const shader of [...shaders]) shader.destroy()
      for (const buffer of [...buffers]) buffer.destroy()
      context.unconfigure?.()
    }
  }

  return device
}
