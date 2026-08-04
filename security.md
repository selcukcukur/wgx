# Security Policy

## Supported Versions

Security fixes are provided for the latest published minor version.

## Reporting

Do not open a public issue for a suspected vulnerability. Email `security@obvia.studio` with reproduction steps, affected versions and expected impact. You should receive an acknowledgement within 72 hours.

WebGL executes caller-provided GLSL and image data in the browser GPU process. Applications should treat shader source, cross-origin media and extension availability as untrusted input and apply their own content-security and origin policies.
