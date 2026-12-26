/**
 * Rendering backends supported by WGX
 */
export type WGXBackend = "webgpu" | "webgl2"

/**
 * Backend selection strategy used while creating a WGX device
 */
export type WGXBackendPreference = "auto" | WGXBackend

/**
 * Portable buffer usage flags understood by both WGX backends
 */
export type WGXBufferUsage = "vertex" | "index" | "uniform" | "storage" | "copy-src" | "copy-dst"

/**
 * Upload hint used by the WebGL2 backend
 */
export type WGXBufferHint = "static" | "dynamic" | "stream"

/**
 * Portable vertex formats supported by the initial WGX pipeline layer
 */
export type WGXVertexFormat =
  | "float32"
  | "float32x2"
  | "float32x3"
  | "float32x4"
  | "float16"
  | "float16x2"
  | "float16x4"
  | "sint32"
  | "sint32x2"
  | "sint32x3"
  | "sint32x4"
  | "sint16"
  | "sint16x2"
  | "sint16x4"
  | "sint8"
  | "sint8x2"
  | "sint8x4"
  | "uint32"
  | "uint32x2"
  | "uint32x3"
  | "uint32x4"
  | "uint16"
  | "uint16x2"
  | "uint16x4"
  | "uint8"
  | "uint8x2"
  | "uint8x4"
  | "unorm8x2"
  | "unorm8x4"
  | "snorm8x2"
  | "snorm8x4"
  | "unorm16x2"
  | "unorm16x4"
  | "snorm16x2"
  | "snorm16x4"

/**
 * Portable primitive topologies supported by WGX render pipelines
 */
export type WGXPrimitiveTopology =
  | "point-list"
  | "line-list"
  | "line-strip"
  | "triangle-list"
  | "triangle-strip"

/**
 * Portable index formats supported by indexed drawing
 */
export type WGXIndexFormat = "uint16" | "uint32"

/**
 * Portable depth comparison functions supported by render pipelines
 */
export type WGXCompareFunction =
  | "never"
  | "less"
  | "equal"
  | "less-equal"
  | "greater"
  | "not-equal"
  | "greater-equal"
  | "always"

/**
 * Portable stencil operations supported by render pipelines
 */
export type WGXStencilOperation =
  | "keep"
  | "zero"
  | "replace"
  | "invert"
  | "increment-clamp"
  | "decrement-clamp"
  | "increment-wrap"
  | "decrement-wrap"

/**
 * Portable stencil behavior for one triangle face
 */
export interface WGXStencilFaceState {
  /**
   * Stencil comparison function
   *
   * @default always
   */
  compare?: WGXCompareFunction

  /**
   * Operation used when the stencil test fails
   *
   * @default keep
   */
  failOp?: WGXStencilOperation

  /**
   * Operation used when stencil passes and depth fails
   *
   * @default keep
   */
  depthFailOp?: WGXStencilOperation

  /**
   * Operation used when both stencil and depth pass
   *
   * @default keep
   */
  passOp?: WGXStencilOperation
}

/**
 * Portable stencil state used by a render pipeline
 */
export interface WGXStencilState {
  /** Front-facing triangle stencil behavior */
  front?: WGXStencilFaceState

  /** Back-facing triangle stencil behavior */
  back?: WGXStencilFaceState

  /**
   * Bit mask applied while reading stencil values
   *
   * @default 0xffffffff
   */
  readMask?: number

  /**
   * Bit mask applied while writing stencil values
   *
   * @default 0xffffffff
   */
  writeMask?: number
}

/**
 * Portable blend factors supported by render pipelines
 */
export type WGXBlendFactor =
  | "zero"
  | "one"
  | "src"
  | "one-minus-src"
  | "src-alpha"
  | "one-minus-src-alpha"
  | "dst"
  | "one-minus-dst"
  | "dst-alpha"
  | "one-minus-dst-alpha"
  | "src-alpha-saturated"

/**
 * Portable blend operations supported by render pipelines
 */
export type WGXBlendOperation = "add" | "subtract" | "reverse-subtract" | "min" | "max"

/**
 * One color or alpha blend component
 */
