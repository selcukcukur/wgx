# Contributing

## Setup

Use Node.js 20 or newer and the pnpm version declared in `package.json`.

```bash
corepack enable
pnpm install
pnpm check
```

## Changes

- Keep helpers small, typed and close to the native WebGPU/WebGL2 semantics they wrap.
- Preserve the default non-throwing contract and support `strict: true` for fallible operations.
- Add tests for success, failure, backend ownership and WebGPU/WebGL2 feature boundaries.
- Document every public export in `readme.md` using the existing module → API → function format.
- Do not introduce runtime dependencies without prior discussion.

Open a focused pull request and include the motivation, API impact and verification performed.
