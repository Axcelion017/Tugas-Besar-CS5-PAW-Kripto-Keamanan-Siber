<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


## 1. Project Identity & Tech Stack (`v0.3.8` — Unified Tugas 3: PAW, Ed25519 & KKS `sec-0.3`)

**JagaMedis** (formerly *Resilio-Health*) is a Cryptographic Offline-First Hospital Information System (HIS) and Electronic Medical Record (RME) built across three integrated coursework tracks: **PAW** (Web Application Development), **Kriptografi**, and **KKS** (Cybersecurity).

- **Framework & Runtime**: Next.js `^16.5.3` (Turbopack, App Router, **41 API Route Handlers: 36 modular `/api/v1/*` = 60 method handlers under `lib/api/handlers/` + 5 utility/auth `/api/*` + `ƒ Proxy`**), React `19.2.8`, TypeScript `^5`, Tailwind CSS `^4` (`@tailwindcss/postcss`), Google Fonts Montserrat (`next/font`).
- **Database, Auth & Validation**: PostgreSQL `17.6` + Prisma ORM `^7.10.1` (`@prisma/adapter-pg`, `pg ^8.23.1`, **21 models & 17 enums**, including unified Better Auth `users`, `sessions`, `accounts`, `verifications`, `faskes.pemilik_id`, `referrals`, & `doctor_signing_keys`), **Better Auth `1.7.31`** (`lib/auth.ts` with custom `bcryptjs ^3.0.3` 10-round `$2b$10$`, 4-hour clinical session TTL `14400s`, `input: false` on `role`/`status`, `nextCookies()`), Zod `^4.6.7`.
- **Cryptography, SIEM & Offline PWA**: Recharts `^3.10.1`, W3C Web Crypto API (`lib/crypto/hex.ts` strict hex, pure `HKDF-SHA256`, `AES-256-GCM`, constant-time `crypto.subtle.verify` HMAC, **`Ed25519` RFC 8032 digital signatures & HKDF+AES-256-GCM+AAD Key Wrapping** in `lib/crypto/signature.ts`), structured UTC JSON SIEM emitter (`lib/audit/siem-emitter.ts`) & 4-rule detection engine (`security/detection/`), IndexedDB (`resilio_offline_db`), Service Worker (`public/sw.js`), Web Manifest (`public/manifest.json`).
- **Quality & Security Overrides**: Vitest `^5.1.2` (**27 test files, 209/209 tests passed**: `test:run` 6/6 = 48/48 + `test:legacy` 21/21 = 161/161 on unified `produk_test` DB; offline `npm run test:kripto` 3/3 = 28/28), GitHub Actions CI (`.github/workflows/ci.yml`), Playwright `^1.66.1` (`e2e/his-core.spec.ts`), ESLint `^9` (`0` errors, `0` warnings). `package.json` `overrides` pin `cross-spawn@^7.1.0`, `effect@^3.22.1`, and `sharp@^0.35.5` for zero-CVE container builds.

---

## 2. Architecture, Routing & RBAC Conventions

- **3-Tier Client/Server/Shared Module Boundary**:
  - **Server-Side (`import "server-only"`, `"use server"`, `app/api/**`)**: `lib/db/prisma.ts` (wraps `lib/db/prisma-client.ts` used by CLI `tsx prisma/seed.ts`), `lib/auth.ts`, `lib/dal.ts`, `lib/auth/{better-auth-session,rateLimit}.ts`, `lib/api/{auth,problem,openapi-spec}.ts`, `lib/api/services/{session,attachments,outbox-sync}-service.ts`, `lib/layanan/{faskes,item}.ts`, `features/auth/guard.ts`, `features/*/queries.ts`. Vitest maps `"server-only"` to `lib/server/server-only-noop.ts`.
  - **Client-Side (`"use client"`, `lib/client/`, `lib/storage/`)**: `lib/client/session.ts`, `lib/storage/indexedDb.ts`, `components/`, interactive pages (zero hardcoded credentials/passwords; demo login runs via `demoLoginByRoleServerAction`, seed fixtures isolated in `prisma/fixtures/demo-users.ts`).
  - **Isomorphic Shared**: `lib/types/*`, `lib/auth/{types,demoConfig}.ts`, `lib/otorisasi.ts`, `lib/crypto/{hex,hkdf,hmac,aes-text,aes-binary,aes,pem,canonical-payload,ed25519,key-wrapping,signature,index}.ts`, `features/keys/key-policy.ts`, `lib/validations/*`.