export interface WGXBlendComponent {
  /** Source blend factor */
  srcFactor: WGXBlendFactor

  /** Destination blend factor */
  dstFactor: WGXBlendFactor

  /** Blend operation applied to the source and destination */
  operation: WGXBlendOperation
}

/**
 * Portable color and alpha blending state
 */
export interface WGXBlendState {
  /** RGB blending configuration */
  color: WGXBlendComponent

  /** Alpha blending configuration */
  alpha: WGXBlendComponent
}

/**
 * Portable color channels that may be written by a render pipeline
 */
export type WGXColorWrite = "red" | "green" | "blue" | "alpha"

/**
 * Portable depth state used by a render pipeline
 */
export interface WGXDepthState {
  /**
   * Whether depth writes are enabled
   *
   * @default true
   */
  depthWriteEnabled?: boolean

  /**
   * Depth comparison function
   *
   * @default less
   */
  depthCompare?: WGXCompareFunction

  /**
   * Depth attachment format expected by the pipeline
   *
   * Must match the format of a user-supplied `depthTarget`, or the
   * backend-managed depth attachment when no target is provided.
   *
   * @default depth24plus-stencil8
   */
  format?: WGXDepthTextureFormat
}

/**
 * Runtime state of a WGX device
 */
export type WGXDeviceState = "ready" | "lost" | "disposed"

/**
 * Error categories understood by WebGPU error scopes
 */
export type WGXErrorFilter = "validation" | "out-of-memory" | "internal"

/**
 * Information reported when the active graphics device is lost
 */
export interface WGXDeviceLostInfo {
  /** Backend that reported the loss */
  readonly backend: WGXBackend

  /** Backend-specific loss reason */
  readonly reason: string

  /** Human-readable loss message */
  readonly message: string
}

/**
 * Normalized backend capabilities exposed by a WGX device
 */
export interface WGXCapabilities {
  /**
   * Depth-buffer support for portable render pipelines
   */
  readonly depth: boolean

  /**
   * Stencil-buffer support for portable render pipelines
   */
  readonly stencil: boolean

  /**
   * Compute-pipeline support
   */
  readonly compute: boolean

  /**
   * GPU timestamp-query support
   */
  readonly timestampQuery: boolean

  /**
   * Maximum supported 2D texture dimension
   */
  readonly maxTextureSize: number

  /**
   * Maximum simultaneous color attachments
   */
  readonly maxColorAttachments: number

  /**
   * Required byte alignment for uniform-buffer binding offsets
   */
  readonly uniformBufferOffsetAlignment: number

  /**
   * Required byte alignment for storage-buffer binding offsets
   *
   * Backends without compute support report `0`.
   */
  readonly storageBufferOffsetAlignment: number

  /**
   * Maximum byte size accepted for one uniform-buffer binding
   */
  readonly maxUniformBufferBindingSize: number

  /**
   * Maximum byte size accepted for one storage-buffer binding
   *
   * Backends without compute support report `0`.
   */
  readonly maxStorageBufferBindingSize: number
}

/**
 * Configuration options for creating a WGX device
 */
export interface CreateWGXOptions {
  /**
   * Canvas used as the presentation surface
   */
  canvas: HTMLCanvasElement

  /**
   * Preferred graphics backend
   *
   * `auto` tries WebGPU first and falls back to WebGL2.
   *
   * @default auto
   */
  backend?: WGXBackendPreference

  /**
   * Preferred GPU power profile
   */
  powerPreference?: WebGLPowerPreference

  /**
   * Additional WebGL2 context attributes used by the fallback backend
   */
  webgl2?: Omit<WebGLContextAttributes, "powerPreference">

  /**
   * WebGPU presentation options
   */
  webgpu?: {
    /** Canvas compositing mode */
    alphaMode?: "opaque" | "premultiplied"
  }
}

/**
 * Configuration options for creating a portable GPU buffer
 */
export interface WGXBufferOptions {
  /**
   * Initial buffer contents
   */
  data?: BufferSource

  /**
   * Buffer size in bytes when no initial data is provided
   */
  size?: number

