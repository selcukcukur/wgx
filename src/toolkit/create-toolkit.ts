import { createBuffer } from "../buffer/create-buffer"
import { canvasContext, type CanvasContextOptions } from "../context/canvas-context"
import {
  createFramebuffer,
  deleteFramebuffer,
  withFramebuffer,
  type FramebufferOptions,
  type FramebufferResource
} from "../framebuffer"
import {
  createProgramFromSources,
  type ProgramSourceOptions
} from "../program/create-program-from-sources"
import { clear, type ClearOptions } from "../render/clear"
import { draw, type DrawOptions } from "../render/draw"
import { setViewport } from "../render/set-viewport"
import { createTexture2D, type TextureOptions } from "../texture/create-texture"
import {
  createVertexArray,
  deleteVertexArray,
  type VertexArrayOptions,
  type VertexAttributeDescriptor
} from "../vertex-array"
import { withVertexArray } from "../vertex-array/with-vertex-array"

/**

 * * Configuration options shared by toolkit resource creators

 */
export interface ToolkitResourceOptions {
  /**
   * Buffer usage hint
   *
   * @default STATIC_DRAW
   */
  usage?: number
}

/**

 * * Vertex attribute data used while creating a toolkit mesh

 */
export interface MeshAttributeOptions extends Omit<VertexAttributeDescriptor, "buffer"> {
  /**
   * Typed data uploaded to the attribute buffer
   */
  data: BufferSource

  /**

   * Buffer usage hint (default: `STATIC_DRAW`)

   */
  usage?: number
}

/**

 * * Configuration options for creating a drawable mesh

 */
export interface MeshOptions {
  /**
   * Vertex attributes and their source data
   */
  attributes: MeshAttributeOptions[]

  /**

   * Number of vertices or indices to draw

   */
  count: number

  /**

   * Optional index data

   */
  indices?: BufferSource

  /**

   * Index type used by draw calls

   */
  indexType?: number

  /**

   * Index buffer usage hint (default: `STATIC_DRAW`)

   */
  indexUsage?: number
}

/**

 * * Drawable mesh resources created by the toolkit

 */
export interface MeshResource {
  /**
   * Configured vertex array object
   */
  vertexArray: WebGLVertexArrayObject

  /**

   * Vertex buffers owned by the mesh

   */
  vertexBuffers: WebGLBuffer[]

  /**

   * Optional index buffer owned by the mesh

   */
  indexBuffer: WebGLBuffer | null

  /**

   * Number of vertices or indices to draw

   */
  count: number

  /**

   * Optional index type for indexed drawing

   */
  indexType?: number
}

/**

 * * High-level WebGL2 toolkit with automatic resource tracking

 */
export interface WebGL2Toolkit {
  /**
   * Target WebGL2 rendering context
   */
  readonly context: WebGL2RenderingContext

  /**

   * Create and track an array buffer

   */
  createVertexBuffer(data: BufferSource, options?: ToolkitResourceOptions): WebGLBuffer

  /**

   * Create and track an element array buffer

   */
  createIndexBuffer(data: BufferSource, options?: ToolkitResourceOptions): WebGLBuffer

  /**

   * Compile, link, and track a shader program

   */
  createProgram(options: ProgramSourceOptions): WebGLProgram

  /**

   * Create and track a 2D texture

   */
  createTexture(image: TexImageSource | null, options?: TextureOptions): WebGLTexture

  /**

   * Create and track a texture-backed framebuffer

   */
  createFramebuffer(options: FramebufferOptions): FramebufferResource

  /**

   * Create and track a vertex array object

   */
  createVertexArray(options: VertexArrayOptions): WebGLVertexArrayObject

  /**

   * Create buffers and a vertex array as one drawable mesh

   */
  createMesh(options: MeshOptions): MeshResource

  /**

   * Clear selected framebuffer attachments

   */
  clear(options?: ClearOptions): void

  /**

   * Issue an array, indexed, or instanced draw call

   */
  draw(options: DrawOptions): void

  /**

   * Bind and draw a toolkit mesh

   */
  drawMesh(mesh: MeshResource, options?: Omit<DrawOptions, "count" | "type">): void

  /**

   * Set the viewport using drawing-buffer or explicit dimensions

   */
  setViewport(width?: number, height?: number): void

  /**

   * Execute a scoped framebuffer render pass

   */
  withFramebuffer<T>(resource: FramebufferResource | null, renderCallback: () => T): T

  /**

   * Execute work with a scoped vertex array binding

   */
  withVertexArray<T>(vertexArray: WebGLVertexArrayObject | null, renderCallback: () => T): T

  /**

   * Delete every resource created by this toolkit

   */
  dispose(): void
}