- **Hybrid Feature-Modular (`features/`)**: Business logic, Server Actions, queries, and workspaces live in `features/{auth,appointments,medical-records,referrals,keys,consent,audit,faskes,tickets,triage,dashboard,admin}/`. 100% of files in `features/` are strictly `<= 350` LOC and 0 code files across `app/`, `components/`, `features/`, `lib/` exceed `500` LOC (ISO/IEC 25010).
- **Server Actions vs Shared Server State**: `lib/actions/*` serves as thin `"use server"` compatibility facades. Shared server modules (`lib/auth/better-auth-session.ts`, `lib/auth/rateLimit.ts`, `lib/api/services/*`, `lib/api/handlers/*`, `lib/audit/siem-emitter.ts`) **must** live in non-`"use server"` files so both Server Actions and Route Handlers can import them without Next.js compiler errors.
- **Network Boundary vs True Auth Enforcement**:
  - `proxy.ts` (`export function proxy(request: NextRequest)`) checks `better-auth.session_token` cookie presence via `getSessionCookie(request)` on `/beranda`, `/pasien`, `/staf`, `/nakes`, and `/admin` as an optimistic outer perimeter only (all unauthenticated redirects go to `/login`).
  - **Cookie existence alone is never sufficient**: 100% of clinical and protected Server Actions and Route Handlers must validate the HMAC-signed Better Auth session against PostgreSQL `sessions` (`expiresAt`), verify role (`allowedRoles` / `boleh`), and enforce object consent/ownership (`access_grants` / 6-digit PIN / `cakupanItem`) via `requireSession()` (`features/auth/guard.ts`), `requireApiSession()` (`lib/api/auth.ts`), or `ambilSesi()`/`sesiWajib()` (`lib/dal.ts`), recording `IDOR_BLOCKED` on violations.
- **REST API Layout (41 Route Handlers — 1 HTTP Method = 1 Handler File)**:
  - **36 REST API v1 routes** under `app/api/v1/*` (thin re-exports delegating to **60 per-method handler files** under `lib/api/handlers/{auth,faskes,appointments,medical-records,patients,access-grants,referrals,verifications,trouble-tickets,items,system}/`) standardized on **RFC 9457 (`application/problem+json`)** with OpenAPI 3.1 (`GET /api/v1/openapi.json` & `docs/api/openapi.yaml`) and modular Zod v4 schemas in `lib/validations/api/*`.
  - **5 utility/auth routes** under `app/api/{health,auth/[...all],auth/session,sync/outbox,attachments}` (`GET /api/health` remains unversioned for Docker `HEALTHCHECK`; `/api/auth/[...all]` hosts Better Auth; the other 3 delegate to `lib/api/services/*`).
- **4 RBAC Roles**: `pasien`, `staf` (admission & triage), `nakes` (DPJP doctor), and `admin` (regulator, e-KYC/e-KYD, SIEM, Faskes Ransomware Kill-Switch `QUARANTINED`). Demo login accounts (`dr_andi`, `suster_maya`, `budi`, `admin`) are gated by `NEXT_PUBLIC_ENABLE_DEMO_LOGIN`.
- **UI, A11y & Error Handling**:
  - Clean enterprise UI using monochrome SVG icons (`components/ui/Icons.tsx`) and zero casual emojis.
  - WCAG 2.1 AA dialogs/toasts (`Modal.tsx`, `ConfirmModal.tsx`, `ToastBanner.tsx`) — never `window.alert()` or `window.confirm()`.
  - Anti-alert-fatigue clinical palette (`border-l-4` active indicator in `RoleNav.tsx`) and isolated A4 print portal (`PrintableMedicalResume.tsx`).
  - **Never** use middleware URL rewrites for in-dashboard dynamic route 404s (breaks RSC flight streaming and ejects users from the dashboard layout). Keep active sessions and dashboard chrome intact using in-dashboard `not-found.tsx`, `error.tsx`, `loading.tsx`, and `components/ui/Skeleton.tsx`.

---

## 3. Next.js 16, React 19 Compiler & Zod v4 Rules