  /**
   * Intended buffer usages
   */
  usage: readonly WGXBufferUsage[]

  /**
   * WebGL2 upload hint
   *
   * @default static
   */
  hint?: WGXBufferHint

  /**
   * Optional debug label shown in GPU validation errors and debug tooling
   *
   * Passed through to the native backend when supported (WebGPU). Ignored
   * by the WebGL2 backend.
   */
  label?: string
}

/**
 * Portable GPU buffer owned by one WGX device
 */
export interface WGXBuffer {
  /**
   * Backend that created the resource
   */
  readonly backend: WGXBackend

  /**
   * Allocated byte length
   */
  readonly size: number

  /**
   * Declared usage flags
   */
  readonly usage: readonly WGXBufferUsage[]

  /**
   * Native backend resource
   */
  readonly native: unknown

  /**
   * Whether the resource has already been destroyed
   */
  readonly destroyed: boolean

  /**
   * Update buffer contents without recreating the resource
   */
  write(data: BufferSource, offset?: number): void

  /**
   * Read back the full buffer contents
   *
   * Requires the buffer to be created with `copy-src` usage. Resolves with
   * an independent copy of the buffer data once the backend finishes any
   * pending writes.
   */
  read(): Promise<ArrayBuffer>

  /**
   * Release the native buffer
   */
  destroy(): void
}

/**
 * Backend-specific shader sources used by one portable shader resource
 */
export interface WGXShaderOptions {
  /**
   * WGSL source used by the WebGPU backend
   */
  webgpu?: string

  /**
   * GLSL ES 3.00 sources used by the WebGL2 backend
   */
  webgl2?: {
    /** Vertex shader source */
    vertex: string

    /** Fragment shader source */
    fragment: string

    /** Optional stable attribute locations */
    attributes?: Record<string, number>
  }

  /**
   * Optional debug label shown in GPU validation errors and debug tooling
   *
   * Passed through to the native backend when supported (WebGPU). Ignored
   * by the WebGL2 backend.
   */
  label?: string
}

/**
 * Portable shader resource owned by one WGX device
 */
export interface WGXShader {
  /** Backend that created the resource */
  readonly backend: WGXBackend

  /** Native backend shader representation */
  readonly native: unknown

  /** Whether the resource has already been destroyed */
  readonly destroyed: boolean

  /** Release backend resources owned by the shader */
  destroy(): void
}

/**
 * Vertex attribute descriptor used by a portable render pipeline
 */
export interface WGXVertexAttribute {
  /** Shader attribute location */
  shaderLocation: number

  /** Byte offset inside one vertex record */
  offset: number

  /** Portable attribute format */
  format: WGXVertexFormat
}

/**
 * Vertex buffer layout used by a portable render pipeline
 */
export interface WGXVertexBufferLayout {
  /** Byte distance between consecutive vertex records */
  arrayStride: number

  /** Whether the buffer advances per vertex or per instance */
  stepMode?: "vertex" | "instance"

  /** Attributes read from this vertex buffer slot */
  attributes: readonly WGXVertexAttribute[]
}

/**
 * Configuration options for creating a portable render pipeline
 */
export interface WGXRenderPipelineOptions {
  /** Shader resource used by the pipeline */
  shader: WGXShader

  /** Vertex-stage configuration */
  vertex?: {
    /** WebGPU vertex entry point */
    entryPoint?: string

    /** Vertex buffer layouts indexed by slot */
    buffers?: readonly WGXVertexBufferLayout[]
  }

  /** Fragment-stage configuration */
  fragment?: {
    /** WebGPU fragment entry point */
    entryPoint?: string

    /**
     * Color attachment format expected by the fragment stage
     *
     * Use `canvas` for presentation passes or a portable texture format for
     * offscreen texture targets.
     *
     * @default canvas
     */
    targetFormat?: "canvas" | WGXTextureFormat

    /**
     * Color attachment formats expected by the fragment stage
     *
     * Provides one entry per render target for multiple-render-target
     * pipelines. `canvas` is only valid as the single entry. Mutually
     * exclusive with `targetFormat`.
     */
    targetFormats?: readonly ("canvas" | WGXTextureFormat)[]

    /** Optional color and alpha blending state */
    blend?: WGXBlendState

    /** Color channels written by the pipeline */
    writeMask?: readonly WGXColorWrite[]
  }

