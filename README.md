# Groomly 0.1.0

**Your growth. Your routine. Your confidence.** A browser-first grooming journal by Khoding Technologies.

## Product boundaries

Groomly runs as a static Next.js export. It has no account, authentication, API route, remote database, cloud backup or paid AI service. Scans, settings and recommendations are stored in IndexedDB on the current browser and device. A Vercel Web Analytics component is present for generic site usage; its project-level collection setting is separate from scanning, and the component never receives scan images or vision outputs. They do not sync and are not recoverable if that browser's site data is cleared. The export action is user-initiated and creates a local JSON download.

The first visit requires a connection to download the static app. The root-scoped service worker precaches app pages, JS/CSS, the 3.6 MB Face Landmarker model, the 763 KB HairSegmenter model and about 14 MB of bundled WebAssembly at installation. This increases initial download size but avoids runtime model-CDN requests. Scanning can work offline after service-worker installation and caching complete, subject to browser storage limits and eviction. The worker attempts MediaPipe's GPU delegate and falls back to the bundled WASM/CPU path if initialization fails. This is not ONNX Runtime Web or WebGPU; ONNX Runtime was not added because the verified hair model is TFLite and no suitable commercial-use ONNX beard model was verified. No image or scan result is sent to an AI provider or other third party. Camera use is optional, requires an explicit user gesture and browser permission, and the camera track is paused while a still capture is analyzed. Tracks are stopped on completion, cancellation or when leaving the scanner.

The Face Landmarker runs locally in a Web Worker and returns 478 3D landmarks, blendshape scores and a facial transformation matrix. The official MediaPipe HairSegmenter returns a real two-class head-hair/background mask; it is not trained to segment beards or measure the complete scalp. Facial-hair region values are explicit, unvalidated image-texture/darkness proxies, **not** segmentation masks. Face shape and pose are geometric estimates; scan quality scores use transparent but uncalibrated image heuristics. The upper-forehead contrast/symmetry and forehead-height values are proxies, not verified hairline positions, follicle counts, scalp exposure measurements or proof of growth. These uncalibrated visual scores have low confidence. Results are not medical advice, diagnosis, treatment, or a growth prediction. Avoid using scans to make health decisions.

## Screens

- `/` — concise product introduction
- `/dashboard` — scan introduction and consent context
- `/dashboard/scan` — guided front/left/right captures, live 478-point mesh, camera switching, per-view quality gates, image upload, head-hair masks and local results
- `/dashboard/progress` — locally persisted scan timeline, month filtering, side-by-side selection, export and deletion
- `/about`, `/features`, `/privacy`, `/terms` — separate, short information pages

## Local development and checks

Requirements: Node.js compatible with Next.js 16, npm or pnpm. No `.env` values are required.

- `npm run dev` — local development server
- `npm run typecheck` — strict TypeScript check
- `npm run lint` — ESLint
- `npm test` — unit and IndexedDB integration tests
- `npm run test:e2e` — Playwright browser tests (install the matching Playwright browser in the test environment if it is not already present)
- `npm run build` — production static export into `out/`

The scanner uses same-origin assets only: `public/models/face_landmarker.task`, `public/models/hair_segmentation.tflite`, separate `scan-worker.js` and `hair-worker.js` workers, the local MediaPipe runtime and WebAssembly pair. The model/runtime bundle is 19,705,426 bytes (about 19.7 MB; app JavaScript/CSS and images are additional) and is precached by the service worker during first setup. Scans can run offline after that cache completes. Model instances are created lazily on explicit scan use and disposed when scanning ends. Live face inference is throttled to about 3.5 frames/second at a maximum 512-pixel edge; still captures are resized to a maximum 768-pixel edge and uploads are limited to 20 MB / 40 megapixels. Camera permission is optional; uploads are supported for each of the three views.

## Deployment

