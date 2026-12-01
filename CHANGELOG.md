# Changelog

All entries describe the **Cicada Egg / HV 0.0.1** development snapshot. This file records observed implementation behaviour and known gaps; it is not a security certification.

## [HV 0.0.1] — Cicada Egg — 18 November 2026

**Release status:** Experimental / unstable  
**Production approval:** No  
**Security review:** Not completed

### Core update

- Establishes an early Django-based Orbit application foundation.
- Includes account and content/post application components.
- Adds an initial media asset model and post publication status.
- Configures Django's local media root. The current media model still uses a generic `post_media/%Y/%m/` upload path; the intended separated storage layout is not yet implemented.

### Patch update — features present in this snapshot

- Adds an initial photo/video upload endpoint.
- Adds initial image dimension checks for landscape, portrait, and square media.
- Uses FFprobe to inspect video dimensions and duration.
- Classifies videos of up to and including 180 seconds as short-form; longer videos up to one hour as long-form.
- Adds a per-user rolling limit of three published media items in a five-minute window, with additional submitted media placed in a pending state.
- Adds initial dashboard upload and pending-media UI.

These features have limited tests and must not be interpreted as complete or robust implementations.

### Security patch

**No security patch is claimed in HV 0.0.1.** The release has not undergone a security audit. The following are known gaps or risks identified by inspecting the current implementation.

### Confirmed implementation gaps

1. **Format policy is broader than intended.** The current validator accepts GIF, JPEG, PNG, WebP, MP4, MOV, M4V, and WebM. The intended development allowlist is narrower: JPEG/JPG, PNG, WebP, and MP4; GIF is disabled during development.
2. **Generic media storage path.** `MediaAsset.file` uses `post_media/%Y/%m/`, not the requested `media/picture/`, `media/video-short-form/`, and `media/video-long-form/` destinations. Text posts belong in PostgreSQL; `.txt` file upload support is not implemented.
3. **No comprehensive upload byte-size limit in the inspected upload view.** Large uploads may consume disk, memory, bandwidth, or processing resources.
4. **No explicit image pixel/decompression-bomb policy in the inspected validator.** Dimension ceilings are checked after Pillow opens/verifies the image; explicit pixel-count limits and carefully controlled decoding/resource limits are still needed.
5. **MIME type is not independently validated.** The inspected code routes primarily by filename extension and Pillow/FFprobe parsing. It does not implement a comprehensive independent MIME/content-signature allowlist.
6. **Video codec/container policy is incomplete.** FFprobe reads stream dimensions and duration, but the inspected code does not enforce an MP4-only container and H.264/AAC codec policy.
7. **No complete quarantine/approval pipeline.** Uploaded files are saved through the configured Django storage backend. Pending quota items are database-queued, but that is not the same as security quarantine or moderation approval.
8. **Automated test coverage is narrow.** The inspected media tests cover dimension boundaries only. They do not comprehensively test spoofed extensions, fake MIME types, malformed files, upload size limits, decompression bombs, codec/container restrictions, authorization, or private delivery.
9. **Media delivery access control is incomplete.** The inspected upload flow does not establish a complete private-media delivery layer that guarantees unapproved files cannot be fetched directly. Exposure depends on deployment/static-media configuration and must be tested before deployment.
10. **Operational protections are incomplete.** Storage quotas, abandoned-upload cleanup, monitoring, backup/restore testing, and production upload limits have not been demonstrated.

### Threats and attack classes to address

These are threat scenarios, not claims that each exploit has been successfully reproduced against Orbit.

| Threat | Current assessment | Required mitigation |
|---|---|---|
| Executable renamed with an image extension | Extension checks alone are insufficient. Pillow decoding should reject non-image data, but no upload should ever be executed. | Strict content parsing/signature checks, isolated processing, non-executable storage, safe response headers. |
| Fake MIME type | Comprehensive independent MIME validation is absent. | Detect content server-side; never trust browser-supplied MIME. |
| Malformed or adversarial image | Image verification exists, but resource limits and hardened processing are incomplete. | Updated Pillow, strict pixel/byte limits, safe decode/re-encode in isolation, negative tests. |
| Image decompression/resource-exhaustion bomb | Explicit pixel/resource caps are not present in the inspected validator. | Pixel and byte limits, decompression-bomb handling, CPU/memory/time limits, isolated worker. |
| Path traversal and unsafe filenames | The inspected model uses a fixed upload path, but end-to-end storage-name and path handling still needs tests. | Generate server-side random names; normalize and never join untrusted paths. |
| Malicious documents | Document uploads are not currently a supported feature of this media endpoint. Future document handling is not implemented. | Keep documents disabled until a dedicated safe pipeline exists; current requested text-file policy is `.txt` only. |
| Executable/script upload | The media extension allowlist rejects common unsupported suffixes, but this is not a complete content-security boundary. | Strict allowlist plus content inspection; never execute uploads; serve as attachments where appropriate. |
| Direct access to unapproved uploads | No complete private quarantine and access-controlled delivery system is present. | Private storage; authorization checks; publish only after validation and moderation. |
| Oversized uploads | No comprehensive application-level byte limit is present in the inspected upload view. | Reverse-proxy and Django limits, per-user quotas, rate limits, streaming and cleanup. |
| ZIP bomb | ZIP is not an accepted format and archive extraction is not part of this workflow. No archive-processing safeguards exist for a future feature. | Continue rejecting archives; if ever added, enforce entry count, expanded size, nesting, path and time limits in isolation. |
| Malicious video/container | FFprobe reads metadata but does not enforce the desired container/codec allowlist. | MP4-only policy, explicit codec checks, resource/time limits, isolated probing/transcoding. |
| Storage exhaustion / upload flooding | A media-count rolling limit exists, but it is not a total storage quota or full request-rate control. | Per-account byte quotas, rate limits, concurrent-upload limits, monitoring and cleanup. |

### Not implemented / not approved

- Strict upload allowlist policy: `.txt` documents only; JPEG/JPG, PNG, WebP images; MP4 videos; no GIF.
- Private quarantine and moderation approval before public media delivery.
- Malware scanning or isolated media-processing workers.
- Comprehensive request, file-size, pixel-count, and storage quotas.
- Full security regression test suite and independent review.
- Production-grade media storage, access control, backups, and monitoring.

### Release warning

**Do not deploy HV 0.0.1, expose it to public users, or treat it as a secure baseline.** Local tests passing do not remove the known gaps above. A future release must record each fix, add regression tests, and be reviewed before its status changes.