  /** Optional depth-test configuration */
  depth?: WGXDepthState

  /** Optional stencil-test configuration */
  stencil?: WGXStencilState

  /** Primitive assembly configuration */
  primitive?: {
    /** Primitive topology */
    topology?: WGXPrimitiveTopology

    /**
     * Index format used by indexed line-strip or triangle-strip draws
     *
     * WebGPU requires strip index formats to be fixed while creating the
     * render pipeline. WGX validates the bound index buffer against this
     * value on both backends so strip drawing has the same contract.
     */
    stripIndexFormat?: WGXIndexFormat

    /** Front-face winding */
    frontFace?: "ccw" | "cw"

    /** Face culling mode */
    cullMode?: "none" | "front" | "back"
  }

  /**
   * Optional debug label shown in GPU validation errors and debug tooling
   *
   * Passed through to the native backend when supported (WebGPU). Ignored
   * by the WebGL2 backend.
   */
  label?: string
}

/**
 * Portable render pipeline owned by one WGX device
 */
export interface WGXRenderPipeline {
  /** Backend that created the resource */
  readonly backend: WGXBackend

  /** Native backend pipeline or linked WebGL2 program */
  readonly native: unknown

  /** Whether the resource has already been destroyed */
  readonly destroyed: boolean

  /** Release resources owned by the pipeline */
  destroy(): void
}

/**
 * Configuration options for creating a portable compute pipeline
 */
export interface WGXComputePipelineOptions {
  /** Shader resource used by the pipeline */
  shader: WGXShader

  /**
   * WGSL compute entry point
   *
   * @default computeMain
   */
  entryPoint?: string

  /**
   * Optional debug label shown in GPU validation errors and debug tooling
   *
   * Passed through to the native backend when supported (WebGPU). Ignored
   * by the WebGL2 backend.
   */
  label?: string
}

/**
 * Portable compute pipeline owned by one WGX device
 */
export interface WGXComputePipeline {
  /** Backend that created the resource */
  readonly backend: WGXBackend

  /** Native backend pipeline */
  readonly native: unknown

  /** Whether the resource has already been destroyed */
  readonly destroyed: boolean

  /** Release resources owned by the pipeline */
  destroy(): void
}

/**
 * Portable compute-pass commands
 */
export interface WGXComputePass {
  /** Set the active compute pipeline */
  setPipeline(pipeline: WGXComputePipeline): void

  /** Bind shader resources for the active compute pipeline */
  setBindGroup(index: number, bindGroup: WGXBindGroup): void

  /**
   * Dispatch compute workgroups
   *
   * @param x - Workgroups along the X dimension
   * @param y - Workgroups along the Y dimension (default: 1)
   * @param z - Workgroups along the Z dimension (default: 1)
   */
  dispatchWorkgroups(x: number, y?: number, z?: number): void
}

/**
 * Portable texture formats supported by WGX texture render targets and sampling
 */
export type WGXTextureFormat =
  | "rgba8unorm"
  | "rgba8unorm-srgb"
  | "rg8unorm"
  | "r8unorm"
  | "depth24plus"
  | "depth32float"
  | "depth24plus-stencil8"

/**
 * Depth and depth-stencil formats usable as render-pass attachments
 */
export type WGXDepthTextureFormat = "depth24plus" | "depth32float" | "depth24plus-stencil8"

/**
 * Portable texture usage flags understood by both WGX backends
 */
export type WGXTextureUsage = "texture-binding" | "storage-binding" | "render-attachment" | "copy-src" | "copy-dst"

/**
 * Unsigned-byte pixel arrays accepted by portable texture uploads
 */
export type WGXTextureData = Uint8Array | Uint8ClampedArray

/**
 * Portable sampler filtering modes
 */
export type WGXFilterMode = "nearest" | "linear"

/**
 * Portable sampler address modes
 */
export type WGXAddressMode = "clamp-to-edge" | "repeat" | "mirror-repeat"

