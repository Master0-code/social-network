# Security Policy — Cicada Egg / HV 0.0.1

> [!CAUTION]
> **HV 0.0.1 is experimental and has not been security-reviewed. Do not deploy it, expose it to the public internet, or use it with real users or sensitive data.**

## Scope and status

This document describes the security posture of the Cicada Egg development snapshot. It is not a claim that the application is secure. The upload pipeline and other application areas are incomplete, and additional vulnerabilities may exist.

## Safe handling

- Run only in an isolated local development environment.
- Use synthetic accounts and non-sensitive test data.
- Do not expose Django's development server or development media directory publicly.
- Do not place uploaded files in executable, source-code, or static-asset directories.
- Never execute, import, or open untrusted uploads with privileged software.
- Keep Django, Pillow, FFmpeg/FFprobe, PostgreSQL, and operating-system components patched.
- Do not bypass validation to make a test upload succeed.
- Back up development data before testing destructive or malformed inputs.

## Upload policy intended for development

The intended restricted allowlist is:

- Text files: `.txt` only. Ordinary post text is stored in PostgreSQL, not as a file.
- Images: `.jpg`, `.jpeg`, `.png`, `.webp`.
- Videos: `.mp4` only.
- GIF: disabled during development.
- Archives, executables, scripts, HTML, SVG, and other file types: rejected.

**Important:** This is the intended policy, not a statement that HV 0.0.1 currently enforces it. The inspected validator still accepts GIF, MOV, M4V, and WebM. Do not expose this upload endpoint publicly until the implementation and tests match the policy.

## Required security controls before public deployment

1. Enforce an extension allowlist and independently inspect actual file content. Do not trust filename extensions or client-provided MIME types.
2. Verify image formats using maintained decoders; enforce byte-size and pixel-count limits; handle decompression-bomb warnings/errors; decode in a resource-limited isolated process.
3. Enforce MP4 container and explicitly approved video/audio codecs. Limit duration, dimensions, byte size, CPU, memory, and probe time.
4. Generate random server-side storage names. Never use an untrusted filename as a filesystem path.
5. Store incoming uploads privately in quarantine. Do not expose a URL until validation and moderation have approved the asset.
6. Keep uploaded content outside executable code and static directories. Serve with safe content types, attachment disposition where appropriate, and anti-sniffing headers.
7. Add per-user and global byte quotas, request-rate limits, concurrency limits, and cleanup for abandoned uploads.
8. Enforce authorization on every upload, pending-item, download, and publication operation.
9. Add security regression tests for spoofed extensions/MIME, malformed files, oversized files, image decompression bombs, video container/codec mismatch, path traversal attempts, unauthorized access, and quota races.
10. Use updated dependencies and isolated processing workers. File validation alone cannot guarantee that a parser is free of vulnerabilities.

## Threat categories tracked

The project tracks the following threat classes: extension spoofing, fake MIME types, malformed image/video inputs, image decompression/resource exhaustion, path traversal, malicious document payloads if document support is introduced, executable/script uploads, direct access to unapproved media, oversized uploads, archive bombs if archive support is ever introduced, storage exhaustion, and upload flooding.

ZIP files are not accepted by the intended policy and archive extraction is not part of the current upload flow. Do not add archive extraction without a separately reviewed design and strict decompression limits.

## Reporting

For this private development snapshot, report suspected vulnerabilities to the repository maintainer through a private channel. Do not publish sensitive exploit details or user data in public issues. Include the affected version, component, impact, and a minimal safe reproduction where possible.

## Release gate

HV 0.0.1 remains **NOT APPROVED FOR PRODUCTION** until the known gaps are addressed, regression tests pass, the deployment configuration is reviewed, and a security review is completed. A later release must explicitly document the fixes; do not infer that this version is safe because a patch has been planned.