- **Next.js 16**:
  - Consult `node_modules/next/dist/docs/` before writing unfamiliar APIs.
  - `params`, `searchParams`, `cookies()`, and `headers()` are async (`await`).
  - Parse `FormData` checkboxes as `val === "true" || val === "on"`.
  - Call `redirect()` **outside** `try/catch` blocks because it throws an internal `NEXT_REDIRECT` error.
  - Use the shared `safeRevalidate` helper (`lib/utils/revalidate.ts`).
- **React 19 Compiler**:
  - Do not call `Date.now()` or `Math.random()` inside component render bodies (hoist impure helpers outside component scope).
  - Do not call synchronous `setState` directly inside `useEffect`; defer client storage reads (`localStorage`/IndexedDB) with `setTimeout(..., 0)` to avoid hydration mismatches and `react-hooks/set-state-in-effect`.
  - When extending client-cached/mock schemas, merge stored objects with defaults and use optional chaining (`?.`) because user browsers retain stale objects missing new fields.
- **Zod v4 (`^4.6.7`)**:
  - Always pass the single-argument `{ message: "..." }` parameter object uniformly across primitives and enums (`z.string({ message })`, `z.number({ message })`, `z.enum([...], { message })`).
  - **Never** use deprecated Zod v3 `required_error`, `invalid_type_error`, or `errorMap` (causes TypeScript `TS2769` / `TS2353` overload errors).

---

## 4. Database, Zero-Knowledge Cryptography & Security Hardening

- **Database (`prisma/schema.prisma`)**:
  - **20 models & 16 enums** on PostgreSQL 17 (including unified Better Auth `users`, `sessions`, `accounts`, `verifications`, `faskes.pemilik_id`, & `referrals`); enforce `onDelete: Restrict` across medical/master entities (Permenkes No. 24/2022 retention) and immutable addenda (`version + 1`, never overwrite/delete clinical history).
  - Strictly separate searchable operational metadata (`primary_icd10`, timestamps, foreign keys) from client-side encrypted clinical payloads (`encrypted_payload`, `iv_hex`, `hmac_digest`) in `medical_records` and `medical_images`.
  - `prisma/seed.ts` is idempotent (`upsert`), seeds `$2b$10$` Bcrypt hashes, genuinely encrypts seeded SOAP & `medicalImages` via HKDF+AEAD+HMAC, seeds 2 `Referral` records, and syncs appointment dates to WIB (`Asia/Jakarta`). Re-run `npx prisma db seed` if date-sensitive seed tests fail on a new calendar day.
- **Cryptography (`lib/crypto/`, `features/medical-records/crypto-service.ts`)**:
  - Strict Fail-Closed hex validation (`lib/crypto/hex.ts`, eliminating silent `NaN -> 0x00`), pure `HKDF-SHA256` (`extractable: false`, RFC 5869 separating `encKey` and `macKey` with **zero `legacy-aes` fallback**), client-side `AES-256-GCM` + 96-bit CSPRNG IV (`crypto.getRandomValues`) + context-binding `AAD` (`PATIENT:id|RECORD:id|V:v` & `IMG:id`) + constant-time `HMAC-SHA256` (`crypto.subtle.verify` across text & binary attachments, pure fail-closed + `HMAC_MISMATCH` SIEM logging).
  - W3C `crypto.subtle` and Service Worker require a **Secure Context** (`https://` or `localhost`/`127.0.0.1`, e.g., via SSH port forwarding for VM testing).
- **Browser Key & Auth Boundary Caveat (`THR-09` / `RSK-02`)**:
  - Browser UI (`RoleNav`, React state, `localStorage`) is strictly an untrusted presentation layer (`TB-2`).
  - Currently, `patients.encryption_key_hex` is stored in DB and loaded into authorized browser JS memory (`PatientDetailWorkspace.tsx`, `useExamForm.ts`), mitigated today by anti-BOPLA filtering (`encryptionKeyHex: undefined` when `accessAllowed === false`), strict CSP headers (`next.config.ts`), and `HttpOnly` session cookies; planned Tahap C hardening adds `CryptoKey` `extractable: false`, key zeroization on logout/idle, and passphrase-based `PBKDF2`/`Argon2id` Key Wrapping.