/**
 * Configuration options for creating a portable 2D texture
 */
export interface WGXTextureOptions {
  /** Texture width in pixels */
  width: number

  /** Texture height in pixels */
  height: number

  /**
   * Texture pixel format
   *
   * @default rgba8unorm
   */
  format?: WGXTextureFormat

  /**
   * Intended texture usages
   *
   * @default ["texture-binding"]
   */
  usage?: readonly WGXTextureUsage[]

  /**
   * Number of mip levels allocated for the texture
   *
   * Each level halves the previous level's dimensions (clamped to one pixel).
   * Level zero is fully populated by `data`; higher levels are uploaded
   * through `write` with an explicit `mipLevel`, or generated on the GPU.
   *
   * @default 1
   */
  mipLevelCount?: number

  /** Optional initial pixel data in the declared format */
  data?: WGXTextureData

  /**
   * Optional debug label shown in GPU validation errors and debug tooling
   *
   * Passed through to the native backend when supported (WebGPU). Ignored
   * by the WebGL2 backend.
   */
  label?: string
}

/**
 * Region used while updating a portable texture
 */
export interface WGXTextureWriteOptions {
  /** Horizontal destination offset */
  x?: number

  /** Vertical destination offset */
  y?: number

  /** Updated region width */
  width?: number

  /** Updated region height */
  height?: number

  /**
   * Mip level receiving the update
   *
   * @default 0
   */
  mipLevel?: number
}

/**
 * Portable 2D texture owned by one WGX device
 */
export interface WGXTexture {
  /** Backend that created the resource */
  readonly backend: WGXBackend

  /** Texture width in pixels */
  readonly width: number

  /** Texture height in pixels */
  readonly height: number

  /** Portable pixel format */
  readonly format: WGXTextureFormat

  /** Declared usage flags */
  readonly usage: readonly WGXTextureUsage[]

  /** Number of allocated mip levels */
  readonly mipLevelCount: number

  /** Native backend resource */
  readonly native: unknown

  /** Whether the resource has already been destroyed */
  readonly destroyed: boolean

  /** Update a complete or partial texture region */
  write(data: WGXTextureData, options?: WGXTextureWriteOptions): void

  /**
   * Read back texture contents
   *
   * Requires the texture to be created with `copy-src` usage. Resolves with
   * tightly packed pixel data in the declared format once pending writes
   * have completed.
   *
   * @param options.mipLevel - Mip level to read back (default: 0)
   */
  read(options?: { mipLevel?: number }): Promise<Uint8Array>

  /**
   * Generate mip levels below level zero from the base image
   *
   * Requires the texture to be created with more than one mip level.
   * The WebGL2 backend uses the GPU `generateMipmap` path; the WebGPU
   * backend performs a CPU-side box downsample through texture readback
   * and therefore additionally requires `copy-src` usage.
   */
  generateMipmaps(): Promise<void>

  /** Release the native texture */
  destroy(): void
}

/**
 * Configuration options for creating a portable sampler
 */
export interface WGXSamplerOptions {
  /**
   * Magnification filtering mode
   *
   * @default linear
   */
  magFilter?: WGXFilterMode

  /**
   * Minification filtering mode
   *
   * @default linear
   */
  minFilter?: WGXFilterMode

  /**
   * Mipmap filtering mode applied between minification levels
   *
   * Only relevant for textures created with more than one mip level.
   *
   * @default nearest
   */
  mipmapFilter?: WGXFilterMode

  /**
   * Depth comparison function enabling comparison sampling
   *
   * When set, the sampler returns the result of comparing the texture's
   * depth value against the shader-provided reference value instead of the
   * raw texel. Used for shadow-map sampling. Requires a depth texture.
   */
  compare?: WGXCompareFunction

  /**
   * Horizontal address mode
   *
   * @default clamp-to-edge
   */
  addressModeU?: WGXAddressMode

  /**
   * Vertical address mode
   *
   * @default clamp-to-edge
   */
  addressModeV?: WGXAddressMode

  /**
   * Optional debug label shown in GPU validation errors and debug tooling
   *
   * Passed through to the native backend when supported (WebGPU). Ignored
   * by the WebGL2 backend.
   */
  label?: string
}

