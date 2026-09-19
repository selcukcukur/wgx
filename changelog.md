# Changelog

All notable changes to this project are documented in this file.

## 0.8.1 - 2026-09-19

### Fixed

- Resolve the `@obvia/wgx` TypeScript path alias with an explicit relative target so Bun does not require `baseUrl` for test imports.
- Register `very-happy-dom` through the local Bun test preload with `GlobalRegistrator` instead of relying on a package subpath preload during test startup.

## 0.8.0 - 2026-09-19

### Added

- Bun-native coverage configuration with LCOV artifacts and executable source thresholds.
- Reproducible WGX hot-path benchmarks for draw dispatch, attachment clearing, and viewport resolution with text and JSON workflow artifacts.
- Dedicated GitHub Actions workflows for tests, coverage, benchmarks, and npm publishing following the CVX repository workflow structure.

### Changed

- Migrated package management and local development commands from pnpm to Bun 1.4.2.
- Replaced Vitest with Bun's native `bun:test` runner while preserving the existing WGX behavior suites and backend mocks.
- Replaced jsdom with `very-happy-dom` browser globals registered through Bun test preloads.
- Replaced tsup with tsdown for ESM, CommonJS, declaration, and source-map builds while preserving every documented package subpath.
- Updated the TypeScript project baseline for the Bun/tsdown toolchain and normalized type-only imports required by the stricter module configuration.

### Removed

- Removed the pnpm workspace and lock configuration, Vitest configuration and dependencies, jsdom, tsup, rimraf, and the legacy all-in-one `pipeline.yml` workflow.

### Documentation

- Updated installation, development, contribution, and release guidance for the Bun-first WGX toolchain.

## 0.7.0 - 2026-09-19

### Added

- Portable RGBA8 texture render targets through `render({ target })` for offscreen rendering and post-processing workflows.
- `fragment.targetFormat` so render pipelines explicitly declare whether they target the presentation canvas or a portable texture format.
- Target-size-aware viewport, scissor, depth, and stencil attachment handling across WebGPU and WebGL2.

### Performance

- Lazily created and cached WebGL2 framebuffer/depth-stencil resources for texture targets instead of rebuilding attachments on every pass.
- Reused the managed WebGPU depth/stencil attachment while the active render-target dimensions remain unchanged.

### Fixed

- Rejected render-target textures that were not created with `render-attachment` usage before backend submission.
- Rejected pipelines whose declared color target format does not match the active canvas or texture target.
- Prevented the active render target from being sampled through a bind group in the same pass, aligning WebGPU validation with WebGL2 feedback-loop safety.
- Validated viewport and scissor rectangles against offscreen texture dimensions instead of always using the presentation surface.
- Removed a duplicate portable stencil-clear validation call.

### Documentation

- Added an offscreen render-target and post-processing workflow with explicit target-format guidance.
- Updated the portable API overview, backend support matrix, depth/stencil attachment notes, and release checklist for the 0.7.0 surface.

## 0.6.0 - 2026-09-19

### Added

- Portable stencil pipeline state with front/back compare functions, fail/depth-fail/pass operations, and shared read/write masks.
- Dynamic `setStencilReference()` render-pass command and `clearStencil` attachment clearing across WebGPU and WebGL2.
- Normalized `depth` and `stencil` capability reporting so applications can inspect the selected presentation backend before creating dependent pipelines.
- `primitive.stripIndexFormat` for indexed `line-strip` and `triangle-strip` pipelines.

### Performance

- Extended the WebGL2 state cache to stencil enablement, front/back function and operation state, write masks, and dynamic references.
- Reused one managed WebGPU `depth24plus-stencil8` presentation attachment for portable depth and stencil work and recreated it only when canvas dimensions change.

### Fixed

- Aligned indexed strip drawing with WebGPU pipeline requirements by rejecting missing or mismatched strip index formats on both backends before submission.
- Prevented WebGL2 stencil clears from inheriting a previous pipeline stencil write mask or scissor state.
- Rejected portable stencil pipelines and clears when the selected WebGL2 context does not provide a stencil buffer.
- Validated stencil masks, clear values, references, comparison functions, and operations before native backend calls.

