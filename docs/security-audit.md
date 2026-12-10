# Security & Privacy Audit — Cloudinary Image Lab (V1.4)

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))

## 1. Local Configuration vs. Live Production Headers

A read-only `HEAD` inspection of `https://cloudinary-image-lab.vercel.app/` (currently serving `main`, prior to V1.2–V1.4 deployment) confirmed the exact gap between local repository configuration (`vercel.json`) and live production delivery:

| Security Header | Local `vercel.json` (V1.2.1–V1.4) | Live Production (`vercel.app`) | Local Chrome/Edge CSP Verification |
| :--- | :---: | :---: | :---: |
| `Content-Security-Policy` | Configured (`wasm-unsafe-eval`, `res.cloudinary.com`, `blob:`) | **Absent** (pending deployment) | **Verified** (0 `securitypolicyviolation`) |
| `X-Content-Type-Options` | `nosniff` | **Absent** (pending deployment) | Configured |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | **Absent** (pending deployment) | Configured |
| `X-Frame-Options` | `DENY` | **Absent** (pending deployment) | Configured |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | **Absent** (pending deployment) | Configured |
| `Strict-Transport-Security` | Managed by Vercel Edge | `max-age=63072000; includeSubDomains; preload` | Active in production |

## 2. Application Security Controls
- **No Exposed Secrets:** Only the public `cloudName: 'demo'` is present in environment files; zero API keys or secrets exist in the repository.
- **XSS Prevention:** Zero usages of `innerHTML` or `DomSanitizer.bypassSecurityTrust*` in `src/`; Shiki renders via typed Angular token templates.
- **Input Validation:** Strict regex validation (`isValidCloudinaryPublicId`) blocks path traversal (`..`, `//`) and disallowed characters.
- **Dependency Audit:** `pnpm audit --prod --audit-level=moderate` reported **0 known vulnerabilities**.
- **Privacy in Datasets:** All 26 experimental files in `benchmarks/results/` were scanned and verified to contain **0 local user paths, tokens, or credentials**.
