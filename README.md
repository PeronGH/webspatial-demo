# webspatial-demo

Minimal React + `@webspatial/react-sdk` (`2.0.0`) probe bundled with Bun (`1.5.0`) to inspect [undocumented WebSpatial behavior on a real PICO Space Pro](docs/pico-space-pro.md).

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
