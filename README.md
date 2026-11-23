# Orbit — Cicada Egg

> [!CAUTION]
> **HV 0.0.1 — EXPERIMENTAL, UNSTABLE, AND NOT SECURITY-REVIEWED.**
>
> **Do not deploy this version to production, expose it to the public internet, use it for real users, or treat it as a secure/stable base.** It is a development snapshot for isolated local testing only. It contains known defects, missing safeguards, and areas that have not been tested. Additional vulnerabilities may exist.
>
> This warning applies to the entire **Cicada Egg / HV 0.0.1** release. A successful local test does not make it production-ready.

## Release identity

| Field | Value |
|---|---|
| Project | Orbit |
| Codename | Cicada Egg |
| Heesan Version | **HV 0.0.1** |
| Development branch | `Heesan-Shaikh` |
| Release channel | Experimental / unstable |
| Security review | Not completed |
| Production status | **Not approved** |

## What this snapshot contains

- Django-based application foundation.
- Account and post functionality under active development.
- Initial photo/video upload workflow and pending-media queue.
- Initial image dimension checks and FFprobe-based video metadata inspection.
- Local development media configuration.

These are incomplete development features, not a promise that uploads are safe or production-ready. The currently inspected upload implementation accepts more formats than the intended restricted policy. See [CHANGELOG.md](CHANGELOG.md) and [SECURITY.md](SECURITY.md).

## Known limitations and security concerns

The current media pipeline has not received a security audit. Known gaps include:

- Upload extension and actual content validation are incomplete as a unified policy; MIME type and file-signature checks are not comprehensively enforced.
- GIF and several video containers beyond MP4 are currently accepted by parts of the implementation, despite the intended development policy.
- Uploads are stored using a generic media path rather than the planned separated picture/short-video/long-video directories.
- There is no complete private quarantine and approval workflow before media can be served.
- Explicit upload byte-size and image pixel/resource limits are not comprehensively enforced.
- Video container and codec allowlisting is incomplete.
- Automated tests cover only a small part of media validation; malicious, malformed, oversized, and access-control cases remain untested.
- Moderation, malware analysis, storage quotas, retention/cleanup, and production-grade media delivery are not implemented.

A renamed executable is not automatically executed merely because its filename ends in `.jpg`. The image decoder should reject non-image data, but this alone is not a complete security boundary. Decoder vulnerabilities, resource exhaustion, unsafe media delivery, and other upload attacks still require defensive controls.

ZIP archives are not an intended supported upload format in this release. ZIP-bomb handling has not been implemented because archive extraction is not part of the current upload workflow. Do not add archive extraction without dedicated limits and isolation.

## Development-only use

If you choose to inspect this snapshot:

1. Use an isolated local development environment with non-sensitive test accounts and data.
2. Do not expose the development server or media directory to the public internet.
3. Do not upload real users' personal, confidential, or sensitive media.
4. Keep dependencies updated and do not assume file validation makes untrusted uploads harmless.
5. Do not disable security controls to make an upload pass.
6. Review [SECURITY.md](SECURITY.md) before testing uploads.

## Versioning

The release identifier is **HV 0.0.1** (Heesan Version 0.0.1), codename **Cicada Egg**.

Release notes use these change categories:

- **Core update** — architecture, foundations, data model, or core behaviour.
- **Patch update** — features, improvements, and bug fixes.
- **Security patch** — security-specific fixes and hardening.

The planned release-note naming convention is:

`heesan-version-core_update-patch_update-security_patch`

A category must not be described as fixed unless the change has been implemented and tested. See [CHANGELOG.md](CHANGELOG.md) for this release's recorded findings.

## Project architecture direction

Orbit is intended to support two deployment models:

1. University-oriented deployments controlled by each institution, with student data and community activity hosted within university-controlled infrastructure.
2. A public internet-facing network for individuals, groups, and organisations.

Neither deployment model is approved for production on HV 0.0.1.

## Status

**Cicada Egg / HV 0.0.1 is a development snapshot only. Do not use it as a live social network.** A later release must close the documented gaps, add security tests, and undergo review before any public deployment.