/**
 * Create a high-level toolkit for an existing WebGL2 context
 *
 * **Parameters**
 * - `context` – Target WebGL2 rendering context
 *
 * **Notes**
 * - Resource creators always use strict mode and return valid resources
 * - Every created resource is tracked and released by `dispose`
 * - Low-level helpers remain available for manual resource ownership
 *
 * **Usage**
 * ```ts
 * const toolkit = createToolkit(context)
 * const positionBuffer = toolkit.createVertexBuffer(positions)
 * const indexBuffer = toolkit.createIndexBuffer(indices)
 * const program = toolkit.createProgram({
 *   vertex: vertexSource,
 *   fragment: fragmentSource
 * })
 *
 * toolkit.clear({ color: [0, 0, 0, 1], depth: 1 })
 * toolkit.draw({
 *   mode: context.TRIANGLES,
 *   count: indices.length,
 *   type: context.UNSIGNED_SHORT
 * })
 * toolkit.dispose()
 * ```
 */
export function createToolkit(context: WebGL2RenderingContext): WebGL2Toolkit {
  const buffers = new Set<WebGLBuffer>()
  const programs = new Set<WebGLProgram>()
  const textures = new Set<WebGLTexture>()
  const framebuffers = new Set<FramebufferResource>()
  const vertexArrays = new Set<WebGLVertexArrayObject>()

  // Convert nullable results into a strict contract and track ownership
  const trackResource = <T>(resources: Set<T>, resource: T | null, message: string): T => {
    if (!resource) throw new Error(message)
    resources.add(resource)
    return resource
  }

  return {
    context,

    createVertexBuffer(data, options = {}) {
      return trackResource(
        buffers,
        createBuffer(context, {
          target : context.ARRAY_BUFFER,
          data,
          usage  : options.usage,
          strict : true
        }),
        "Failed to create vertex buffer."
      )
    },

    createIndexBuffer(data, options = {}) {
      return trackResource(
        buffers,
        createBuffer(context, {
          target : context.ELEMENT_ARRAY_BUFFER,
          data,
          usage  : options.usage,
          strict : true
        }),
        "Failed to create index buffer."
      )
    },

    createProgram(options) {
      return trackResource(
        programs,
        createProgramFromSources(context, { ...options, strict: true }),
        "Failed to create shader program."
      )
    },

    createTexture(image, options = {}) {
      return trackResource(
        textures,
        createTexture2D(context, image, { ...options, strict: true }),
        "Failed to create texture."
      )
    },

    createFramebuffer(options) {
      return trackResource(
        framebuffers,
        createFramebuffer(context, { ...options, strict: true }),
        "Failed to create framebuffer."
      )
    },

    createVertexArray(options) {
      return trackResource(
        vertexArrays,
        createVertexArray(context, { ...options, strict: true }),
        "Failed to create vertex array."
      )
    },

    createMesh(options) {
      const { attributes, count, indices, indexType, indexUsage } = options
      const vertexBuffers = attributes.map(attribute => {
        return this.createVertexBuffer(attribute.data, { usage: attribute.usage })
      })
      const indexBuffer = indices
        ? this.createIndexBuffer(indices, { usage: indexUsage })
        : null
      const vertexArray = this.createVertexArray({
        attributes: attributes.map((attribute, index) => {
          const { data, usage, ...descriptor } = attribute
          return { ...descriptor, buffer: vertexBuffers[index]! }
        }),
        indexBuffer: indexBuffer ?? undefined
      })

      return { vertexArray, vertexBuffers, indexBuffer, count, indexType }
    },

    clear(options) {
      clear(context, options)
    },

    draw(options) {
      draw(context, options)
    },

    drawMesh(mesh, options = { mode: context.TRIANGLES }) {
      withVertexArray(context, mesh.vertexArray, () => {
        draw(context, {
          ...options,
          count : mesh.count,
          type  : mesh.indexType
        })
      })
    },

    setViewport(width, height) {
      setViewport(context, width, height)
    },

    withFramebuffer(resource, renderCallback) {
      return withFramebuffer(context, resource, renderCallback)
    },

    withVertexArray(vertexArray, renderCallback) {
      return withVertexArray(context, vertexArray, renderCallback)
    },

    dispose() {
      // Delete composite resources before their dependent textures
      for (const framebuffer of framebuffers) {
        deleteFramebuffer(context, framebuffer)
        textures.delete(framebuffer.texture)
      }
      for (const vertexArray of vertexArrays) deleteVertexArray(context, vertexArray)
      for (const program of programs) context.deleteProgram(program)
      for (const texture of textures) context.deleteTexture(texture)
      for (const buffer of buffers) context.deleteBuffer(buffer)

      framebuffers.clear()
      vertexArrays.clear()
      programs.clear()
      textures.clear()
      buffers.clear()
    }
  }
}

/**
 * Create a WebGL2 context and high-level toolkit from a canvas
 *
 * **Parameters**
 * - `canvas` – Target canvas element
 * - `options` – Standard WebGL2 context attributes
 *
 * **Usage**
 * ```ts
 * const toolkit = createToolkitFromCanvas(canvas, {
 *   antialias: true,
 *   powerPreference: "high-performance"
 * })
 * ```
 */
export function createToolkitFromCanvas(
  canvas: HTMLCanvasElement,
  options: CanvasContextOptions = {}
): WebGL2Toolkit | null {
  const context = canvasContext(canvas, options)
  return context ? createToolkit(context) : null
}
