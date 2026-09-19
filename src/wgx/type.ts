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
export type WGXBufferUsage = "vertex" | "index" | "uniform" | "copy-src" | "copy-dst"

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
  | "sint32"
  | "sint32x2"
  | "sint32x3"
  | "sint32x4"
  | "uint32"
  | "uint32x2"
  | "uint32x3"
  | "uint32x4"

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
 * Normalized backend capabilities exposed by a WGX device
 */
export interface WGXCapabilities {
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
  }

  /** Primitive assembly configuration */
  primitive?: {
    /** Primitive topology */
    topology?: WGXPrimitiveTopology

    /** Front-face winding */
    frontFace?: "ccw" | "cw"

    /** Face culling mode */
    cullMode?: "none" | "front" | "back"
  }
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
 * Render-pass configuration shared by both backends
 */
export interface WGXRenderOptions {
  /** Color used to clear the presentation target before drawing */
  clearColor?: readonly [number, number, number, number]

  /** Explicit viewport rectangle */
  viewport?: readonly [number, number, number, number]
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

  /** Encode and submit one presentation render pass */
  render(options: WGXRenderOptions, renderCallback: (pass: WGXRenderPass) => void): void

  /** Encode and submit one presentation render pass without options */
  render(renderCallback: (pass: WGXRenderPass) => void): void

  /** Release every resource owned by the device */
  dispose(): void
}
