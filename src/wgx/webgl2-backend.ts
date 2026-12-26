import { createProgram } from "../program/create-program"
import { linkProgram } from "../program/link-program"
import { compileShader } from "../shader/compile-shader"
import {
  getTextureFormatBytesPerPixel,
  isDepthTextureFormat,
  isPromiseLike,
  validateBindingIndex,
  validateBufferOptions,
  validateBufferWrite,
  validateColorTargetState,
  validateDepthState,
  validateDepthTarget,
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
  validateTextureUnit,
  validateTextureWrite,
  validateUniformBufferRange,
  validateVertexBufferBindings,
  validateVertexBufferLayouts,
  validateVertexBufferOffset,
  getTextureMipLevelSize
} from "./internal"
import type {
  CreateWGXOptions,
  WGXBindGroup,
  WGXBindGroupOptions,
  WGXBuffer,
  WGXBlendFactor,
  WGXBlendOperation,
  WGXBufferHint,
  WGXBufferOptions,
  WGXCapabilities,
  WGXCompareFunction,
  WGXComputePass,
  WGXComputePipeline,
  WGXComputePipelineOptions,
  WGXDevice,
  WGXDeviceLostInfo,
  WGXErrorFilter,
  WGXIndexFormat,
  WGXPrimitiveTopology,
  WGXRenderOptions,
  WGXRenderPass,
  WGXRenderPipeline,
  WGXRenderPipelineOptions,
  WGXSampler,
  WGXSamplerOptions,
  WGXShader,
  WGXShaderOptions,
  WGXStencilFaceState,
  WGXStencilOperation,
  WGXTexture,
  WGXTextureFormat,
  WGXTextureOptions,
  WGXVertexAttribute,
  WGXVertexFormat
} from "./type"

interface WebGL2BufferResource extends WGXBuffer {
  readonly id: number
  readonly owner: symbol
  readonly native: WebGLBuffer
}

interface WebGL2ShaderResource extends WGXShader {
  readonly owner: symbol
  readonly native: {
    vertex: WebGLShader
    fragment: WebGLShader
    attributes?: Record<string, number>
  }
}

interface WebGL2PipelineResource extends WGXRenderPipeline {
  readonly owner: symbol
  readonly native: WebGLProgram
  readonly options: WGXRenderPipelineOptions
  readonly vertexArrays: Map<string, WebGLVertexArrayObject>
}

interface WebGL2TextureResource extends WGXTexture {
  readonly owner: symbol
  readonly id: number
  readonly native: WebGLTexture
}

interface WebGL2SamplerResource extends WGXSampler {
  readonly owner: symbol
  readonly native: WebGLSampler
}

interface WebGL2RenderTarget {
  readonly framebuffer: WebGLFramebuffer
  readonly depthStencil: WebGLRenderbuffer | null
  readonly textures: readonly WebGL2TextureResource[]
  readonly depthTexture: WebGL2TextureResource | null
}

interface WebGL2BindGroupResource extends WGXBindGroup {
  readonly owner: symbol
  readonly pipeline: WebGL2PipelineResource
  readonly native: {
    buffers: Array<{
      resource: WebGL2BufferResource
      bindingPoint: number
      offset: number
      size: number
    }>
    textures: Array<{
      resource: WebGL2TextureResource
      location: WebGLUniformLocation
      unit: number
    }>
    samplers: Array<{
      resource: WebGL2SamplerResource
      unit: number
    }>
  }
}

interface VertexBinding {
  buffer: WebGL2BufferResource
  offset: number
}

interface IndexBinding extends VertexBinding {
  format: WGXIndexFormat
}

interface WebGL2State {
  program: WebGLProgram | null | undefined
  vertexArray: WebGLVertexArrayObject | null | undefined
  framebuffer: WebGLFramebuffer | null | undefined
  copyWriteBuffer: WebGLBuffer | null | undefined
  copyReadBuffer: WebGLBuffer | null | undefined
  viewport: readonly [number, number, number, number] | null | undefined
  scissor: readonly [number, number, number, number] | null | undefined
  scissorTest: boolean | undefined
  cullMode: "none" | "front" | "back" | null | undefined
  frontFace: "ccw" | "cw" | null | undefined
  blend: string | null | undefined
  colorWriteMask: string | undefined
  depthTest: boolean | undefined
  depthWrite: boolean | undefined
  depthCompare: WGXCompareFunction | undefined
  stencilTest: boolean | undefined
  stencilFront: string | undefined
  stencilBack: string | undefined
  stencilWriteMask: number | undefined
  activeTextureUnit: number | null | undefined
  textures: Map<number, WebGLTexture | null>
  samplers: Map<number, WebGLSampler | null>
  uniformBuffers: Map<number, string>
  samplerUniforms: Map<WebGLUniformLocation, number>
}

/** Map a portable buffer hint to the matching WebGL2 usage constant. */
function resolveBufferHint(context: WebGL2RenderingContext, hint: WGXBufferHint): number {
  if (hint === "dynamic") return context.DYNAMIC_DRAW
  if (hint === "stream") return context.STREAM_DRAW
  return context.STATIC_DRAW
}

/** Map a portable primitive topology to the matching WebGL2 primitive constant. */
function resolveTopology(context: WebGL2RenderingContext, topology: WGXPrimitiveTopology): number {
  if (topology === "point-list") return context.POINTS
  if (topology === "line-list") return context.LINES
  if (topology === "line-strip") return context.LINE_STRIP
  if (topology === "triangle-strip") return context.TRIANGLE_STRIP
  return context.TRIANGLES
}

/** Map a portable index format to the matching WebGL2 index constant and byte size. */
function resolveIndexFormat(
  context: WebGL2RenderingContext,
  format: WGXIndexFormat
): { type: number; byteSize: number } {
  return format === "uint32"
    ? { type: context.UNSIGNED_INT, byteSize: 4 }
    : { type: context.UNSIGNED_SHORT, byteSize: 2 }
}

/** Resolve the WebGL2 pointer representation for one portable vertex format. */
function resolveVertexFormat(
  context: WebGL2RenderingContext,
  format: WGXVertexFormat
): { size: number; type: number; integer: boolean; normalized: boolean } {
  const size = format.endsWith("x2") ? 2 : format.endsWith("x3") ? 3 : format.endsWith("x4") ? 4 : 1
  let type: number = context.FLOAT
  let integer = false
  let normalized = false

  if (format.startsWith("float16")) {
    type = context.HALF_FLOAT
  } else if (format.startsWith("sint32")) {
    type = context.INT
    integer = true
  } else if (format.startsWith("sint16")) {
    type = context.SHORT
    integer = true
  } else if (format.startsWith("sint8")) {
    type = context.BYTE
    integer = true
  } else if (format.startsWith("uint32")) {
    type = context.UNSIGNED_INT
    integer = true
  } else if (format.startsWith("uint16")) {
    type = context.UNSIGNED_SHORT
    integer = true
  } else if (format.startsWith("uint8")) {
    type = context.UNSIGNED_BYTE
    integer = true
  } else if (format.startsWith("unorm8")) {
    type = context.UNSIGNED_BYTE
    normalized = true
  } else if (format.startsWith("snorm8")) {
    type = context.BYTE
    normalized = true
  } else if (format.startsWith("unorm16")) {
    type = context.UNSIGNED_SHORT
    normalized = true
  } else if (format.startsWith("snorm16")) {
    type = context.SHORT
    normalized = true
  }

  return { size, type, integer, normalized }
}

