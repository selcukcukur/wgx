import { createProgram } from "../program/create-program"
import { linkProgram } from "../program/link-program"
import { compileShader } from "../shader/compile-shader"
import {
  validateBufferOptions,
  validateBufferWrite,
  validateIndexBufferOffset,
  validateVertexBufferLayouts,
  validateVertexBufferOffset
} from "./internal"
import type {
  CreateWGXOptions,
  WGXBuffer,
  WGXBufferHint,
  WGXBufferOptions,
  WGXCapabilities,
  WGXDevice,
  WGXIndexFormat,
  WGXPrimitiveTopology,
  WGXRenderOptions,
  WGXRenderPass,
  WGXRenderPipeline,
  WGXRenderPipelineOptions,
  WGXShader,
  WGXShaderOptions,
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

interface VertexBinding {
  buffer: WebGL2BufferResource
  offset: number
}

interface IndexBinding extends VertexBinding {
  format: WGXIndexFormat
}

interface WebGL2State {
  program: WebGLProgram | null
  vertexArray: WebGLVertexArrayObject | null
  copyWriteBuffer: WebGLBuffer | null
  viewport: readonly [number, number, number, number] | null
  cullMode: "none" | "front" | "back" | null
  frontFace: "ccw" | "cw" | null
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
): { size: number; type: number; integer: boolean } {
  const integer = format.startsWith("sint") || format.startsWith("uint")
  const size = format.endsWith("x2") ? 2 : format.endsWith("x3") ? 3 : format.endsWith("x4") ? 4 : 1
  const type = format.startsWith("sint")
    ? context.INT
    : format.startsWith("uint")
      ? context.UNSIGNED_INT
      : context.FLOAT

  return { size, type, integer }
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
      false,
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
  const state: WebGL2State = {
    program         : null,
    vertexArray     : null,
    copyWriteBuffer : null,
    viewport        : null,
    cullMode        : null,
    frontFace       : null
  }
  const buffers = new Set<WebGL2BufferResource>()
  const shaders = new Set<WebGL2ShaderResource>()
  const pipelines = new Set<WebGL2PipelineResource>()
  let nextBufferId = 1
  let disposed = false

  const maxTextureSize = context.getParameter(context.MAX_TEXTURE_SIZE) as number
  const maxColorAttachments = context.getParameter(context.MAX_COLOR_ATTACHMENTS) as number
  const capabilities: WGXCapabilities = {
    compute             : false,
    timestampQuery      : typeof context.getExtension === "function" && Boolean(context.getExtension("EXT_disjoint_timer_query_webgl2")),
    maxTextureSize      : Number(maxTextureSize) || 0,
    maxColorAttachments : Number(maxColorAttachments) || 0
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

  const assertPipeline = (pipeline: WGXRenderPipeline): WebGL2PipelineResource => {
    const resource = pipeline as WebGL2PipelineResource
    if (resource.owner !== owner || resource.backend !== "webgl2") {
      throw new Error("WGX render pipeline belongs to a different device or backend.")
    }
    if (resource.destroyed) throw new Error("WGX render pipeline has already been destroyed.")
    return resource
  }

  const bindCopyWriteBuffer = (buffer: WebGLBuffer | null) => {
    if (state.copyWriteBuffer === buffer) return
    context.bindBuffer(context.COPY_WRITE_BUFFER, buffer)
    state.copyWriteBuffer = buffer
  }

  const bindProgram = (program: WebGLProgram) => {
    if (state.program === program) return
    context.useProgram(program)
    state.program = program
  }

  const applyPrimitiveState = (pipeline: WebGL2PipelineResource) => {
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

  const device: WGXDevice = {
    backend: "webgl2",
    canvas,
    capabilities,
    native: context,

    createBuffer(bufferOptions: WGXBufferOptions) {
      if (disposed) throw new Error("WGX device has already been disposed.")
      const { data, size, usage, hint = "static" } = bufferOptions
      const byteLength = validateBufferOptions(data, size, usage)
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
          if (destroyed) throw new Error("WGX buffer has already been destroyed.")
          validateBufferWrite(byteLength, source, offset)
          bindCopyWriteBuffer(native)
          context.bufferSubData(context.COPY_WRITE_BUFFER, offset, source)
        },

        destroy() {
          if (destroyed) return
          destroyed = true
          if (state.copyWriteBuffer === native) state.copyWriteBuffer = null
          context.deleteBuffer(native)
          buffers.delete(resource)
        }
      }

      buffers.add(resource)
      return resource
    },

    createShader(shaderOptions: WGXShaderOptions) {
      if (disposed) throw new Error("WGX device has already been disposed.")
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
      if (disposed) throw new Error("WGX device has already been disposed.")
      const shader = assertShader(pipelineOptions.shader)
      validateVertexBufferLayouts(pipelineOptions.vertex?.buffers ?? [])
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

    render(
      input: WGXRenderOptions | ((pass: WGXRenderPass) => void),
      callback?: (pass: WGXRenderPass) => void
    ) {
      if (disposed) throw new Error("WGX device has already been disposed.")
      const renderOptions = typeof input === "function" ? {} : input
      const renderCallback = typeof input === "function" ? input : callback
      if (!renderCallback) throw new Error("WGX render callback is required.")

      const viewport = renderOptions.viewport ?? [0, 0, context.drawingBufferWidth, context.drawingBufferHeight] as const
      setViewport(viewport)

      if (renderOptions.clearColor) {
        const [red, green, blue, alpha] = renderOptions.clearColor
        context.clearColor(red, green, blue, alpha)
        context.clear(context.COLOR_BUFFER_BIT)
      }

      let pipeline: WebGL2PipelineResource | null = null
      const vertexBindings = new Map<number, VertexBinding>()
      let indexBinding: IndexBinding | null = null

      const prepareDraw = () => {
        if (!pipeline) throw new Error("WGX render pipeline must be set before drawing.")
        bindProgram(pipeline.native)
        applyPrimitiveState(pipeline)

        const layouts = pipeline.options.vertex?.buffers ?? []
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
          pipeline = assertPipeline(value)
        },

        setVertexBuffer(slot, buffer, offset = 0) {
          if (!Number.isInteger(slot) || slot < 0) throw new Error("WGX vertex buffer slot must be a non-negative integer.")
          const resource = assertBuffer(buffer)
          if (!resource.usage.includes("vertex")) {
            throw new Error("WGX buffer was not created with `vertex` usage.")
          }
          validateVertexBufferOffset(resource.size, offset)
          vertexBindings.set(slot, { buffer: resource, offset })
        },

        setIndexBuffer(buffer, format, offset = 0) {
          const resource = assertBuffer(buffer)
          if (!resource.usage.includes("index")) {
            throw new Error("WGX buffer was not created with `index` usage.")
          }
          validateIndexBufferOffset(resource.size, offset, format)
          indexBinding = { buffer: resource, format, offset }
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
          prepareDraw()
          const topology = pipeline!.options.primitive?.topology ?? "triangle-list"
          const mode = resolveTopology(context, topology)
          if (instanceCount > 1) {
            context.drawArraysInstanced(mode, firstVertex, vertexCount, instanceCount)
          } else {
            context.drawArrays(mode, firstVertex, vertexCount)
          }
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

          prepareDraw()
          const topology = pipeline!.options.primitive?.topology ?? "triangle-list"
          const mode = resolveTopology(context, topology)
          const format = resolveIndexFormat(context, indexBinding.format)
          const offset = indexBinding.offset + firstIndex * format.byteSize
          if (offset + indexCount * format.byteSize > indexBinding.buffer.size) {
            throw new Error("WGX indexed draw exceeds the bound index buffer.")
          }
          if (instanceCount > 1) {
            context.drawElementsInstanced(mode, indexCount, format.type, offset, instanceCount)
          } else {
            context.drawElements(mode, indexCount, format.type, offset)
          }
        }
      }

      renderCallback(pass)
    },

    dispose() {
      if (disposed) return
      disposed = true

      for (const pipeline of [...pipelines]) pipeline.destroy()
      for (const shader of [...shaders]) shader.destroy()
      for (const buffer of [...buffers]) buffer.destroy()

      bindVertexArray(null)
      bindCopyWriteBuffer(null)
      state.program = null
    }
  }

  return device
}
