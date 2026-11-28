# Groomly 0.1.0

**Your growth. Your routine. Your confidence.** A browser-first grooming journal by Khoding Technologies.

## Product boundaries

Groomly runs as a static Next.js export. It has no account, authentication, API route, database connection, analytics beacon, cloud backup or paid AI service. Scans, settings and recommendations are stored in IndexedDB on the current browser and device. They do not sync and are not recoverable if that browser's site data is cleared. The export action is user-initiated and creates a local JSON download.

The first visit must download the static app and its local vision assets. Once the service worker has completed its cache install, returning visits can work offline, subject to browser storage limits and retention policies. The MediaPipe model and WebAssembly runtime are bundled in `public/models`; inference uses the browser CPU. No image or scan result is sent to an AI provider or other third party. Camera use is optional, requires an explicit user gesture and browser permission, and the camera stream is stopped after scanning or leaving the scanner.

The face landmarker is a trained model and returns facial landmarks in a CPU Web Worker. Beard, moustache, cheek and upper-forehead metrics are experimental image-texture/darkness heuristics on a resized canvas inside landmark-mapped regions, **not** a trained hair-segmentation model. Face shape is a geometric estimate. The upper-forehead contrast/symmetry and forehead-height values are proxies, not verified hairline positions, follicle counts, scalp exposure measurements or proof of growth. These uncalibrated visual scores have low confidence. Results are not medical advice, diagnosis, treatment, or a growth prediction. Avoid using scans to make health decisions.

## Screens

- `/` — concise product introduction
- `/dashboard` — scan introduction and consent context
- `/dashboard/scan` — camera or local photo upload, live light check, model loading, local analysis and results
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

The scanner deliberately uses same-origin assets: `public/models/face_landmarker.task`, `public/models/mediapipe/vision_bundle.mjs`, `public/models/mediapipe/landmark-worker.js`, and the module WebAssembly pair. Model loading is lazy (on the first analysis), CPU-only, and does not assume WebGPU. The upload path downsizes images to a maximum 768-pixel edge before pixel analysis and limits uploads to 20 MB / 40 megapixels. A front-facing camera is preferred; an image upload works when camera access is unavailable.

## Deployment

The Next.js build uses `output: 'export'` and `trailingSlash: true`. It creates a static site in `out/`; there are no serverless functions, secrets, database services, object storage or environment variables to provision. Connect the repository through the host's Git integration and use the normal build command `npm run build` with `out` as the static output directory, or deploy the generated static directory.

**Commercial hosting note:** Vercel's Hobby plan is intended for personal, non-commercial use under its current terms. Do not use Hobby for a commercial Groomly launch; check current Vercel terms and use an eligible plan if hosting commercially there. Cloudflare Pages' free static hosting is a no-backend alternative that permits commercial sites under its applicable terms/limits. Free plans and terms can change; verify current limits before launch. Static hosting remains free only within those current plan rules. There is no card processing or paid service in this MVP.

## Zero-cost audit (direct declared dependencies)

Every listed package is open-source and has no runtime API key, usage fee or subscription requirement. The application sends no scan images externally. Transitive package versions are pinned by the lockfile and should be included in a release's normal software-composition/license review.

| Dependency | Purpose | License | Cost / key / subscription | Sends user images externally? |
| --- | --- | --- | --- | --- |
| `next` | Static App Router build | MIT | R0; none | No |
| `react`, `react-dom` | UI runtime | MIT | R0; none | No |
| `@mediapipe/tasks-vision` | Face Landmarker / local WASM runtime | Apache-2.0 | R0; none | No |
| Bundled `face_landmarker.task` | 478-point face landmark model | Apache-2.0 | R0; none | No |
| `lucide-react` | Icons | ISC | R0; none | No |
| `swr` | Client-side IndexedDB cache/revalidation | MIT | R0; none | No |
| `@base-ui/react` | Existing UI primitive dependency | MIT | R0; none | No |
| `class-variance-authority` | Existing UI variant utility | Apache-2.0 | R0; none | No |
| `clsx` | Existing class utility | MIT | R0; none | No |
| `tailwind-merge` | Existing class utility | MIT | R0; none | No |
| `tw-animate-css` | Existing styling utility | MIT | R0; none | No |
| `tailwindcss`, `@tailwindcss/postcss`, `postcss` | Styling/build | MIT | R0; none | No |
| `typescript`, `@types/node`, `@types/react`, `@types/react-dom` | Type checking | Apache-2.0 / MIT | R0; none | No |
| `vitest`, `fake-indexeddb` | Unit and local-storage integration tests | MIT | R0; none | No |
| `@playwright/test` | E2E test foundation | Apache-2.0 | R0; none | No |
| `eslint`, `eslint-config-next` | Static lint checks | MIT | R0; none | No |

**Mandatory cost totals for this MVP:** software R0.00; AI API R0.00; database R0.00; storage R0.00; infrastructure R0.00 when deployed to an eligible free static-hosting plan within its terms and limits. These are cost requirements for the current static MVP, not a promise of unlimited hosting or future commercial infrastructure.

### License and model provenance

The `@mediapipe/tasks-vision` package and bundled Face Landmarker model are Apache-2.0. The full Apache license is included at `public/models/LICENSE`. Model source: Google's official MediaPipe model bundle at `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task`. Bundled file SHA-256: `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`. No third-party segmentation model is used because a suitable verified hair/beard model was not selected; segmentation is explicitly heuristic.

## Architecture

- Presentation and route shell: `app/`, `components/groomly/`
- Local persistence: `lib/local/database.ts` (native IndexedDB; `scans` and `settings` object stores)
- Computer vision: `lib/vision/analyze.ts` (lazy MediaPipe Face Landmarker plus transparent Canvas heuristics)
- Offline cache: `public/sw.js` and `public/manifest.webmanifest`
- Tests: `tests/` and `e2e/`

There are no development seed records: a new browser starts with an honest empty state. The previous Supabase foundation is not referenced by this static application; no Supabase credential is needed by the app.
