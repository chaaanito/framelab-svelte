# FrameLab V4 — Svelte photobooth

A kiosk-style photobooth with a Svelte 5 / Vite frontend, a Python image and QR server, and browser-local MediaPipe person segmentation and gesture recognition. One container serves the frontend, API, models, photo images and QR downloads. No `.env` file is required or supplied.

## Run with Docker

```sh
docker compose up -d --build
```

Open `http://localhost:8080` on the booth computer. The service listens on `0.0.0.0:8080`; the browser should use a real hostname or IP, not `0.0.0.0`. Docker builds the frontend and downloads the pinned MediaPipe assets. Runtime AI inference is local and does not need an internet connection after those assets are installed.

**Camera and phone downloads:** QR codes use the same application origin (including scheme and port) by default. The phone must be able to reach that address. If the application is opened at `http://localhost:8080`, the QR is local to the booth computer and will not work on a phone. The recommended setup is a reachable HTTPS hostname for both kiosk and phone; the reverse proxy must preserve the original Host header. An HTTP LAN IP generally cannot access the webcam because browser camera APIs require a secure context. An alternative for a kiosk using localhost is to uncomment `environment` in `compose.yaml` and set `PUBLIC_BASE_URL` to the booth server's actual LAN IP and port (e.g. `http://192.168.1.50:8080`). This optional override does not create a second service. It is not necessary for a shared HTTPS origin. Do not put `0.0.0.0` in a QR code.

Photos are saved in the named Docker volume `photos`. Browser-specific configuration and gallery indexes are stored in IndexedDB. Existing V2/V3 browser records are retained on the same origin (the database name stays `framelab-kiosk-v2`). A gallery deletion removes the local entry, not the server file. Do not run `docker compose down -v` unless you intend to delete the server's images.

## Frontend architecture

```
src/
  App.svelte                 # view composition and mount/unmount lifecycle
  main.js                    # Svelte entrypoint
  app.css                    # shared responsive styles
  components/
    Header.svelte
    Menu.svelte
    Configuration.svelte
    Capture.svelte
    Preview.svelte
    Gallery.svelte
  lib/
    ui.js                    # Svelte navigation / summary stores
    booth.js                 # feature setup and lifecycle coordination
    settings.js              # defaults, preset slots and snapshots
    configuration.js         # configuration editor and camera selection
    capture.js               # camera lifecycle, countdown, gesture and capture
    collage.js               # canvas rendering, layer loading and image import
    gallery.js               # local gallery, upload, QR and downloads
    storage.js               # IndexedDB access
ai/
  engine.mjs                 # local segmentation and gesture inference
  fetch-assets.sh            # pinned model/runtime download at build time
server.py                    # same-origin static and photo/QR HTTP endpoints
Dockerfile                   # multi-stage build
compose.yaml                 # one runtime service, persistent volume
```

The Svelte components own the screen markup and stores own navigation/summary. The existing canvas, camera and configuration routines retain imperative DOM bindings within feature modules, to preserve the capture workflow during the migration. Keep component element IDs aligned with those modules. This is a componentized migration, not a complete rewrite into reactive field bindings.

## Development without Docker

Requires Node 22, Python 3.12 (or a compatible version), npm and curl. In the project directory:

```sh
npm install
python -m pip install -r requirements.txt
sh ai/fetch-assets.sh
python server.py
```

In a second terminal:

```sh
npm run dev
```

Open `http://localhost:5173`. Vite proxies the API, AI assets and downloads to the Python service on port 8080. For production-like local use instead run `npm run build` and open the Python service directly on port 8080. Do not use `vite preview` for photo uploads; it is only a static preview server.

## Guest workflow and configuration

1. Menu → Configuration (set the number of photos, first/inter-photo countdown, custom layout, canvas images, filters, mirror, camera and optional AI features). Save settings.
2. Start → full-screen camera. If gesture start is enabled, hold the selected gesture (open palm, victory or thumbs up), or use the manual countdown button. One gesture starts the full sequence.
3. Each photo is captured automatically; optional person segmentation exposes the collage background. On slower devices, turn off live AI preview to keep cutouts at capture time only.
4. The completed collage is saved locally and uploaded as PNG to the same server. The preview provides the QR download, direct PNG download and retry on server failure.
5. Gallery shows the current browser's saved sessions. If webcam permission is denied, use demo mode or import the configured number of photos. If AI fails, continue without AI explicitly or cancel.