### Documentation

- Documented stencil context requirements, capabilities, pipeline state, clears, dynamic references, and indexed strip format rules.
- Updated the portable API overview, backend support matrix, and release checklist for the 0.6.0 surface.

## 0.5.0 - 2026-09-19

### Added

- Portable fragment blending with separate color and alpha factors and operations across WebGPU and WebGL2.
- Portable color write masks for controlling red, green, blue, and alpha channel writes.
- Render-pass scissor rectangles with shared bounds validation and backend-native application.

### Performance

- Extended the WebGL2 state cache to blend enablement, blend factors/equations, color write masks, and scissor state.
- Normalized color write-mask cache keys so equivalent channel sets do not trigger redundant WebGL2 state changes.

### Fixed

- Prevented WebGL2 attachment clears from inheriting a previous pipeline color mask or scissor state, matching WebGPU render-pass clear semantics.
- Aligned runtime validation for portable buffer usages, texture descriptors, samplers, and primitive state before backend submission.
- Rejected duplicate usage flags and invalid primitive/sampler values consistently instead of allowing WebGL2 fallback defaults to hide descriptor mistakes.

### Documentation

- Documented portable blend state, color write masks, scissor rectangles, and their clear behavior.
- Updated the backend support matrix and release checklist for the 0.5.0 surface.

## 0.4.0 - 2026-09-19

### Added

- Portable render-pipeline depth state with shared `depthWriteEnabled` and `depthCompare` configuration across WebGPU and WebGL2.
- `clearDepth` render-pass support with common zero-to-one validation.
- Managed WebGPU `depth24plus` presentation attachment that is recreated when canvas dimensions change.

### Performance

- Extended the WebGL2 state cache to depth-test enablement, depth-write state, and depth comparison so unchanged pipeline state is not rebound on repeated draws.

### Fixed

- Enforced synchronous, callback-scoped render-pass lifetimes and rejected nested render passes on the same device.
- Rejected render-pass use after the owning callback returns instead of allowing commands to escape their native pass lifetime.
- Aligned vertex, instance, and indexed draw-range validation before backend submission.
- Added common clear-color and viewport validation before touching backend render state.
- Rejected portable depth pipelines and depth clears when a WebGL2 context was created without a depth buffer.

### Documentation

- Documented portable depth pipelines, depth clearing, managed WebGPU depth attachments, and enforced render-pass safety.
- Updated the backend support matrix and release checklist for the 0.4.0 surface.

## 0.3.0 - 2026-09-19

### Added

- Portable `rgba8unorm` 2D textures with validated initial uploads and partial region updates across WebGPU and WebGL2.
- Portable sampler resources with shared filtering and address-mode descriptors.
- Pipeline-owned bind groups for uniform buffers, sampled textures, and samplers, including explicit WebGL2 uniform-block, sampler-uniform, and texture-unit mappings.
- Normalized `uniformBufferOffsetAlignment` capability reporting and aligned uniform-buffer range validation.
- Common device lifecycle reporting through `state` and `lost` for WebGPU device loss and WebGL2 context loss.
- `invalidateState()` for safely resynchronizing the WebGL2 state cache after direct native API mutations.

### Performance

- Extended WebGL2 state tracking to texture units, texture bindings, sampler bindings, uniform-buffer ranges, and sampler uniform assignments.
- Reused cached portable binding state instead of rebinding unchanged WebGL2 resources on repeated render passes.

### Fixed

- Aligned portable buffer creation and write validation with the four-byte requirements shared by the WebGPU upload path.
- Added vertex-buffer offset, index-buffer offset, vertex-layout stride, attribute-offset, and attribute-range validation before backend submission.
- Allowed `auto` backend selection to fall back to WebGL2 when WebGPU adapter or device initialization fails while preserving explicit WebGPU failures.
- Prevented lost or disposed devices from creating, updating, or rendering portable resources.
- Unbound destroyed WebGL2 textures and samplers from tracked units before native deletion.

### Documentation

- Added portable texture, sampler, bind-group, uniform-buffer alignment, device-loss, and native state invalidation guidance.
- Updated the backend support matrix and portable API overview for the 0.3.0 surface.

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