/**
 * Portable texture sampler owned by one WGX device
 */
export interface WGXSampler {
  /** Backend that created the resource */
  readonly backend: WGXBackend

  /** Native backend resource */
  readonly native: unknown

  /** Whether the resource has already been destroyed */
  readonly destroyed: boolean

  /** Release the native sampler */
  destroy(): void
}

/**
 * Uniform-buffer entry used by a portable bind group
 */
export interface WGXBufferBindingEntry {
  /** Shader binding number */
  binding: number

  /** Uniform buffer resource */
  buffer: WGXBuffer

  /** Byte offset inside the buffer */
  offset?: number

  /** Bound byte range */
  size?: number

  /** Optional WebGL2 mapping for the uniform block */
  webgl2?: {
    /** GLSL uniform-block name */
    uniformBlock: string

    /**
     * WebGL2 uniform-buffer binding point
     *
     * @default binding
     */
    bindingPoint?: number
  }
}

/**
 * Sampled-texture entry used by a portable bind group
 */
export interface WGXTextureBindingEntry {
  /** Shader binding number */
  binding: number

  /** Sampled texture resource */
  texture: WGXTexture

  /** Optional WebGL2 mapping for the sampler uniform */
  webgl2?: {
    /** GLSL sampler uniform name */
    uniform: string

    /** WebGL2 texture unit */
    unit: number
  }
}

/**
 * Sampler entry used by a portable bind group
 */
export interface WGXSamplerBindingEntry {
  /** Shader binding number */
  binding: number

  /** Sampler resource */
  sampler: WGXSampler

  /** Optional WebGL2 mapping for the sampler object */
  webgl2?: {
    /** WebGL2 texture unit paired with the sampled texture */
    unit: number
  }
}

/**
 * Resource entries supported by portable bind groups
 */
export type WGXBindGroupEntry = WGXBufferBindingEntry | WGXTextureBindingEntry | WGXSamplerBindingEntry

/**
 * Configuration options for creating a portable bind group
 */
export interface WGXBindGroupOptions {
  /** Render or compute pipeline whose binding layout is used */
  pipeline: WGXRenderPipeline | WGXComputePipeline

  /** Bind-group index used by the shader */
  index: number

  /** Resources assigned to shader bindings */
  entries: readonly WGXBindGroupEntry[]

  /**
   * Optional debug label shown in GPU validation errors and debug tooling
   *
   * Passed through to the native backend when supported (WebGPU). Ignored
   * by the WebGL2 backend.
   */
  label?: string
}

/**
 * Portable bind group owned by one WGX device and render pipeline
 */
export interface WGXBindGroup {
  /** Backend that created the resource */
  readonly backend: WGXBackend

  /** Bind-group index used by the shader */
  readonly index: number

  /** Native backend representation */
  readonly native: unknown

  /** Whether the resource has already been destroyed */
  readonly destroyed: boolean

  /** Release the bind-group resource */
  destroy(): void
}

/**
 * Render-pass configuration shared by both backends
 */
export interface WGXRenderOptions {
  /**
   * Optional texture used as the color render target
   *
   * The texture must include `render-attachment` usage. When omitted, the
   * device renders to its presentation canvas. Mutually exclusive with
   * `targets`.
   */
  target?: WGXTexture

  /**
   * Optional textures used as multiple color render targets
   *
   * Every texture must include `render-attachment` usage, share the same
   * dimensions, and appear at most once. `clearColor` is applied to every
   * attachment. Mutually exclusive with `target`.
   */
  targets?: readonly WGXTexture[]

  /**
   * Optional depth or depth-stencil texture used as the depth attachment
   *
   * Must use a depth texture format, include `render-attachment` usage,
   * and match the color target dimensions. When omitted, the device uses
   * its managed depth attachment.
   */
  depthTarget?: WGXTexture

  /** Color used to clear the active render target before drawing */
  clearColor?: readonly [number, number, number, number]

  /** Optional depth value used to clear the active depth attachment */
  clearDepth?: number

  /** Optional stencil value used to clear the active stencil attachment */
  clearStencil?: number