- **KKS Host VM & Container Hardening (`sec-0.2`)**:
  - **Ubuntu 22.04 LTS VM (`jagamedis-vm`)**: Provisioned on macOS via Lima (`vz` Apple Virtualization) or Windows via Multipass/VMware using `scripts/setup-vm.sh` & `scripts/harden-os.sh` (zero Lynis `skip-test` hacks; `sshd -T` `permitrootlogin no` & `passwordauthentication no`; UFW default deny incoming; real Lynis 3.0.7 score `58 -> 75`).
  - **3 Non-Root Containers (`Dockerfile`, `docker-compose.yml`, `docker/nginx-unprivileged.conf`)**: `node:24-alpine` multi-stage build (`apk upgrade --no-cache`, `npm prune --omit=dev`, stripped `npm`/`npx`/`yarn` in runner); `gateway` (`UID 101` bound to `127.0.0.1:8080`), `app` (`UID 1000`, `expose: 3000` with **no** `ports:`), `db` (`UID 70`, `expose: 5432` with **no** `ports:`), all with `cap_drop: ALL`, `no-new-privileges:true`, and mandatory `${POSTGRES_PASSWORD:?}` env.
  - **Real Security Evidence**: Trivy v0.76.2 scan `642 (13 CRITICAL) -> 0 total CVEs`; CycloneDX 1.7 SBOM (`237` components). Keep root `security/` intact (checked by `./scripts/verify-hardening.sh`) and mirrored to `docs/Tugas2/KKS/security/`.

---

## 5. Documentation Map & Sync Rules

- Keep `docs/`, `CHANGELOG.md`, `EVALUASI.md`, `AI_LOG.md`, and `README.md` synchronized whenever schemas, models, or security controls change. Present architectural options before executing large tasks.
- Preserve historical snapshots (`docs/audit/*`, `docs/praktikum/modul04..08.md`, `docs/evidence/verification.md`) unless explicitly asked; practical reports (`docs/praktikum/modul05.md`, etc.) must match practical sheet headings and verified terminal outputs.
- **Key Locations**:
  - `docs/PAW/`: `kebutuhan.md`, `arsitektur.md`, `database.md`, `rest_api_v1.md`
  - `docs/cryptography/`: `CRYPTO_SPEC.md`
  - `docs/KKS/`: `README.md`, `Security/` (`sec-0.1`: `asset-inventory.md`, `dfd.md`, `threat-model.md`, `risk-register.md`, `keamanan.md`, `THREAT_MODEL.md`), `Tugas2/` (`sec-0.2`: `LaporanTugas2_KKS.md`, `PANDUAN_UJI_DAN_DEMO.md`), `PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md`
  - `docs/standar/matriks_standar_acuan_v0.3.md` (**36 reference standards**), `docs/perubahan/`, `docs/sop/simulasi_alur_dan_sop_jagamedis.md`, `docs/audit/`
**Strict Verification & Git Policy**:
  - Verify code changes with `npx vitest run`, ESLint, and TypeScript typechecking (`npx tsc --noEmit`) before concluding.
  - Never execute `git commit`, `git tag`, or `git push` without explicit user approval.

---

## 6. Current Progress, Git Tag Status & Remaining Checklists