The Next.js build uses `output: 'export'` and `trailingSlash: true`. It creates a static site in `out/`; there are no serverless functions, secrets, database services, object storage or environment variables to provision. Connect the repository through the host's Git integration and use the normal build command `npm run build` with `out` as the static output directory, or deploy the generated static directory.

**Commercial hosting note:** Vercel Hobby is for personal, non-commercial use under its [current plan terms](https://vercel.com/docs/plans/hobby); do not use Hobby for a commercial Groomly launch. The same `out/` static build can be deployed to Cloudflare Pages Free, which permits commercial static sites within its [current limits](https://developers.cloudflare.com/pages/platform/limits/). Verify provider terms and quotas before launch. No paid plan, database, storage, AI API or card service is required by the MVP.

## Zero-cost audit (direct declared dependencies)

Every listed package is open-source and has no package-level subscription requirement. `@vercel/analytics` is included for optional aggregate site usage; collection is currently off in the Vercel project and, if enabled, consumes the team event allowance. The scanner never sends scan images or derived data externally. Transitive package versions are pinned by the lockfile and should be included in a release's normal software-composition/license review.

| Dependency | Purpose | License | Cost / key / subscription | Sends user images externally? |
| --- | --- | --- | --- | --- |
| `next` | Static App Router build | MIT | R0; none | No |
| `react`, `react-dom` | UI runtime | MIT | R0; none | No |
| `@mediapipe/tasks-vision` | Local Face Landmarker and Image Segmenter runtime | Apache-2.0 | R0; none | No |
| `@vercel/analytics` | Optional aggregate site-use component; currently disabled at project level | MIT | No API key; team event allowance applies when enabled | No |
| Bundled `face_landmarker.task` | 478-point face landmark model | Apache-2.0 | R0; none | No |
| Bundled `hair_segmentation.tflite` | Head-hair-only Image Segmenter | Apache-2.0 | R0; none | No |
| `lucide-react` | Icons | ISC | R0; none | No |
| `swr` | Client-side IndexedDB cache/revalidation | MIT | R0; none | No |
| `@base-ui/react` | Existing UI primitive dependency | MIT | R0; none | No |
| `class-variance-authority` | Existing UI variant utility | Apache-2.0 | R0; none | No |
| `clsx` | Existing class utility | MIT | R0; none | No |
| `tailwind-merge` | Existing class utility | MIT | R0; none | No |
| `tw-animate-css` | Existing styling utility | MIT | R0; none | No |
| `tailwindcss`, `@tailwindcss/postcss`, `postcss` | Styling/build | MIT | R0; none | No |
| `typescript` | Type checking | Apache-2.0 | R0; none | No |
| `@types/node`, `@types/react`, `@types/react-dom` | Type definitions | MIT | R0; none | No |
| `@playwright/test` | Browser test foundation | Apache-2.0 | R0; no hosted service | No |
| `vitest` | Unit test runner | MIT | R0; none | No |
| `fake-indexeddb` | IndexedDB integration test adapter | MIT | R0; none | No |
| `eslint`, `eslint-config-next` | Linting | MIT | R0; none | No |

**Mandatory cost totals for this MVP:** software R0.00; AI API R0.00; database R0.00; storage R0.00; infrastructure R0.00 when deployed to an eligible free static-hosting plan within its terms and limits. These are cost requirements for the current static MVP, not a promise of unlimited hosting or future commercial infrastructure.

### License and model provenance

The `@mediapipe/tasks-vision` package and both bundled MediaPipe model assets are Apache-2.0; attribution and SHA-256 hashes are recorded in `public/models/NOTICE.txt`, with the full license at `public/models/LICENSE`. Face Landmarker: official Google model bundle, 3.76 MB (3.58 MiB), SHA-256 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`. HairSegmenter: official Google MediaPipe asset, 781,618 bytes (782 KB; 763 KiB), SHA-256 `2628cf3ce5f695f604cbea2841e00befcaa3624bf80caf3664bef2656d59bf84`; its two classes are background and head hair. The float32 model includes the metadata required by MediaPipe's Image Segmenter. No beard-specific pretrained weights were bundled because commercial-use rights and validated beard-region accuracy could not be verified. BiSeNet/CelebAMask-HQ face-parsing weights were excluded because dataset-derived commercial-use rights were not established.

## Technical upgrade plan

1. **Local multi-engine base — implemented:** retain MediaPipe Face Landmarker; add its official head-hair-only Image Segmenter model as a separate engine, served and cached locally.
2. **Guided capture and quality gates — implemented:** collect front/subject-left/subject-right views, draw live mesh, and gate each view on face framing, estimated pose, landmark visibility when available, exposure, sharpness and short-term landmark stability.
3. **On-device history — implemented:** persist three-view images, 3D landmarks, blendshapes, matrices, quality reports and model masks in IndexedDB; compare only like-for-like front-view image estimates.
4. **Validated facial-hair engine — future work:** acquire a commercially licensed beard-specific dataset and weights, evaluate across skin tones, facial-hair colours/textures and mobile devices, then replace clearly labelled texture proxies. Until then, no beard segmentation is claimed.

**Sandbox verification:** static build, TypeScript, lint and 13 unit/integration tests passed. A browser preview ran the bundled models locally on the Groomly illustration fixture: 478 landmarks and a head-hair mask were returned, then the quality gate rejected the image (62/100) and saved nothing. This is pipeline evidence, not accuracy evidence. Forced GPU-delegate initialization succeeded for both workers, but GPU frame inference was not benchmarked. Playwright test collection passed; full E2E could not launch because Chromium requires `libnspr4.so` and this environment has no `apt-get`. The 19.7 MB model/runtime assets and offline manifest are present in the static export, but offline mode was not browser-tested. No physical camera or Android/iOS/Edge device was available.

**Known limits:** quality thresholds and pose extraction are heuristics; occlusion is gated only when the runtime supplies landmark visibility scores. ONNX Runtime Web/WebGPU was evaluated but not integrated because the selected validated weights are TFLite and no compatible ONNX hair model with verified commercial-use rights was identified. MediaPipe's browser GPU delegate is not a WebGPU-specific path. No inference CDN or API is used. Face parsing, dedicated facial-hair segmentation and a representative fairness evaluation set remain unimplemented.

**Manual release checklist:** on Android Chrome (including a lower-powered device), verify front/rear camera switching, upload for all three angles, permission denial/recovery, repeated scans, cancel during processing, and offline scans after the service worker finishes installing. On desktop Chrome and Edge, verify GPU-delegate initialization and forced CPU/WASM fallback. On browsers without WebGPU, confirm scanning still works through MediaPipe's local fallback; this app does not require WebGPU. Record device/browser version, model load time, dropped-frame feel, memory behavior and any false quality rejection. No physical-device results are claimed from this sandbox.

## Architecture

- Presentation and route shell: `app/`, `components/groomly/`
- Local persistence: `lib/local/database.ts` (native IndexedDB; `scans` and `settings` object stores)
- Computer vision: `lib/scanning/engine-client.ts` manages separate face and head-hair workers; `public/models/mediapipe/scan-worker.js` serializes landmark inference and `hair-worker.js` runs the independent Image Segmenter; `lib/scanning/device-capabilities.ts` chooses a conservative delegate; independent `face-geometry-engine.ts`, `head-hair-engine.ts`, `facial-hair-engine.ts`, `quality.ts` and `comparison-engine.ts` compute their named outputs; `lib/vision/analyze.ts` orchestrates them
- Local history: `lib/local/database.ts` stores per-view capture data in the existing IndexedDB `scans` store; old records remain readable because new scan fields are optional
- Offline cache: root-scoped `public/sw.js` precaches both model files, both workers and local WASM/runtime assets during service-worker installation
- Tests: `tests/` and `e2e/`

There are no development seed records: a new browser starts with an honest empty state. The previous Supabase foundation is not referenced by this static application; no Supabase credential is needed by the app.