  /** Explicit viewport rectangle */
  viewport?: readonly [number, number, number, number]

  /** Optional scissor rectangle applied after attachment clears */
  scissor?: readonly [number, number, number, number]
}

/**
 * Portable render-pass commands
 */
export interface WGXRenderPass {
  /** Set the active render pipeline */
  setPipeline(pipeline: WGXRenderPipeline): void

  /** Bind a vertex buffer to a pipeline slot */
  setVertexBuffer(slot: number, buffer: WGXBuffer, offset?: number): void

  /** Bind an index buffer */
  setIndexBuffer(buffer: WGXBuffer, format: WGXIndexFormat, offset?: number): void

  /** Bind shader resources for the active render pipeline */
  setBindGroup(index: number, bindGroup: WGXBindGroup): void

  /** Set the dynamic stencil reference used by subsequent draws */
  setStencilReference(reference: number): void

  /** Issue a non-indexed draw call */
  draw(vertexCount: number, instanceCount?: number, firstVertex?: number): void

  /** Issue an indexed draw call */
  drawIndexed(indexCount: number, instanceCount?: number, firstIndex?: number): void
}

/**
 * Backend-neutral graphics device returned by `createWGX`
 */
export interface WGXDevice {
  /** Selected rendering backend */
  readonly backend: WGXBackend

  /** Canvas used for presentation */
  readonly canvas: HTMLCanvasElement

  /** Current device lifecycle state */
  readonly state: WGXDeviceState

  /** Resolves if the underlying graphics device or context is lost */
  readonly lost: Promise<WGXDeviceLostInfo>

  /** Normalized backend capabilities */
  readonly capabilities: WGXCapabilities

  /** Native WebGPU device or WebGL2 rendering context */
  readonly native: unknown

  /** Create and track a portable GPU buffer */
  createBuffer(options: WGXBufferOptions): WGXBuffer

  /** Create and track a backend shader resource */
  createShader(options: WGXShaderOptions): WGXShader

  /** Create and track a portable render pipeline */
  createRenderPipeline(options: WGXRenderPipelineOptions): WGXRenderPipeline

  /** Create and track a portable 2D texture */
  createTexture(options: WGXTextureOptions): WGXTexture

  /** Create and track a portable texture sampler */
  createSampler(options?: WGXSamplerOptions): WGXSampler

  /** Create and track a portable shader-resource bind group */
  createBindGroup(options: WGXBindGroupOptions): WGXBindGroup

  /** Create and track a portable compute pipeline */
  createComputePipeline(options: WGXComputePipelineOptions): WGXComputePipeline

  /** Encode and submit one compute pass */
  compute(renderCallback: (pass: WGXComputePass) => void): void

  /** Encode and submit one canvas or texture render pass */
  render(options: WGXRenderOptions, renderCallback: (pass: WGXRenderPass) => void): void

  /** Encode and submit one canvas render pass without options */
  render(renderCallback: (pass: WGXRenderPass) => void): void

  /**
   * Encode multiple render and compute passes and submit them together
   *
   * On WebGPU every pass encoded inside the callback shares one queue
   * submission, matching the wgpu encode-then-submit model. WebGL2 has no
   * command-buffer concept, so passes still execute immediately and `submit`
   * only provides the same synchronous batching call shape.
   */
  submit(renderCallback: () => void): void

  /**
   * Push an error scope for capturing backend validation errors
   *
   * On WebGPU this maps to `GPUDevice.pushErrorScope`. On WebGL2 error
   * scopes do not exist, so this is a validated no-op and `popErrorScope`
   * drains pending `gl.getError()` flags instead.
   */
  pushErrorScope(filter?: WGXErrorFilter): void

  /**
   * Pop the innermost error scope and resolve with the first captured error
   *
   * Resolves with `null` when no error was captured. On WebGL2 this consumes
   * pending GL error flags and reports the first one as a message.
   */
  popErrorScope(): Promise<{ message: string } | null>

  /** Invalidate cached native state after direct backend API mutations */
  invalidateState(): void

  /** Release every resource owned by the device */
  dispose(): void
}