The segmentation model is designed for people, not arbitrary objects. Poor lighting, hair and overlap can affect results. Only the completed collage is uploaded; camera frames are not sent to an external AI service.

## Server routes

| Route | Purpose |
| --- | --- |
| `GET /` | Built Svelte app |
| `GET /assets/...` | Built JS/CSS assets |
| `GET /ai/...` | Local model/runtime assets |
| `POST /api/photos` | Validate and store PNG |
| `GET /api/photos/:id?scheme=https` | Retrieve download metadata |
| `GET /photo/:id` | Display image |
| `GET /download/:id` | Download PNG |
| `GET /qr/:id?scheme=https` | Generate QR PNG for download |
| `GET /api/health` | Health check |

Same-origin writes are enforced when browsers send Origin, but this is intended for a trusted network. There is no admin authentication, quota, automatic retention, or multi-device shared gallery. Anyone who has a photo's unguessable link can download it; avoid exposing the service publicly without additional access controls and operational safeguards.

## Verification

```sh
npm test
python tests/test_server.py
npm run build
```

The first command tests gesture/mask math and collage settings; the second tests HTTP routes against a static fixture, same-origin HTTP/HTTPS link generation, QR, PNG validation and download. Both passed in the creation environment. The Svelte production build, physical webcam, actual AI inference and Docker runtime were not verified there because the npm registry was unreachable and Docker was unavailable. Direct dependencies are pinned; a dependency lockfile could not be generated without registry access. Generate and commit `package-lock.json` after the first successful `npm install` if you need reproducible dependency resolution.

### V4.0.1 — Vite AI import fix

The AI engine is loaded using a browser-computed same-origin URL and `import(/* @vite-ignore */ engineUrl)`. Vite no longer needs to resolve the Python-served `/ai/engine.mjs` file during the frontend build. Docker still copies the AI engine and model assets into the runtime container. No Docker configuration changes are required. Rebuild using `docker compose up -d --build`.

### V4.0.2 — Configuration initialization fix

Fixed a first-run IndexedDB bug: a missing configuration matched the old optional-chain equality check and replaced the initialized layout with empty `slots`. Settings are now normalized when loaded, when opening/saving the editor, and before capture. Missing or invalid slot geometry is repaired using the selected layout; valid custom slots and compatible settings are preserved. No browser storage reset or Docker volume removal is necessary.