- **Completed (`v0.3.8` + `final-project/v1.0` Fase 0–4)**:
  - Milestones `v0.1` & `v0.2`; Refactoring Phases 1–4; Audit Tahap A (`v0.3.4`); KKS `sec-0.1` & `sec-0.2` (`v0.3.5`); API Phase B & Kripto/PAW Hardening (`v0.3.6`); Unified Better Auth `1.7.30` (`v0.3.7`); Unified Tugas 3 (`v0.3` & `sec-0.3`); Dependencies security patch (`next@^16.5.3`, `better-auth@^1.7.31`); Unified test DB `produk_test`; **Fase 0** (`C1` + `R1.5` + 100% domain-driven extraction of all 25 interactive `app/` pages/components into `features/`, `0` files `> 500 LOC`, `100%` `features/ <= 350 LOC`, `0` `@/lib/db/mockData` imports, `scripts/smoke-test.mjs`); **Fase 1 (`H1` + `D1` prep)** (`.github/workflows/ci.yml` 4 jobs, `Dockerfile` `npm ci`, `docker-compose.yml` `jagamedis:v1.0` resource/log limits, offline `npm run test:kripto` `28/28` PASS, `e2e/his-core.spec.ts`, Vercel HTTPS origins in `lib/auth.ts`); **Fase 2** (`docs/kebutuhan.md` `K-01..K-25`, `docs/arsitektur.md` `INT-01..06`, root `ATTRIBUTION.md`, OpenAPI `1.0.0` + regenerated `docs/api/index.html`); **Fase 3 (`D1` + `KEP-07` P1)** (`prisma/seed-prod.ts` zero-hardcode clean prod bootstrap, `vercel.json`, `vercel-build` & `db:seed:prod`, conditional HSTS `VERCEL=1`, SIEM `WARN` on blocked demo login, `docs/evaluasi/deployment-v1.0.md`); **Fase 4 (KKS `v1.0`)** (live gray-box pentest Before vs After closing `VULN-01` High `7.7` `X-Forwarded-For` rate-limit bypass via dual-key limiter, `VULN-02` prod CSP without `'unsafe-eval'`, `VULN-03` `Cache-Control: no-store, private` + `COOP`/`CORP`, `VULN-04` Nginx `proxy_hide_header`; `security/{attack-scenarios,pentest-scope-authorization,vulnerability-assessment,retest-and-control-effectiveness,security-policy}.md`, `security/pentest/*-2027-01-02.txt`, `docs/keterlacakan.md` `v1.0`; **209/209** Vitest, **60/60** build, **0** Gitleaks on 59 commits, **0** `npm audit` vuln, **RTO 1s** backup/restore).
  - **Unified Tugas 3 (`v0.3.8`, branch `Tugas-3`)**:
    - Removed 4 disconnected praktikum UI pages (`/masuk`, `/daftar`, `/dasbor` UI, `/katalog/[id]`) while keeping `app/dasbor/actions.ts` & `lib/layanan/katalog-item.ts`, connected `/beranda` in dashboard top bar & `/nakes/kunci-digital` in `RoleNav.tsx`.
    - Modularized all **36 `/api/v1/*` routes (60 HTTP methods)** into `1 HTTP Method = 1 File` under `lib/api/handlers/`, synced `/items` into OpenAPI 3.1, and expanded `docs/keamanan.md`.
    - Implemented **Kriptografi Tugas 3 (`Ed25519` RFC 8032)**: `lib/crypto/signature.ts`, `DoctorSigningKey` (`21` models & `17` enums), HKDF+AES-256-GCM+AAD Key Wrapping (`SIGNING_KEY_WRAP_SECRET`), key lifecycle (`ACTIVE`/`ROTATED`/`REVOKED`/`COMPROMISED`) at `/nakes/kunci-digital` + e-KYD public key registry at `/admin/verifikasi-kyd`, `SignatureVerificationBadge`, `tests/public-key-crypto.test.ts` (11/11 PASS: `A3-1..A3-6` & `B4-1..B4-5`), `docs/cryptography/Tugas3/RANCANGAN_TUGAS3_KRIPTO.md`, and `ADR-25`/`ADR-26`.
    - Implemented **KKS Tugas 3 (`sec-0.3`)**: Nginx TLS 1.2/1.3 + HSTS + UTC JSON access log (`gateway:8443`), `docker/ensure-migrations.mjs`, `.gitleaks.toml` (`0` leaks on 42 commits -> `security/gitleaks.json`), `scripts/{generate-local-tls,backup-restore-test,collect-kks-tugas3-evidence}.sh`, fixed `scripts/verify-hardening.sh` Lima `Running` check, `lib/audit/siem-emitter.ts`, `security/detection/` 4-rule engine (`TP=4, FP: 2 -> 0, Precision=100%`), 3 IR playbooks (`PB-01..03` with Roles/Decision Points/RTO-RPO), BCP RTO/RPO, tabletop report with RTO/RPO attainment, and `docs/KKS/Tugas3/LaporanTugas3_KKS.md` (Before-vs-After Risk Analysis `RSK-01`..`RSK-05`).
- **Git Tag Policy**: Active tags are `v0.1`, `v0.2`, `sec-0.1`, `sec-0.2`. Tags `v0.3` and `sec-0.3` are ready to be created by the user after local DB verification. Never run `git commit`, `git tag`, or `git push` without explicit user instruction.

