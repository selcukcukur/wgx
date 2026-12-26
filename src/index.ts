// Attribute
export { bindAttribute, type BindAttributeOptions } from "./attribute/bind-attribute"
export { disableAttribute, type DisableAttributeOptions } from "./attribute/disable-attribute"
export { enableAttribute, type EnableAttributeOptions } from "./attribute/enable-attribute"
export { validateAttribute, type ValidateAttributeOptions } from "./attribute/validate-attribute"

// Buffer
export { createBuffer, type BufferOptions } from "./buffer/create-buffer"
export { createCubeBuffer } from "./buffer/create-cube-buffer"
export { createCubeIndexBuffer } from "./buffer/create-cube-index-buffer"
export { createQuadBuffer } from "./buffer/create-quad-buffer"
export { createQuadIndexBuffer } from "./buffer/create-quad-index-buffer"
export { createTriangleBuffer } from "./buffer/create-triangle-buffer"
export { createTriangleIndexBuffer } from "./buffer/create-triangle-index-buffer"
export { deleteBuffer } from "./buffer/delete-buffer"
export { updateBuffer } from "./buffer/update-buffer"
export { updateBufferPartial } from "./buffer/update-buffer-partial"

// Canvas
export { resizeCanvas, type ResizeCanvasOptions } from "./canvas/resize-canvas"

// Context
export {
  createCanvasContext,
  type CanvasContextInput,
  type CanvasContextOptions
} from "./context/canvas-context"
export { observeContext, type ContextLifecycleOptions } from "./context/context-lifecycle"

// Framebuffer
export {
  createFramebuffer,
  deleteFramebuffer,
  withFramebuffer,
  type FramebufferOptions,
  type FramebufferResource
} from "./framebuffer"

// Program
export {
  createProgram,
  createProgramFromSources,
  deleteProgram,
  linkProgram,
  useProgram,
  validateProgram,
  type UseProgramOptions,
  type LinkProgramOptions,
  type ProgramSourceOptions
} from "./program"

// Render
export {
  clear,
  createRenderLoop,
  draw,
  setViewport,
  type ClearOptions,
  type DrawOptions,
  type RenderLoop,
  type RenderLoopFrame
} from "./render"

// Vertex Array
export {
  createVertexArray,
  deleteVertexArray,
  withVertexArray,
  type VertexArrayOptions,
  type VertexAttributeDescriptor
} from "./vertex-array"

// Texture
export { createTexture2D, setTextureParameters, updateTexture, type TextureOptions } from "./texture"

// Toolkit
export {
  createToolkit,
  createToolkitFromCanvas,
  type MeshAttributeOptions,
  type MeshOptions,
  type MeshResource,
  type ToolkitResourceOptions,
  type WebGL2Toolkit
} from "./toolkit"

// Uniform
export {
  setUniform1,
  setUniform2,
  setUniform3,
  setUniform4,
  setUniformSampler,
  setUniformBlock,
  setUniformBuffer,
  setUniformMatrix,
  setUniformUi,
  type Uniform1Options,
  type Uniform2Options,
  type Uniform3Options,
  type Uniform4Options,
  type UniformSamplerOptions,
  type UniformBlockOptions,
  type UniformMatrixOptions,
  type UniformBufferOptions,
  type UniformUiOptions
} from "./uniform"

// Shader
export {
  attachShader,
  compileShader,
  createShader,
  deleteShader,
  detachShader,
  validateShader,
  type CompileShaderOptions,
  type CreateShaderOptions
} from "./shader"

// WGX
export { createWGX } from "./wgx/create-wgx"
export type {
  CreateWGXOptions,
  WGXBackend,
  WGXBackendPreference,
  WGXAddressMode,
  WGXBindGroup,
  WGXBindGroupEntry,
  WGXBindGroupOptions,
  WGXBufferBindingEntry,
  WGXFilterMode,
  WGXSampler,
  WGXSamplerBindingEntry,
  WGXSamplerOptions,
  WGXTexture,
  WGXTextureBindingEntry,
  WGXTextureData,
  WGXTextureFormat,
  WGXTextureOptions,
  WGXTextureUsage,
  WGXTextureWriteOptions,
  WGXBuffer,
  WGXBufferHint,
  WGXBufferOptions,
  WGXBufferUsage,
  WGXBlendComponent,
  WGXBlendFactor,
  WGXBlendOperation,
  WGXBlendState,
  WGXCapabilities,
  WGXColorWrite,
  WGXCompareFunction,
  WGXComputePass,
  WGXComputePipeline,
  WGXComputePipelineOptions,
  WGXDepthState,
  WGXDevice,
  WGXDeviceLostInfo,
  WGXDeviceState,
  WGXErrorFilter,
  WGXIndexFormat,
  WGXPrimitiveTopology,
  WGXRenderOptions,
  WGXRenderPass,
  WGXRenderPipeline,
  WGXRenderPipelineOptions,
  WGXShader,
  WGXShaderOptions,
  WGXStencilFaceState,
  WGXStencilOperation,
  WGXStencilState,
  WGXVertexAttribute,
  WGXVertexBufferLayout,
  WGXVertexFormat
} from "./wgx/type"