/** Map a portable depth comparison function to the matching WebGL2 constant. */
function resolveDepthCompare(context: WebGL2RenderingContext, compare: WGXCompareFunction): number {
  if (compare === "never") return context.NEVER
  if (compare === "equal") return context.EQUAL
  if (compare === "less-equal") return context.LEQUAL
  if (compare === "greater") return context.GREATER
  if (compare === "not-equal") return context.NOTEQUAL
  if (compare === "greater-equal") return context.GEQUAL
  if (compare === "always") return context.ALWAYS
  return context.LESS
}

/** Map a portable stencil operation to the matching WebGL2 constant. */
function resolveStencilOperation(context: WebGL2RenderingContext, operation: WGXStencilOperation): number {
  if (operation === "zero") return context.ZERO
  if (operation === "replace") return context.REPLACE
  if (operation === "invert") return context.INVERT
  if (operation === "increment-clamp") return context.INCR
  if (operation === "decrement-clamp") return context.DECR
  if (operation === "increment-wrap") return context.INCR_WRAP
  if (operation === "decrement-wrap") return context.DECR_WRAP
  return context.KEEP
}

/** Normalize one portable stencil face to shared defaults. */
function resolveStencilFace(face: WGXStencilFaceState | undefined) {
  return {
    compare     : face?.compare ?? "always",
    failOp      : face?.failOp ?? "keep",
    depthFailOp : face?.depthFailOp ?? "keep",
    passOp      : face?.passOp ?? "keep"
  }
}

/** Map a portable blend factor to the matching WebGL2 constant. */
function resolveBlendFactor(context: WebGL2RenderingContext, factor: WGXBlendFactor): number {
  if (factor === "zero") return context.ZERO
  if (factor === "src") return context.SRC_COLOR
  if (factor === "one-minus-src") return context.ONE_MINUS_SRC_COLOR
  if (factor === "src-alpha") return context.SRC_ALPHA
  if (factor === "one-minus-src-alpha") return context.ONE_MINUS_SRC_ALPHA
  if (factor === "dst") return context.DST_COLOR
  if (factor === "one-minus-dst") return context.ONE_MINUS_DST_COLOR
  if (factor === "dst-alpha") return context.DST_ALPHA
  if (factor === "one-minus-dst-alpha") return context.ONE_MINUS_DST_ALPHA
  if (factor === "src-alpha-saturated") return context.SRC_ALPHA_SATURATE
  return context.ONE
}

/** Map a portable blend operation to the matching WebGL2 constant. */
function resolveBlendOperation(context: WebGL2RenderingContext, operation: WGXBlendOperation): number {
  if (operation === "subtract") return context.FUNC_SUBTRACT
  if (operation === "reverse-subtract") return context.FUNC_REVERSE_SUBTRACT
  if (operation === "min") return context.MIN
  if (operation === "max") return context.MAX
  return context.FUNC_ADD
}

/** Resolve a portable texture format to WebGL2 internal format, upload format, and type. */
function resolveTextureFormat(
  context: WebGL2RenderingContext,
  format: WGXTextureFormat
): { internalFormat: number; format: number; type: number } {
  if (format === "rgba8unorm-srgb") {
    return { internalFormat: context.SRGB8_ALPHA8, format: context.RGBA, type: context.UNSIGNED_BYTE }
  }
  if (format === "rg8unorm") {
    return { internalFormat: context.RG8, format: context.RG, type: context.UNSIGNED_BYTE }
  }
  if (format === "r8unorm") {
    return { internalFormat: context.R8, format: context.RED, type: context.UNSIGNED_BYTE }
  }
  if (format === "depth24plus") {
    return { internalFormat: context.DEPTH_COMPONENT24, format: context.DEPTH_COMPONENT, type: context.UNSIGNED_INT }
  }
  if (format === "depth32float") {
    return { internalFormat: context.DEPTH_COMPONENT32F, format: context.DEPTH_COMPONENT, type: context.FLOAT }
  }
  if (format === "depth24plus-stencil8") {
    return { internalFormat: context.DEPTH24_STENCIL8, format: context.DEPTH_STENCIL, type: context.UNSIGNED_INT_24_8 }
  }
  return { internalFormat: context.RGBA8, format: context.RGBA, type: context.UNSIGNED_BYTE }
}

/** Map a portable sampler filter to the matching WebGL2 constant. */
function resolveFilterMode(context: WebGL2RenderingContext, mode: "nearest" | "linear"): number {
  return mode === "nearest" ? context.NEAREST : context.LINEAR
}

/**
 * Map portable minification and mipmap filters to the combined
 * WebGL2 `TEXTURE_MIN_FILTER` enum value.
 */
function resolveMinFilterMode(
  context: WebGL2RenderingContext,
  minFilter: "nearest" | "linear",
  mipmapFilter: "nearest" | "linear" | undefined
): number {
  if (mipmapFilter === undefined) return resolveFilterMode(context, minFilter)
  if (minFilter === "nearest") {
    return mipmapFilter === "nearest"
      ? context.NEAREST_MIPMAP_NEAREST
      : context.NEAREST_MIPMAP_LINEAR
  }
  return mipmapFilter === "nearest"
    ? context.LINEAR_MIPMAP_NEAREST
    : context.LINEAR_MIPMAP_LINEAR
}

/** Map a portable sampler address mode to the matching WebGL2 constant. */
function resolveAddressMode(
  context: WebGL2RenderingContext,
  mode: "clamp-to-edge" | "repeat" | "mirror-repeat"
): number {
  if (mode === "repeat") return context.REPEAT
  if (mode === "mirror-repeat") return context.MIRRORED_REPEAT
  return context.CLAMP_TO_EDGE
}

/** Apply one vertex attribute descriptor to the currently bound WebGL2 vertex array. */
function bindVertexAttribute(
  context: WebGL2RenderingContext,
  attribute: WGXVertexAttribute,
  arrayStride: number,
  baseOffset: number,
  instance: boolean
): void {
  const format = resolveVertexFormat(context, attribute.format)
  const offset = baseOffset + attribute.offset

  context.enableVertexAttribArray(attribute.shaderLocation)
  if (format.integer) {
    context.vertexAttribIPointer(
      attribute.shaderLocation,
      format.size,
      format.type,
      arrayStride,
      offset
    )
  } else {
    context.vertexAttribPointer(
      attribute.shaderLocation,
      format.size,
      format.type,
      format.normalized,
      arrayStride,
      offset
    )
  }
  context.vertexAttribDivisor(attribute.shaderLocation, instance ? 1 : 0)
}

/**
 * Create the WebGL2 implementation used by the backend-neutral WGX device
 *
 * Returns `null` when a WebGL2 context cannot be created so automatic backend
 * selection can continue without special-case error handling.
 */