### Completed — REST API v1 Phase B (`docs/PAW/rest_api_v1.md`)
- [x] **B-01**: Align `/api/v1/auth/session` (`GET`/`POST`/`DELETE`) to RFC 9457 (`Retry-After` on `429`) while keeping `/api/auth/session` alias.
- [x] **B-02**: `GET`/`PATCH /api/v1/patients/me` (self-profile, emergency contact, allergies).
- [x] **B-03**: `POST /api/v1/break-glass` (emergency IGD access + temporary grant + `CRITICAL` SIEM alert).
- [x] **B-04**: `GET`/`POST`/`PATCH /api/v1/referrals` & `/referrals/[id]` (cross-faskes referral lifecycle backed by PostgreSQL `referrals`).
- [x] **B-05**: Migrate `/api/attachments` to `/api/v1/medical-records/[id]/attachments` & `/attachments/[id]` (RFC 9457).
- [x] **B-06**: Migrate `/api/sync/outbox` to `/api/v1/sync/outbox` (RFC 9457 for HMAC/Quarantine errors).
- [x] **B-07** & **B-08**: `GET`/`PATCH /api/v1/verifications/kyc` & `/kyd` (admin verification queues).
- [x] **B-09**: `GET /api/v1/audit-logs` (scoped patient audit trail & admin SIEM with `integrityDigestSha256`).
- [x] **B-10**: `GET /api/v1/openapi.json` (automated OpenAPI 3.1 specification synced with `docs/api/openapi.yaml`).

### Remaining — Audit Roadmap Tahap B (`v0.4` — `docs/audit/audit_ulang_menyeluruh_v0.3_26Nov2026.md`)
- [ ] **P-06** *(partial — `referrals` PostgreSQL completed)*: Streamline remaining DB schema (`kyc_submissions` + `kyd_submissions` unification, `active_encounters` overlap review, widen PKs to `VarChar(36)` UUID v4 while preserving `onDelete: Restrict`).
- [ ] **P-07**: Strip/tokenize plaintext clinical summary columns (`diagnosisShort`, `vitalSignsTrend`) so clinical details exist exclusively inside AEAD ciphertext (`primaryIcd10` index only, UU PDP Pasal 4).
- [ ] **P-08**: Finalize `FamilyMember` proxy isolation & key delegation (`UR-P11`).
- [ ] **P-08b**: Tiered MFA — Email OTP (`HMAC-SHA256` hashed, 5-min TTL, max 5 attempts, 60s cooldown via Mailpit/Resend) + offline TOTP (`RFC 6238` + recovery codes) for `nakes`/`staf`/`admin`.
- [ ] **P-09**: Playwright real-browser E2E suite (4 roles, offline PWA sync, A4 print, Break-Glass) & live Lighthouse audit (`>= 95` Accessibility, LCP `<= 2.5s`, CLS `<= 0.1`).

### Remaining — Audit Roadmap Tahap C (`v1.0`) & Optional VPS Blueprint
- [ ] **P-10**: Browser key hardening (`CryptoKey` `extractable: false`, key zeroization on logout/idle), passphrase-derived Key Wrapping (`PBKDF2`/`Argon2id` replacing raw `Patient.encryptionKeyHex`), and `X25519`/ECDH doctor key delegation.
- [ ] **P-11**: OpenAPI 3.1 & HL7 FHIR R4 / SATUSEHAT interoperability mapping.
- [ ] **P-12**: Tamper-evident SIEM audit export & UU PDP Pasal 46 3x24h incident workflow (`SOP-JM-05`/`06`).
- [ ] **P-13**: GitHub Actions DevSecOps CI (`.github/workflows/ci.yml`: `tsc`, `eslint`, `vitest`, `playwright`, `npm audit`, Trivy `0` Critical/High, CycloneDX SBOM).
- [ ] **VPS-01..VPS-06** *(optional/tentative)*: Caddy/Nginx TLS 1.3 HTTPS, `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false`, hardened Ubuntu host, edge rate-limiting, encrypted off-site `pg_dump` backups.

---

## 7. Verification & Troubleshooting Commands

```bash
npm run lint
npx prisma db seed && npx vitest run
npm run build
./scripts/verify-hardening.sh
POSTGRES_PASSWORD=demo_verify_only docker compose config --quiet
```

- **macOS ARM64 Tailwind v4 native binding bug (`npm/cli#4828`, missing `@tailwindcss/oxide-darwin-arm64`)**: recover cleanly with `rm -rf node_modules package-lock.json .next && npm install && npx prisma generate`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
