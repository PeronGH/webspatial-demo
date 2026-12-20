# webspatial-demo

Minimal React + `@webspatial/react-sdk` (`2.0.0`) probe bundled with Bun (`1.5.0`) to inspect undocumented WebSpatial behavior on a real PICO Space Pro.

## Usage

```bash
bun install
bun run dev    # Bun.serve on http://0.0.0.0:5173/ (serves /icons/* and HMR)
bun run build  # Outputs dist/ for Cloudflare Pages (pin BUN_VERSION=1.5.0)
bun check      # Type check (no typescript package needed)
bun lint       # Lint (requires Bun 1.5+)
bun fmt        # Format
```

Bun bundler notes:

- `index.html` references `./public/manifest.webmanifest` (root-relative `/manifest.webmanifest` fails `bun build`) and `--public-path=/` emits root-relative URLs for `pages.dev`.
- `build` copies `public/icons` to `dist/icons` because `bun build` does not copy files referenced only inside `manifest.webmanifest`.
- `bun index.html` only binds `127.0.0.1` and does not serve `/icons/*`, so `dev` runs [serve.ts](serve.ts).

## Findings: PICO Space Pro (2026-12-20)

- **Device / packages:** `swan OS6.3.1` (`B3110`), `com.picoxr.browser` `5.0.0` (`Chrome/138.0.7204.55`), and `com.picoxr.webapp.runtime` `1.0.0` (contains `com.pico.spatial.ui.design.SpatialUIProvider`) is installed.
- **PICO Browser UA:** `Mozilla/5.0 (X11; Linux x86_64; swan OS6.3.1 like Quest) AppleWebKit/537.36 (KHTML, like Gecko) PicoBrowser/5.0.0 Chrome/138.0.7204.55 VR Safari/537.36  OculusBrowser/7.0`
- **Plain LAN HTTP (`http://10.181.155.178:5173/`):** `isSecureContext` was `false` (even though the address bar padlock looked locked), opened in `browser` mode, and showed no standalone/install option. (WSL2 mirrored mode blocked inbound TCP `5173` via Hyper-V Firewall even though `.wslconfig` already had `firewall=false`; a temporary `New-NetFirewallHyperVRule` unblocked it and was removed afterward.)
- **HTTPS (`https://webspatial-demo.pages.dev/`):** `isSecureContext: true`, `display-mode: browser`, manifest returned `200` `application/manifest+json`, both icons returned `200` `image/png`, CDP `Page.getAppManifest` errors `[]`, `Page.getInstallabilityErrors` `[]`, and `onbeforeinstallprompt`, `serviceWorker`, `getInstalledRelatedApps`, and `navigator.xr` were all `true`.
- **SDK recognition in PICO Browser:** `<SpatialBoot>` resolved `ready`, `isSpatialReady()` and `useSpatialReady()` were `false`, `window.webspatialBridge` was `undefined`, and all `WebSpatialRuntime.supports()` checks returned `false` (`@webspatial/react-sdk@2.0.0` requires `PicoWebApp/<ver>` or `WSAppShell/<ver>` to resolve a shell version, so `PicoBrowser/5.0.0` does not match).
- **Window globals matching `/spatial|pico|xr|jsb/i`:** standard WebXR `XR*` interfaces, `DOMMatrixReadOnly` (matches `xr`), `__WEBSPATIAL_REACT_SDK_ENTRY__`, plus Pico-specific `__picoVideoDetectionGeneration` and `_xrMediaPlayer`.
- **No standalone/install entry in PICO Browser `5.0.0`:** neither the toolbar (`back`, `forward`, `reload`, `status`, `url`, `ua`, `bookmark`, `bookmark`, `download`, `menu` via `uiautomator`) nor the overflow menu offered **"Open as standalone app"** / **"Install"** — including on `https://webspatial-playground.vercel.app/` (`display: "standalone"`, `192×192` + `512×512` icons, `xr_main_scene`, 0 manifest/installability errors).
- **Debugging note:** `adb shell screencap -p` failed (`Capturing failed.`), while `uiautomator dump` and Chrome DevTools Protocol (`@weblayer_devtools_remote_<pid>`) worked.
- **Untested next step:** launching directly into `com.picoxr.webapp.runtime` via `@picoxr/pico-cli` (`pico-cli url launch`).