export function createWebGL2Backend(options: CreateWGXOptions): WGXDevice | null {
  const { canvas, powerPreference, webgl2 = {} } = options
  const context = canvas.getContext("webgl2", { ...webgl2, powerPreference })
  if (!context) return null

  const owner = Symbol("wgx-webgl2-device")
  let deviceState: "ready" | "lost" | "disposed" = "ready"
  let renderActive = false
  let resolveLost!: (info: WGXDeviceLostInfo) => void
  const lost = new Promise<WGXDeviceLostInfo>(resolve => {
    resolveLost = resolve
  })
  const handleContextLost = (event: Event) => {
    event.preventDefault()
    if (deviceState !== "ready") return
    deviceState = "lost"
    const statusMessage = (event as WebGLContextEvent).statusMessage
    resolveLost({
      backend: "webgl2",
      reason: "context-lost",
      message: statusMessage || "The WebGL2 context was lost and the WGX device must be recreated."
    })
  }
  canvas.addEventListener("webglcontextlost", handleContextLost)

  const assertDeviceReady = () => {
    if (deviceState === "disposed") throw new Error("WGX device has already been disposed.")
    if (deviceState === "lost") throw new Error("WGX device has been lost and must be recreated.")
  }

  const state: WebGL2State = {
    program           : null,
    vertexArray       : null,
    framebuffer       : null,
    copyWriteBuffer   : null,
    copyReadBuffer    : null,
    viewport          : null,
    scissor           : null,
    scissorTest       : undefined,
    cullMode          : null,
    frontFace         : null,
    blend             : undefined,
    colorWriteMask    : undefined,
    depthTest         : undefined,
    depthWrite        : undefined,
    depthCompare      : undefined,
    stencilTest       : undefined,
    stencilFront      : undefined,
    stencilBack       : undefined,
    stencilWriteMask  : undefined,
    activeTextureUnit : null,
    textures          : new Map(),
    samplers          : new Map(),
    uniformBuffers    : new Map(),
    samplerUniforms   : new Map()
  }
  const buffers = new Set<WebGL2BufferResource>()
  const shaders = new Set<WebGL2ShaderResource>()
  const pipelines = new Set<WebGL2PipelineResource>()
  const textures = new Set<WebGL2TextureResource>()
  const samplers = new Set<WebGL2SamplerResource>()
  const bindGroups = new Set<WebGL2BindGroupResource>()
  const renderTargets = new Map<string, WebGL2RenderTarget>()
  let nextBufferId = 1

  const contextAttributes = context.getContextAttributes?.()
  const depthAvailable = contextAttributes?.depth !== false
  const stencilAvailable = contextAttributes?.stencil === true
  const maxTextureSize = context.getParameter(context.MAX_TEXTURE_SIZE) as number
  const maxColorAttachments = context.getParameter(context.MAX_COLOR_ATTACHMENTS) as number
  const uniformBufferOffsetAlignment = context.getParameter(context.UNIFORM_BUFFER_OFFSET_ALIGNMENT) as number
  const maxTextureUnits = context.getParameter(context.MAX_COMBINED_TEXTURE_IMAGE_UNITS) as number
  const maxUniformBufferBindings = context.getParameter(context.MAX_UNIFORM_BUFFER_BINDINGS) as number
  const maxUniformBufferBindingSize = context.getParameter(context.MAX_UNIFORM_BLOCK_SIZE) as number
  const capabilities: WGXCapabilities = {
    depth                        : depthAvailable,
    stencil                      : stencilAvailable,
    compute                      : false,
    timestampQuery               : typeof context.getExtension === "function" && Boolean(context.getExtension("EXT_disjoint_timer_query_webgl2")),
    maxTextureSize               : Number(maxTextureSize) || 0,
    maxColorAttachments          : Number(maxColorAttachments) || 0,
    uniformBufferOffsetAlignment : Number(uniformBufferOffsetAlignment) || 1,
    storageBufferOffsetAlignment : 0,
    maxUniformBufferBindingSize  : Number(maxUniformBufferBindingSize) || 0,
    maxStorageBufferBindingSize  : 0
  }

  // Keep ownership checks centralized so resources cannot cross WGX devices.
  const assertBuffer = (buffer: WGXBuffer): WebGL2BufferResource => {
    const resource = buffer as WebGL2BufferResource
    if (resource.owner !== owner || resource.backend !== "webgl2") {
      throw new Error("WGX buffer belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX buffer has already been destroyed.")
    return resource
  }

  const assertShader = (shader: WGXShader): WebGL2ShaderResource => {
    const resource = shader as WebGL2ShaderResource
    if (resource.owner !== owner || resource.backend !== "webgl2") {
      throw new Error("WGX shader belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX shader has already been destroyed.")
    return resource
  }

  const assertPipeline = (pipeline: WGXRenderPipeline | WGXComputePipeline): WebGL2PipelineResource => {
    const resource = pipeline as WebGL2PipelineResource
    if (resource.owner !== owner || resource.backend !== "webgl2") {
      throw new Error("WGX pipeline belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX pipeline has already been destroyed.")
    return resource
  }

  const assertTexture = (texture: WGXTexture): WebGL2TextureResource => {
    const resource = texture as WebGL2TextureResource
    if (resource.owner !== owner || resource.backend !== "webgl2") {
      throw new Error("WGX texture belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX texture has already been destroyed.")
    return resource
  }

  const assertSampler = (sampler: WGXSampler): WebGL2SamplerResource => {
    const resource = sampler as WebGL2SamplerResource
    if (resource.owner !== owner || resource.backend !== "webgl2") {
      throw new Error("WGX sampler belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX sampler has already been destroyed.")
    return resource
  }

  const assertBindGroup = (bindGroup: WGXBindGroup): WebGL2BindGroupResource => {
    const resource = bindGroup as WebGL2BindGroupResource
    if (resource.owner !== owner || resource.backend !== "webgl2") {
      throw new Error("WGX bind group belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX bind group has already been destroyed.")
    return resource
  }

  const bindFramebuffer = (framebuffer: WebGLFramebuffer | null) => {
    if (state.framebuffer === framebuffer) return
    context.bindFramebuffer(context.FRAMEBUFFER, framebuffer)
    state.framebuffer = framebuffer
  }

  const ensureRenderTarget = (
    textures: readonly WebGL2TextureResource[],
    depthTexture: WebGL2TextureResource | null = null
  ): WebGL2RenderTarget => {
    const key = `${textures.map(texture => texture.id).join(",")}:${depthTexture?.id ?? "managed"}`
    const existing = renderTargets.get(key)
    if (existing) return existing

    const first = textures[0] as WebGL2TextureResource
    const framebuffer = context.createFramebuffer()
    const depthStencil = depthTexture ? null : context.createRenderbuffer()
    if (!framebuffer || (!depthTexture && !depthStencil)) {
      if (framebuffer) context.deleteFramebuffer(framebuffer)
      if (depthStencil) context.deleteRenderbuffer(depthStencil)
      throw new Error("Failed to create WebGL2 render target resources.")
    }

    bindFramebuffer(framebuffer)
    textures.forEach((texture, index) => {
      context.framebufferTexture2D(
        context.FRAMEBUFFER,
        context.COLOR_ATTACHMENT0 + index,
        context.TEXTURE_2D,
        texture.native,
        0
      )
    })
    if (textures.length > 1) {
      const internalFormat = resolveTextureFormat(context, first.format).internalFormat
      for (const texture of textures.slice(1)) {
        if (resolveTextureFormat(context, texture.format).internalFormat !== internalFormat) {
          bindFramebuffer(null)
          if (depthStencil) context.deleteRenderbuffer(depthStencil)
          context.deleteFramebuffer(framebuffer)
          throw new Error("WGX WebGL2 multiple render targets require identical texture formats.")
        }
      }
      context.drawBuffers(textures.map((_texture, index) => context.COLOR_ATTACHMENT0 + index))
    }
    if (depthTexture) {
      const hasStencil = depthTexture.format === "depth24plus-stencil8"
      context.framebufferTexture2D(
        context.FRAMEBUFFER,
        hasStencil ? context.DEPTH_STENCIL_ATTACHMENT : context.DEPTH_ATTACHMENT,
        context.TEXTURE_2D,
        depthTexture.native,
        0
      )
    } else if (depthStencil) {
      context.bindRenderbuffer(context.RENDERBUFFER, depthStencil)
      context.renderbufferStorage(context.RENDERBUFFER, context.DEPTH24_STENCIL8, first.width, first.height)
      context.framebufferRenderbuffer(
        context.FRAMEBUFFER,
        context.DEPTH_STENCIL_ATTACHMENT,
        context.RENDERBUFFER,
        depthStencil
      )
      context.bindRenderbuffer(context.RENDERBUFFER, null)
    }

    if (context.checkFramebufferStatus(context.FRAMEBUFFER) !== context.FRAMEBUFFER_COMPLETE) {
      bindFramebuffer(null)
      if (depthStencil) context.deleteRenderbuffer(depthStencil)
      context.deleteFramebuffer(framebuffer)
      throw new Error("WGX WebGL2 texture render target is incomplete.")
    }

    const renderTarget = { framebuffer, depthStencil, textures, depthTexture }
    renderTargets.set(key, renderTarget)
    return renderTarget
  }

  const bindCopyWriteBuffer = (buffer: WebGLBuffer | null) => {
    if (state.copyWriteBuffer === buffer) return
    context.bindBuffer(context.COPY_WRITE_BUFFER, buffer)
    state.copyWriteBuffer = buffer
  }

  const bindCopyReadBuffer = (buffer: WebGLBuffer | null) => {
    if (state.copyReadBuffer === buffer) return
    context.bindBuffer(context.COPY_READ_BUFFER, buffer)
    state.copyReadBuffer = buffer
  }

  const bindProgram = (program: WebGLProgram) => {
    if (state.program === program) return
    context.useProgram(program)
    state.program = program
  }

  const bindTextureUnit = (unit: number, texture: WebGLTexture | null) => {
    if (state.activeTextureUnit !== unit) {
      context.activeTexture(context.TEXTURE0 + unit)
      state.activeTextureUnit = unit
    }
    if (state.textures.get(unit) === texture) return
    context.bindTexture(context.TEXTURE_2D, texture)
    state.textures.set(unit, texture)
  }

  const bindSamplerUnit = (unit: number, sampler: WebGLSampler | null) => {
    if (state.samplers.get(unit) === sampler) return
    context.bindSampler(unit, sampler)
    state.samplers.set(unit, sampler)
  }

  const bindUniformBuffer = (
    bindingPoint: number,
    buffer: WebGL2BufferResource,
    offset: number,
    size: number
  ) => {
    const key = `${buffer.id}:${offset}:${size}`
    if (state.uniformBuffers.get(bindingPoint) === key) return
    context.bindBufferRange(context.UNIFORM_BUFFER, bindingPoint, buffer.native, offset, size)
    state.uniformBuffers.set(bindingPoint, key)
  }

  const applyPrimitiveState = (pipeline: WebGL2PipelineResource, stencilReference: number) => {
    const cullMode = pipeline.options.primitive?.cullMode ?? "none"
    if (state.cullMode !== cullMode) {
      if (cullMode === "none") {
        context.disable(context.CULL_FACE)
      } else {
        context.enable(context.CULL_FACE)
        context.cullFace(cullMode === "front" ? context.FRONT : context.BACK)
      }
      state.cullMode = cullMode
    }

    const frontFace = pipeline.options.primitive?.frontFace ?? "ccw"
    if (state.frontFace !== frontFace) {
      context.frontFace(frontFace === "cw" ? context.CW : context.CCW)
      state.frontFace = frontFace
    }

    const depth = pipeline.options.depth
    const depthTest = Boolean(depth)
    if (state.depthTest !== depthTest) {
      if (depthTest) {
        context.enable(context.DEPTH_TEST)
      } else {
        context.disable(context.DEPTH_TEST)
      }
      state.depthTest = depthTest
    }

    if (depth) {
      const depthWrite = depth.depthWriteEnabled ?? true
      if (state.depthWrite !== depthWrite) {
        context.depthMask(depthWrite)
        state.depthWrite = depthWrite
      }

      const depthCompare = depth.depthCompare ?? "less"
      if (state.depthCompare !== depthCompare) {
        context.depthFunc(resolveDepthCompare(context, depthCompare))
        state.depthCompare = depthCompare
      }
    }

    const stencil = pipeline.options.stencil
    const stencilTest = Boolean(stencil)
    if (state.stencilTest !== stencilTest) {
      if (stencilTest) {
        context.enable(context.STENCIL_TEST)
      } else {
        context.disable(context.STENCIL_TEST)
      }
      state.stencilTest = stencilTest
    }

    if (stencil) {
      const readMask = stencil.readMask ?? 0xffffffff
      const writeMask = stencil.writeMask ?? 0xffffffff
      const front = resolveStencilFace(stencil.front)
      const back = resolveStencilFace(stencil.back)
      const frontKey = `${front.compare}:${front.failOp}:${front.depthFailOp}:${front.passOp}:${readMask}:${stencilReference}`
      const backKey = `${back.compare}:${back.failOp}:${back.depthFailOp}:${back.passOp}:${readMask}:${stencilReference}`

      if (state.stencilFront !== frontKey) {
        context.stencilFuncSeparate(context.FRONT, resolveDepthCompare(context, front.compare), stencilReference, readMask)
        context.stencilOpSeparate(
          context.FRONT,
          resolveStencilOperation(context, front.failOp),
          resolveStencilOperation(context, front.depthFailOp),
          resolveStencilOperation(context, front.passOp)
        )
        state.stencilFront = frontKey
      }
      if (state.stencilBack !== backKey) {
        context.stencilFuncSeparate(context.BACK, resolveDepthCompare(context, back.compare), stencilReference, readMask)
        context.stencilOpSeparate(
          context.BACK,
          resolveStencilOperation(context, back.failOp),
          resolveStencilOperation(context, back.depthFailOp),
          resolveStencilOperation(context, back.passOp)
        )
        state.stencilBack = backKey
      }
      if (state.stencilWriteMask !== writeMask) {
        context.stencilMask(writeMask)
        state.stencilWriteMask = writeMask
      }
    }
  }

  const applyFragmentState = (pipeline: WebGL2PipelineResource) => {
    const blend = pipeline.options.fragment?.blend
    if (!blend) {
      if (state.blend !== null) {
        context.disable(context.BLEND)
        state.blend = null
      }
    } else {
      const blendKey = [
        blend.color.srcFactor,
        blend.color.dstFactor,
        blend.color.operation,
        blend.alpha.srcFactor,
        blend.alpha.dstFactor,
        blend.alpha.operation
      ].join(":")

      if (state.blend === null || state.blend === undefined) context.enable(context.BLEND)
      if (state.blend !== blendKey) {
        context.blendFuncSeparate(
          resolveBlendFactor(context, blend.color.srcFactor),
          resolveBlendFactor(context, blend.color.dstFactor),
          resolveBlendFactor(context, blend.alpha.srcFactor),
          resolveBlendFactor(context, blend.alpha.dstFactor)
        )
        context.blendEquationSeparate(
          resolveBlendOperation(context, blend.color.operation),
          resolveBlendOperation(context, blend.alpha.operation)
        )
        state.blend = blendKey
      }
    }

    const writeMask = pipeline.options.fragment?.writeMask ?? ["red", "green", "blue", "alpha"] as const
    const red = writeMask.includes("red")
    const green = writeMask.includes("green")
    const blue = writeMask.includes("blue")
    const alpha = writeMask.includes("alpha")
    const writeMaskKey = `${Number(red)}${Number(green)}${Number(blue)}${Number(alpha)}`
    if (state.colorWriteMask !== writeMaskKey) {
      context.colorMask(red, green, blue, alpha)
      state.colorWriteMask = writeMaskKey
    }
  }

  const bindVertexArray = (vertexArray: WebGLVertexArrayObject | null) => {
    if (state.vertexArray === vertexArray) return
    context.bindVertexArray(vertexArray)
    state.vertexArray = vertexArray
  }

  const setViewport = (viewport: readonly [number, number, number, number]) => {
    if (
      state.viewport &&
      state.viewport[0] === viewport[0] &&
      state.viewport[1] === viewport[1] &&
      state.viewport[2] === viewport[2] &&
      state.viewport[3] === viewport[3]
    ) return

    context.viewport(viewport[0], viewport[1], viewport[2], viewport[3])
    state.viewport = viewport
  }

  const setScissor = (scissor: readonly [number, number, number, number] | null) => {
    if (!scissor) {
      if (state.scissorTest !== false) {
        context.disable(context.SCISSOR_TEST)
        state.scissorTest = false
      }
      state.scissor = null
      return
    }

    if (state.scissorTest !== true) {
      context.enable(context.SCISSOR_TEST)
      state.scissorTest = true
    }
    if (
      state.scissor &&
      state.scissor[0] === scissor[0] &&
      state.scissor[1] === scissor[1] &&
      state.scissor[2] === scissor[2] &&
      state.scissor[3] === scissor[3]
    ) return

    context.scissor(scissor[0], scissor[1], scissor[2], scissor[3])
    state.scissor = scissor
  }

  const applyBindGroup = (bindGroup: WebGL2BindGroupResource) => {
    if (bindGroup.pipeline.destroyed) {
      throw new Error("WGX bind group render pipeline has already been destroyed.")
    }

    for (const entry of bindGroup.native.buffers) {
      assertBuffer(entry.resource)
      bindUniformBuffer(entry.bindingPoint, entry.resource, entry.offset, entry.size)
    }

    for (const entry of bindGroup.native.textures) {
      assertTexture(entry.resource)
      bindTextureUnit(entry.unit, entry.resource.native)
      if (state.samplerUniforms.get(entry.location) !== entry.unit) {
        context.uniform1i(entry.location, entry.unit)
        state.samplerUniforms.set(entry.location, entry.unit)
      }
    }

    for (const entry of bindGroup.native.samplers) {
      assertSampler(entry.resource)
      bindSamplerUnit(entry.unit, entry.resource.native)
    }
  }

  const device: WGXDevice = {
    backend: "webgl2",
    canvas,
    capabilities,
    native: context,

    get state() {
      return deviceState
    },

    lost,

    createBuffer(bufferOptions: WGXBufferOptions) {
      assertDeviceReady()
      const { data, size, usage, hint = "static" } = bufferOptions
      const byteLength = validateBufferOptions(data, size, usage)
      if (usage.includes("storage")) {
        throw new Error("WGX WebGL2 backend does not support storage buffers.")
      }
      const native = context.createBuffer()
      if (!native) throw new Error("Failed to create WebGL2 buffer.")

      bindCopyWriteBuffer(native)
      const usageHint = resolveBufferHint(context, hint)
      if (data) {
        context.bufferData(context.COPY_WRITE_BUFFER, data, usageHint)
      } else {
        context.bufferData(context.COPY_WRITE_BUFFER, byteLength, usageHint)
      }

      let destroyed = false
      const resource: WebGL2BufferResource = {
        id      : nextBufferId++,
        owner,
        backend : "webgl2",
        native,
        size    : byteLength,
        usage   : [...usage],

        get destroyed() {
          return destroyed
        },

        write(source, offset = 0) {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX buffer has already been destroyed.")
          validateBufferWrite(byteLength, source, offset)
          bindCopyWriteBuffer(native)
          context.bufferSubData(context.COPY_WRITE_BUFFER, offset, source)
        },

        async read() {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX buffer has already been destroyed.")
          if (!usage.includes("copy-src")) {
            throw new Error("WGX buffer readback requires `copy-src` usage.")
          }
          bindCopyReadBuffer(native)
          const result = new ArrayBuffer(byteLength)
          context.getBufferSubData(context.COPY_READ_BUFFER, 0, new Uint8Array(result))
          return result
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          if (state.copyWriteBuffer === native) state.copyWriteBuffer = null
          if (state.copyReadBuffer === native) state.copyReadBuffer = null
          context.deleteBuffer(native)
          buffers.delete(resource)
        }
      }

      buffers.add(resource)
      return resource
    },

    createShader(shaderOptions: WGXShaderOptions) {
      assertDeviceReady()
      if (!shaderOptions.webgl2) {
        throw new Error("WGX WebGL2 backend requires `webgl2` shader sources.")
      }

      const vertex = compileShader(context, {
        source : shaderOptions.webgl2.vertex,
        type   : context.VERTEX_SHADER,
        strict : true
      })
      const fragment = compileShader(context, {
        source : shaderOptions.webgl2.fragment,
        type   : context.FRAGMENT_SHADER,
        strict : true
      })
      if (!vertex || !fragment) {
        if (vertex) context.deleteShader(vertex)
        if (fragment) context.deleteShader(fragment)
        throw new Error("Failed to create WebGL2 shader resource.")
      }

      const native = {
        vertex,
        fragment,
        attributes: shaderOptions.webgl2.attributes
      }
      let destroyed = false
      const resource: WebGL2ShaderResource = {
        owner,
        backend: "webgl2",
        native,

        get destroyed() {
          return destroyed
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          context.deleteShader(native.vertex)
          context.deleteShader(native.fragment)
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
      if (pipelineOptions.depth && !depthAvailable) {
        throw new Error("WGX depth pipelines require a WebGL2 context with a depth buffer.")
      }
      if (pipelineOptions.stencil && !stencilAvailable) {
        throw new Error("WGX stencil pipelines require a WebGL2 context with a stencil buffer.")
      }
      const native = createProgram(context, { strict: true })
      if (!native) throw new Error("Failed to create WebGL2 render pipeline program.")

      for (const [name, location] of Object.entries(shader.native.attributes ?? {})) {
        context.bindAttribLocation(native, location, name)
      }

      try {
        linkProgram(context, native, {
          vertexShader   : shader.native.vertex,
          fragmentShader : shader.native.fragment,
          strict         : true
        })
      } catch (error) {
        context.deleteProgram(native)
        throw error
      }
      context.detachShader(native, shader.native.vertex)
      context.detachShader(native, shader.native.fragment)

      let destroyed = false
      const vertexArrays = new Map<string, WebGLVertexArrayObject>()
      const resource: WebGL2PipelineResource = {
        owner,
        backend: "webgl2",
        native,
        options: pipelineOptions,
        vertexArrays,

        get destroyed() {
          return destroyed
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          for (const bindGroup of [...bindGroups]) {
            if (bindGroup.pipeline === resource) bindGroup.destroy()
          }
          for (const vertexArray of vertexArrays.values()) {
            if (state.vertexArray === vertexArray) bindVertexArray(null)
            context.deleteVertexArray(vertexArray)
          }
          vertexArrays.clear()
          if (state.program === native) {
            context.useProgram(null)
            state.program = null
          }
          context.deleteProgram(native)
          pipelines.delete(resource)
        }
      }

      pipelines.add(resource)
      return resource
    },

    createTexture(textureOptions: WGXTextureOptions) {
      assertDeviceReady()
      const {
        width,
        height,
        format = "rgba8unorm",
        usage = ["texture-binding"],
        mipLevelCount = 1,
        data
      } = textureOptions

      validateTextureSize(width, height)
      if (width > capabilities.maxTextureSize || height > capabilities.maxTextureSize) {
        throw new Error("WGX texture dimensions exceed the selected backend limit.")
      }
      validateTextureDescriptor(format, usage)
      validateTextureMipLevelCount(mipLevelCount, width, height)
      if (usage.includes("storage-binding")) {
        throw new Error("WGX WebGL2 backend does not support storage textures.")
      }
      if (isDepthTextureFormat(format) && data) {
        throw new Error("WGX depth textures cannot be initialized with pixel data.")
      }
      if (data) validateTextureData(data, width, height, format)

      const native = context.createTexture()
      if (!native) throw new Error("Failed to create WebGL2 texture.")
      const textureFormat = resolveTextureFormat(context, format)
      bindTextureUnit(0, native)
      for (let level = 0; level < mipLevelCount; level++) {
        const levelSize = getTextureMipLevelSize(width, height, level)
        context.texImage2D(
          context.TEXTURE_2D,
          level,
          textureFormat.internalFormat,
          levelSize.width,
          levelSize.height,
          0,
          textureFormat.format,
          textureFormat.type,
          level === 0 ? data ?? null : null
        )
      }
      context.texParameteri(context.TEXTURE_2D, context.TEXTURE_BASE_LEVEL, 0)
      context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAX_LEVEL, mipLevelCount - 1)

      let destroyed = false
      const resource: WebGL2TextureResource = {
        owner,
        backend: "webgl2",
        native,
        id: nextBufferId++,
        width,
        height,
        format,
        usage: [...usage],
        mipLevelCount,

        get destroyed() {
          return destroyed
        },

        write(source, writeOptions = {}) {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX texture has already been destroyed.")
          if (isDepthTextureFormat(format)) {
            throw new Error("WGX depth textures do not support CPU pixel writes.")
          }
          const region = validateTextureWrite(width, height, source, writeOptions, format, mipLevelCount)
          bindTextureUnit(0, native)
          context.texSubImage2D(
            context.TEXTURE_2D,
            region.mipLevel,
            region.x,
            region.y,
            region.width,
            region.height,
            textureFormat.format,
            textureFormat.type,
            source
          )
        },

        async read(readOptions = {}) {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX texture has already been destroyed.")
          if (!usage.includes("copy-src")) {
            throw new Error("WGX texture readback requires `copy-src` usage.")
          }
          if (isDepthTextureFormat(format)) {
            throw new Error("WGX depth textures do not support readback.")
          }

          const mipLevel = readOptions.mipLevel ?? 0
          if (!Number.isInteger(mipLevel) || mipLevel < 0 || mipLevel >= mipLevelCount) {
            throw new Error("WGX texture read mip level is outside the allocated mip range.")
          }
          const levelSize = getTextureMipLevelSize(width, height, mipLevel)

          const framebuffer = context.createFramebuffer()
          if (!framebuffer) throw new Error("Failed to create WebGL2 framebuffer for texture readback.")

          const previousFramebuffer = state.framebuffer ?? null
          try {
            bindFramebuffer(framebuffer)
            context.framebufferTexture2D(
              context.FRAMEBUFFER,
              context.COLOR_ATTACHMENT0,
              context.TEXTURE_2D,
              native,
              mipLevel
            )
            if (context.checkFramebufferStatus(context.FRAMEBUFFER) !== context.FRAMEBUFFER_COMPLETE) {
              throw new Error("WGX WebGL2 texture is not readable as a framebuffer attachment.")
            }

            const bytesPerPixel = getTextureFormatBytesPerPixel(format)
            const result = new Uint8Array(levelSize.width * levelSize.height * bytesPerPixel)
            context.pixelStorei(context.PACK_ALIGNMENT, 1)
            context.readPixels(
              0, 0, levelSize.width, levelSize.height,
              textureFormat.format,
              textureFormat.type,
              result
            )
            context.pixelStorei(context.PACK_ALIGNMENT, 4)
            return result
          } finally {
            bindFramebuffer(previousFramebuffer)
            context.deleteFramebuffer(framebuffer)
          }
        },

        async generateMipmaps() {
          assertDeviceReady()
          if (destroyed) throw new Error("WGX texture has already been destroyed.")
          if (mipLevelCount <= 1) {
            throw new Error("WGX texture mipmap generation requires more than one mip level.")
          }
          bindTextureUnit(0, native)
          context.generateMipmap(context.TEXTURE_2D)
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          for (const [key, renderTarget] of [...renderTargets]) {
            if (!renderTarget.textures.includes(resource) && renderTarget.depthTexture !== resource) continue
            if (state.framebuffer === renderTarget.framebuffer) bindFramebuffer(null)
            if (renderTarget.depthStencil) context.deleteRenderbuffer(renderTarget.depthStencil)
            context.deleteFramebuffer(renderTarget.framebuffer)
            renderTargets.delete(key)
          }
          for (const [unit, texture] of [...state.textures]) {
            if (texture !== native) continue
            bindTextureUnit(unit, null)
            state.textures.delete(unit)
          }
          context.deleteTexture(native)
          textures.delete(resource)
        }
      }

      textures.add(resource)
      return resource
    },

    createSampler(samplerOptions: WGXSamplerOptions = {}) {
      assertDeviceReady()
      validateSamplerOptions(samplerOptions)
      const {
        magFilter = "linear",
        minFilter = "linear",
        mipmapFilter,
        compare,
        addressModeU = "clamp-to-edge",
        addressModeV = "clamp-to-edge"
      } = samplerOptions
      const native = context.createSampler()
      if (!native) throw new Error("Failed to create WebGL2 sampler.")

      context.samplerParameteri(native, context.TEXTURE_MAG_FILTER, resolveFilterMode(context, magFilter))
      context.samplerParameteri(native, context.TEXTURE_MIN_FILTER, resolveMinFilterMode(context, minFilter, mipmapFilter))
      if (compare !== undefined) {
        context.samplerParameteri(native, context.TEXTURE_COMPARE_MODE, context.COMPARE_REF_TO_TEXTURE)
        context.samplerParameteri(native, context.TEXTURE_COMPARE_FUNC, resolveDepthCompare(context, compare))
      } else {
        context.samplerParameteri(native, context.TEXTURE_COMPARE_MODE, context.NONE)
      }
      context.samplerParameteri(native, context.TEXTURE_WRAP_S, resolveAddressMode(context, addressModeU))
      context.samplerParameteri(native, context.TEXTURE_WRAP_T, resolveAddressMode(context, addressModeV))

      let destroyed = false
      const resource: WebGL2SamplerResource = {
        owner,
        backend: "webgl2",
        native,

        get destroyed() {
          return destroyed
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          for (const [unit, sampler] of [...state.samplers]) {
            if (sampler !== native) continue
            bindSamplerUnit(unit, null)
            state.samplers.delete(unit)
          }
          context.deleteSampler(native)
          samplers.delete(resource)
        }
      }

      samplers.add(resource)
      return resource
    },

    createBindGroup(bindGroupOptions: WGXBindGroupOptions) {
      assertDeviceReady()
      const pipeline = assertPipeline(bindGroupOptions.pipeline)
      validateBindingIndex(bindGroupOptions.index, "bind-group index")

      const usedBindings = new Set<number>()
      const native: WebGL2BindGroupResource["native"] = {
        buffers: [],
        textures: [],
        samplers: []
      }

      for (const entry of bindGroupOptions.entries) {
        validateBindingIndex(entry.binding, "binding number")
        if (usedBindings.has(entry.binding)) {
          throw new Error(`WGX binding ${entry.binding} is declared more than once in the bind group.`)
        }
        usedBindings.add(entry.binding)

        if ("buffer" in entry) {
          const buffer = assertBuffer(entry.buffer)
          if (!buffer.usage.includes("uniform")) {
            throw new Error("WGX bind-group buffer was not created with `uniform` usage.")
          }

          if (!entry.webgl2) {
            throw new Error("WGX WebGL2 uniform-buffer bindings require a `webgl2` mapping.")
          }
          const bindingPoint = entry.webgl2.bindingPoint ?? entry.binding
          validateBindingIndex(bindingPoint, "WebGL2 uniform-buffer binding point")
          if (bindingPoint >= maxUniformBufferBindings) {
            throw new Error("WGX WebGL2 uniform-buffer binding point exceeds the backend limit.")
          }

          const offset = entry.offset ?? 0
          const size = entry.size ?? buffer.size - offset
          validateUniformBufferRange(
            buffer.size,
            offset,
            size,
            capabilities.uniformBufferOffsetAlignment
          )
          if (size > capabilities.maxUniformBufferBindingSize) {
            throw new Error("WGX bind-group buffer binding exceeds the backend binding-size limit.")
          }

          const blockIndex = context.getUniformBlockIndex(pipeline.native, entry.webgl2.uniformBlock)
          if (blockIndex === context.INVALID_INDEX) {
            throw new Error(`WGX could not find WebGL2 uniform block \`${entry.webgl2.uniformBlock}\`.`)
          }
          context.uniformBlockBinding(pipeline.native, blockIndex, bindingPoint)
          native.buffers.push({ resource: buffer, bindingPoint, offset, size })
          continue
        }

        if ("texture" in entry) {
          const texture = assertTexture(entry.texture)
          if (!texture.usage.includes("texture-binding")) {
            throw new Error("WGX bind-group texture was not created with `texture-binding` usage.")
          }
          if (!entry.webgl2) {
            throw new Error("WGX WebGL2 texture bindings require a `webgl2` mapping.")
          }
          validateTextureUnit(entry.webgl2.unit)
          if (entry.webgl2.unit >= maxTextureUnits) {
            throw new Error("WGX WebGL2 texture unit exceeds the backend limit.")
          }
          const location = context.getUniformLocation(pipeline.native, entry.webgl2.uniform)
          if (!location) {
            throw new Error(`WGX could not find WebGL2 sampler uniform \`${entry.webgl2.uniform}\`.`)
          }
          native.textures.push({ resource: texture, location, unit: entry.webgl2.unit })
          continue
        }

        const sampler = assertSampler(entry.sampler)
        if (!entry.webgl2) {
          throw new Error("WGX WebGL2 sampler bindings require a `webgl2` mapping.")
        }
        validateTextureUnit(entry.webgl2.unit)
        if (entry.webgl2.unit >= maxTextureUnits) {
          throw new Error("WGX WebGL2 sampler unit exceeds the backend limit.")
        }
        native.samplers.push({ resource: sampler, unit: entry.webgl2.unit })
      }

      let destroyed = false
      const resource: WebGL2BindGroupResource = {
        owner,
        backend: "webgl2",
        pipeline,
        index: bindGroupOptions.index,
        native,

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

    createComputePipeline(_pipelineOptions: WGXComputePipelineOptions): WGXComputePipeline {
      assertDeviceReady()
      throw new Error("WGX WebGL2 backend does not support compute pipelines.")
    },

    compute(_renderCallback: (pass: WGXComputePass) => void): void {
      assertDeviceReady()
      throw new Error("WGX WebGL2 backend does not support compute passes.")
    },

    render(
      input: WGXRenderOptions | ((pass: WGXRenderPass) => void),
      callback?: (pass: WGXRenderPass) => void
    ) {
      assertDeviceReady()
      const renderOptions = typeof input === "function" ? {} : input
      const renderCallback = typeof input === "function" ? input : callback
      if (!renderCallback) throw new Error("WGX render callback is required.")
      if (renderActive) throw new Error("WGX render passes cannot be nested on the same device.")

      const renderTargets = renderOptions.targets
        ? renderOptions.targets.map(target => assertTexture(target))
        : renderOptions.target
          ? [assertTexture(renderOptions.target)]
          : null
      if (renderTargets) {
        validateRenderTargets(renderTargets, capabilities.maxColorAttachments)
      }
      const renderWidth = renderTargets?.[0]?.width ?? context.drawingBufferWidth
      const renderHeight = renderTargets?.[0]?.height ?? context.drawingBufferHeight
      const depthTarget = renderOptions.depthTarget ? assertTexture(renderOptions.depthTarget) : null
      if (depthTarget) {
        if (!renderTargets) {
          throw new Error("WGX WebGL2 depth render targets require a texture color target.")
        }
        validateDepthTarget(depthTarget, renderWidth, renderHeight)
      }
      validateRenderOptions(renderWidth, renderHeight, renderOptions)
      if (renderTargets) {
        bindFramebuffer(ensureRenderTarget(renderTargets, depthTarget).framebuffer)
      } else {
        bindFramebuffer(null)
      }
      if (renderOptions.clearDepth !== undefined && !depthAvailable && !renderTargets) {
        throw new Error("WGX depth clearing requires a WebGL2 context with a depth buffer.")
      }
      if (renderOptions.clearStencil !== undefined && !stencilAvailable && !renderTargets) {
        throw new Error("WGX stencil clearing requires a WebGL2 context with a stencil buffer.")
      }
      const viewport = renderOptions.viewport ?? [0, 0, renderWidth, renderHeight] as const
      setViewport(viewport)

      // Attachment clears must not inherit write masks or scissor state from the previous draw.
      if (renderOptions.clearColor && state.colorWriteMask !== "1111") {
        context.colorMask(true, true, true, true)
        state.colorWriteMask = "1111"
      }
      if (
        (renderOptions.clearColor || renderOptions.clearDepth !== undefined || renderOptions.clearStencil !== undefined) &&
        state.scissorTest !== false
      ) {
        context.disable(context.SCISSOR_TEST)
        state.scissorTest = false
        state.scissor = null
      }

      let clearMask = 0
      if (renderOptions.clearColor) {
        const [red, green, blue, alpha] = renderOptions.clearColor
        context.clearColor(red, green, blue, alpha)
        clearMask |= context.COLOR_BUFFER_BIT
      }
      if (renderOptions.clearDepth !== undefined) {
        if (state.depthWrite !== true) {
          context.depthMask(true)
          state.depthWrite = true
        }
        context.clearDepth(renderOptions.clearDepth)
        clearMask |= context.DEPTH_BUFFER_BIT
      }
      if (renderOptions.clearStencil !== undefined) {
        if (state.stencilWriteMask !== 0xffffffff) {
          context.stencilMask(0xffffffff)
          state.stencilWriteMask = 0xffffffff
        }
        context.clearStencil(renderOptions.clearStencil)
        clearMask |= context.STENCIL_BUFFER_BIT
      }
      if (clearMask !== 0) context.clear(clearMask)
      setScissor(renderOptions.scissor ?? null)

      let pipeline: WebGL2PipelineResource | null = null
      let passActive = true
      const vertexBindings = new Map<number, VertexBinding>()
      const boundGroups = new Map<number, WebGL2BindGroupResource>()
      let indexBinding: IndexBinding | null = null
      let stencilReference = 0

      const assertPassActive = () => {
        if (!passActive) throw new Error("WGX render pass is no longer active.")
        assertDeviceReady()
      }

      const prepareDraw = (
        vertexCount: number,
        instanceCount: number,
        firstVertex: number,
        indexed: boolean
      ) => {
        assertPassActive()
        if (!pipeline) throw new Error("WGX render pipeline must be set before drawing.")
        const layouts = pipeline.options.vertex?.buffers ?? []
        validateVertexBufferBindings(layouts, vertexBindings, vertexCount, instanceCount, firstVertex, indexed)

        bindProgram(pipeline.native)
        applyPrimitiveState(pipeline, stencilReference)
        applyFragmentState(pipeline)
        for (const bindGroup of boundGroups.values()) applyBindGroup(bindGroup)

        const keyParts = layouts.map((_layout, slot) => {
          const binding = vertexBindings.get(slot)
          return binding ? `${slot}:${binding.buffer.id}:${binding.offset}` : `${slot}:none`
        })
        keyParts.push(indexBinding ? `i:${indexBinding.buffer.id}:${indexBinding.offset}` : "i:none")
        const vertexArrayKey = keyParts.join("|")
        let vertexArray = pipeline.vertexArrays.get(vertexArrayKey)

        if (!vertexArray) {
          vertexArray = context.createVertexArray()
          if (!vertexArray) throw new Error("Failed to create WebGL2 vertex array for WGX pipeline.")
          pipeline.vertexArrays.set(vertexArrayKey, vertexArray)
          bindVertexArray(vertexArray)

          layouts.forEach((layout, slot) => {
            const binding = vertexBindings.get(slot)
            if (!binding) {
              throw new Error(`WGX vertex buffer slot ${slot} is required by the active pipeline.`)
            }
            context.bindBuffer(context.ARRAY_BUFFER, binding.buffer.native)
            for (const attribute of layout.attributes) {
              bindVertexAttribute(
                context,
                attribute,
                layout.arrayStride,
                binding.offset,
                layout.stepMode === "instance"
              )
            }
          })

          context.bindBuffer(context.ELEMENT_ARRAY_BUFFER, indexBinding?.buffer.native ?? null)
        } else {
          bindVertexArray(vertexArray)
        }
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
          if (pipeline !== nextPipeline) boundGroups.clear()
          pipeline = nextPipeline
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
        },

        setIndexBuffer(buffer, format, offset = 0) {
          assertPassActive()
          const resource = assertBuffer(buffer)
          if (!resource.usage.includes("index")) {
            throw new Error("WGX buffer was not created with `index` usage.")
          }
          validateIndexBufferOffset(resource.size, offset, format)
          indexBinding = { buffer: resource, format, offset }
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
          if (renderTargets?.length && bindGroup.native.textures.some(entry => renderTargets.includes(entry.resource as WebGL2TextureResource))) {
            throw new Error("WGX render target texture cannot be sampled in the same render pass.")
          }
          boundGroups.set(index, bindGroup)
        },

        setStencilReference(reference) {
          assertPassActive()
          validateStencilValue(reference, "stencil reference")
          stencilReference = reference
        },

        draw(vertexCount, instanceCount = 1, firstVertex = 0) {
          assertPassActive()
          validateDrawCounts(vertexCount, instanceCount, firstVertex, false)
          prepareDraw(vertexCount, instanceCount, firstVertex, false)
          const topology = pipeline!.options.primitive?.topology ?? "triangle-list"
          const mode = resolveTopology(context, topology)
          if (instanceCount > 1) {
            context.drawArraysInstanced(mode, firstVertex, vertexCount, instanceCount)
          } else {
            context.drawArrays(mode, firstVertex, vertexCount)
          }
        },

        drawIndexed(indexCount, instanceCount = 1, firstIndex = 0) {
          assertPassActive()
          if (!indexBinding) throw new Error("WGX index buffer must be set before indexed drawing.")
          validateDrawCounts(indexCount, instanceCount, firstIndex, true)
          prepareDraw(indexCount, instanceCount, 0, true)
          const primitive = pipeline!.options.primitive ?? {}
          const topology = primitive.topology ?? "triangle-list"
          validateStripIndexFormat(topology, primitive.stripIndexFormat, indexBinding.format)
          const mode = resolveTopology(context, topology)
          const format = resolveIndexFormat(context, indexBinding.format)
          validateIndexedDrawRange(indexBinding.buffer.size, indexBinding.offset, indexBinding.format, firstIndex, indexCount)
          const offset = indexBinding.offset + firstIndex * format.byteSize
          if (instanceCount > 1) {
            context.drawElementsInstanced(mode, indexCount, format.type, offset, instanceCount)
          } else {
            context.drawElements(mode, indexCount, format.type, offset)
          }
        },

        pushDebugGroup() {},

        popDebugGroup() {},

        insertDebugMarker() {}
      }

      renderActive = true
      try {
        const result = renderCallback(pass)
        if (isPromiseLike(result)) {
          throw new Error("WGX render callback must be synchronous.")
        }
      } finally {
        passActive = false
        renderActive = false
      }
    },

    submit(renderCallback: () => void) {
      assertDeviceReady()
      if (!renderCallback) throw new Error("WGX submit callback is required.")
      if (renderActive) throw new Error("WGX submit cannot be called inside a render pass.")

      const result = renderCallback()
      if (isPromiseLike(result)) {
        throw new Error("WGX submit callback must be synchronous.")
      }
    },

    pushErrorScope(_filter?: WGXErrorFilter) {
      assertDeviceReady()
    },

    async popErrorScope() {
      assertDeviceReady()
      const code = context.getError()
      if (!code || code === context.NO_ERROR) return null
      return { message: `WebGL2 error 0x${code.toString(16)}` }
    },

    invalidateState() {
      assertDeviceReady()
      state.program = undefined
      state.vertexArray = undefined
      state.framebuffer = undefined
      state.copyWriteBuffer = undefined
      state.copyReadBuffer = undefined
      state.viewport = undefined
      state.scissor = undefined
      state.scissorTest = undefined
      state.cullMode = undefined
      state.frontFace = undefined
      state.blend = undefined
      state.colorWriteMask = undefined
      state.depthTest = undefined
      state.depthWrite = undefined
      state.depthCompare = undefined
      state.stencilTest = undefined
      state.stencilFront = undefined
      state.stencilBack = undefined
      state.stencilWriteMask = undefined
      state.activeTextureUnit = undefined
      state.textures.clear()
      state.samplers.clear()
      state.uniformBuffers.clear()
      state.samplerUniforms.clear()
    },

    dispose() {
      if (deviceState === "disposed") return
      deviceState = "disposed"
      canvas.removeEventListener("webglcontextlost", handleContextLost)

      for (const bindGroup of [...bindGroups]) bindGroup.destroy()
      for (const pipeline of [...pipelines]) pipeline.destroy()
      for (const sampler of [...samplers]) sampler.destroy()
      for (const texture of [...textures]) texture.destroy()
      for (const shader of [...shaders]) shader.destroy()
      for (const buffer of [...buffers]) buffer.destroy()

      bindVertexArray(null)
      bindFramebuffer(null)
      bindCopyWriteBuffer(null)
      bindCopyReadBuffer(null)
      for (const unit of state.samplers.keys()) bindSamplerUnit(unit, null)
      for (const unit of state.textures.keys()) bindTextureUnit(unit, null)
      state.program = null
      state.uniformBuffers.clear()
      state.samplerUniforms.clear()
    }
  }

  return device
}