`npm test` now includes a configuration controller DOM-contract test (using mock elements based on the Svelte component's actual IDs) covering first-run, invalid/empty slots, editing, saving, reopening and resetting. The tests and Python HTTP tests passed; a full compiled Svelte/browser test and Docker rebuild remain unverified in this environment.

### V4.1.0 — Tabbed studio, camera ratios and direct slot resizing

- Studio settings now use five tabs: Capture, AI & gestures, Image layers, Photo style, and Collage layout. The desktop live preview stays beside the controls and Save / Reset stay in the bottom action bar. On smaller screens the preview is in the Collage layout tab; short screens can scroll the active panel only.
- Capture has its own camera aspect ratio (native, 16:9, 3:2, 4:3, 1:1, 3:4, 2:3, 9:16). The live camera frame and the saved shot use a centered crop, without stretching, with ideal camera constraints. If hardware does not provide the requested native ratio, the software crop provides it. Imported photos still use the original image and the collage slot's cover crop. The final collage aspect ratio is independent and also supports 16:9, 4:3 and 5:4 landscape outputs. Earlier configurations default to Native camera, and retain their existing collage ratio and geometry.
- Click any photo slot and drag its center to move it. Drag the edges or eight resize handles to adjust width and height, including rotated slots. The opposite edge/corner is anchored, with a 5% minimum size and normalized layout bounds. Resizing automatically sets the template to Custom; exact percentage and rotation fields remain available. A rotated slot can visually clip at the canvas boundary, as before. The edit handles and selection outline are drawn above decorative overlays only during editing and are never exported.
- Existing one-container deployment, AI, QR routes, stored photos and configuration migration are unchanged. No `.env` file required.

Upgrade by extracting the V4.1.0 patch into the existing project (or merging the full ZIP), then run `docker compose build --no-cache && docker compose up -d --force-recreate`. Hard-refresh the browser. Do not delete the persistent volume.

`npm test` includes independent camera-ratio/crop tests, all eight resize handles, rotated resize and opposite-edge anchoring, layout bounds, controller pointer interactions, return-to-origin, and persistence. These and the server HTTP tests passed. A complete Svelte build could not be run here because npm registry DNS resolution failed; physical webcam, real browser touch interactions, actual AI inference and Docker execution remain unverified.

### V4.1.1 — Larger gesture feedback

The camera now shows a large gesture instruction, a remaining hold timer, a percentage and a high-contrast green progress bar. Only fresh recognition results above the configured confidence threshold advance the bar. Releasing the gesture, dropping below confidence or a stalled camera resets the hold. After 100% a 300 ms confirmation is shown before the existing photo countdown. Manual start, cancel and AI fallback clear the gesture overlay. No settings migration, AI model changes or Docker changes are needed.

Apply the patch to V4.1.0 and rebuild with `docker compose up -d --build`. `npm test` now also verifies the HUD and gesture waiting loop with simulated recognition frames; physical camera inference and compiled browser rendering are not covered by this test.

### V4.2.0 — Branding editor and image-size guide

- Photo style is divided into Photo borders, Caption & fonts and Company logo. Choose one of nine font options: System, Poppins, Montserrat, Playfair Display, Fredoka, Pacifico, Caveat, Bebas Neue or Monospace. The web fonts are installed by npm at build time (Fontsource), and served locally from the same service; no CDN is needed at runtime. Missing fonts or unsupported glyphs fall back to the browser's font stack. Single-weight families use browser-synthesized styles where available.
- Captions support horizontal/vertical position, regular/bold/extra-bold, italic, color, size, outline and shadow. Select Caption in the preview's Edit layer menu and drag to reposition. Font loading is requested before rendering final PNGs.
- Upload one company logo (PNG/JPEG/WebP, max 20 MB; decoded dimensions max 30 million pixels). Select Company logo in the preview's Edit layer menu and drag it; pull a corner to scale proportionally around its center. Numeric size, center coordinates, rotation and opacity are also available. The logo and caption are drawn above the foreground. Elements can intentionally extend beyond the canvas and be clipped; position the center appropriately. Logo width is capped to keep its unrotated height within the canvas. Clear the logo to remove it. Save configuration to persist it in IndexedDB.
- Image layers includes a `?` image-size guide computed from the current collage ratio and resolution. The preview remains available on mobile in Photo style and Collage layout.
- The same canvas renderer is used for editing and export, without selection handles in exported PNGs. Existing settings receive compatible defaults and prior photos are unchanged. No new server, `.env`, or volume changes. Internet is required during build to install the Fontsource dependencies, not at runtime.
- Upgrade from V4.1.1 with the branding patch or full archive. Rebuild with `docker compose build --no-cache && docker compose up -d --force-recreate`, then hard refresh. Tests cover geometry, simulated editor pointer interaction, migration, canvas drawing commands, font loading hooks, image-size calculations and server font MIME routes. The complete npm production build, actual font rendering, physical camera and Docker runtime could not be verified here (npm registry DNS blocked). Fontsource dependencies use compatible 5.x versions; no lockfile was generated.

### V4.3.0 — Smart framing guide

Open Studio settings → Capture → Smart framing guide. The guide is enabled by default (including older saved configurations): outside-frame darkness 55%, blur 8 px, white outline, and decoration preview. It can be disabled entirely, or use darken, blur, both, or outline-only mode. Save configuration to apply changes. If outline-only is selected, leave Show white frame outline checked to see the outline. Blur uses the browser's CSS backdrop-filter and alpha mask; unsupported browsers fall back to darkening in blur-only mode or retain configured darkening in combined mode.

The guide automatically follows the **current photo number**, including the first gesture waiting period and every timed shot. It uses the actual captured pixel dimensions (after the camera aspect ratio crop), the exact rounded collage output dimensions, and the same center-cover crop function as PNG export. Rounded slot corners and clipping at the output canvas edge are included. For rotated slots, the foreground is inverse-rotated onto the upright camera preview. The guide is drawn on a separate overlay; the camera, gesture inference and captured image do not include that overlay. AI preview uses the same normalized capture framing (lower-resolution preview); it is not a guarantee of the final AI segmentation edge or backdrop appearance.

When decoration preview is enabled, the active slot border, foreground PNG with its configured fit/opacity, caption and logo are projected into the camera preview. Amber hatching marks possible occlusion by later photo slots; actual later AI cutouts are unknown until captured. This is a crop/occlusion guide, not face detection. Camera errors, cancellation and finishing clear the overlay. Demo/import modes do not show a live camera guide. No additional inference model, runtime package, Docker service or environment file is needed.

Upgrade from V4.2.0 by applying the framing patch at the existing project root, or merging the complete archive. Rebuild (`docker compose build --no-cache && docker compose up -d --force-recreate`) and hard-refresh. The existing storage database and persistent Docker photo volume remain unchanged.

Verification: `npm test` tests saved settings and 3,072 slot/camera/output geometry combinations, shared crop math, and rotation projections alongside previous tests. `python tests/test_server.py` tests the existing PNG/QR server contract. The optional `python tests/test_framing_browser.py` requires Python Playwright and Chromium (set `CHROMIUM` if the binary is not `/usr/bin/chromium`); it runs the actual browser canvas and capture modules with the static capture markup and synthetic camera stream, covering mask pixels, foreground projection, rotation, corners, overlap, blur setup, guide lifecycle, automatic shot switching, mirroring and clean PNG export. All three passed in the creation environment. Full Svelte production compilation, actual MediaPipe inference, physical webcam and Docker execution remain unverified; the npm registry DNS lookup failed and Docker was unavailable.

### V4.4.0 — Hands-free collage preview and QR controls

After a real webcam session, the results screen reopens the configured camera at a lower preferred resolution (640 × 480) and loads only the existing hand gesture recognizer. The camera thumbnail and status indicate that the camera is active. No additional photos are captured or uploaded from the results camera. Gallery browsing, demo and imported-image sessions do not automatically activate it. The camera and recognizer are closed on leaving the results screen, pausing, hiding the tab, or unloading the page. If permission or AI loading fails, all buttons and QR downloads remain usable.

In **Studio settings → AI & gestures → Hands-free results & QR**, enable or disable results gestures independently from the initial capture gesture. The default is enabled with a two-second hold; the hold can be set from 1–5 seconds, and uses the existing confidence setting. After an initial three-second grace period with a neutral hand interval, use one hand:

- Peace sign: enlarge the current QR or restore the collage view.
- Thumbs up: start another photo session using the configured capture settings.
- Open palm: finish and return to the main menu.

Hold until the progress meter reaches 100%, then lower your hand for approximately 0.7 seconds to confirm. A held pose cannot execute repeatedly. Competing hands, low confidence and stale frames prevent commands or reset progress. All commands keep their manual button equivalents. The QR automatically appears after server save and is directly scannable with a phone; the local Download PNG button intentionally remains manual. No camera or gesture detection is required on the guest's phone. There is no automatic results timeout or deletion.

The existing same-origin QR URLs, photo volume, IndexedDB database and AI assets remain unchanged. For updates from V4.3.0, extract the patch over the project directory and rebuild with `docker compose up -d --build`. Fullscreen is retained on the results screen of a live session if enabled; navigation to the menu or gallery exits it. If fullscreen has already been exited, browser user-activation rules may require a click to re-enter it.

Tests: `npm test`, `python tests/test_server.py`, `python tests/test_framing_browser.py`, `python tests/test_preview_browser.py` (the browser tests require Playwright and Chromium; the new browser test uses static component markup, synthetic video and simulated recognition, not a compiled Svelte bundle or physical camera).
