# Changelog

All notable changes to this project are documented in this file.

## 0.2.0 - 2026-09-19

### Breaking

- Renamed the package from `@obvia/webgl` to `@obvia/wgx` and moved repository metadata to the WGX identity.
- Positioned the existing WebGL2 helper surface as the low-level backend API while making the backend-neutral WGX device the primary package entry point.

### Added

- Async `createWGX` device creation with `auto`, `webgpu`, and `webgl2` backend selection.
- Automatic WebGPU-first selection with explicit WebGL2 fallback behavior.
- Backend-neutral buffers with declared usage, safe partial writes, ownership checks, idempotent destruction, and device-level cleanup.
- Backend-specific WGSL/GLSL shader resources behind one portable shader contract.
- Portable render pipelines with vertex layouts, primitive topology, culling, front-face configuration, indexed drawing, and instancing.
- Synchronous render-pass API shared by WebGPU command encoding and WebGL2 drawing.
- Normalized capability reporting for compute support, timestamp queries, maximum texture size, and color attachments.
- Native resource escape hatches through `native` without requiring the portable layer to expose browser-specific WebGPU types.
- Public `@obvia/wgx/wgx` subpath for the portable WGX API.

### Performance

- Added WebGL2 state tracking for active programs, VAOs, viewport state, and copy-write buffer bindings.
- Added lazy VAO caching by pipeline and bound buffer layout to avoid rebuilding vertex state on repeated draws.
- Cached uniform locations per program instead of querying `getUniformLocation` on every uniform update.
- Removed implicit `validateProgram` driver validation from every `useProgram` call; validation is now explicit when requested.

### Fixed

- Resolved active attribute metadata by active-attribute index instead of incorrectly treating a shader location as the `getActiveAttrib` index.
- Added early bounds and ownership validation for portable buffer writes, vertex/index bindings, and indexed draw ranges.

### Documentation

- Reworked the README around WGX backend selection, portable resources, shaders, render pipelines, capabilities, ownership, and native escape hatches.
- Kept the complete low-level WebGL2 helper documentation under the same package documentation.
- Updated contribution and security guidance for the dual WebGPU/WebGL2 scope.

## 0.1.0 - 2026-08-05

### Added

- WebGL2-only helpers for attributes, buffers, canvas, shaders, programs, textures and uniforms.
- One-call `createProgramFromSources` pipeline with attribute and transform-feedback configuration.
- Texture-backed framebuffer creation, scoped render passes and resource cleanup.
- Clear, viewport, indexed and WebGL2 instanced drawing helpers.
- WebGL context loss/restoration lifecycle observer.
- Vertex array creation, integer and instanced attribute layouts, scoped binding and cleanup.
- Controllable animation-frame render loop with safe delta-time clamping.
- High-level toolkit with strict resource creation, automatic ownership, mesh creation, scoped rendering, and idempotent cleanup.
- ESM, CommonJS, declarations, subpath exports, source maps and npm provenance publishing.

### Documentation

- Complete installation, quick-start, module reference, compatibility, development and release guidance.
- MIT license, security policy and contribution guide.
