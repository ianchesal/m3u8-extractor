# m3u8-extractor

A lightweight Firefox Manifest V3 extension that extracts `.m3u8` (HLS) stream URLs from webpages on demand.

## Features

- **Click-to-arm capture** — zero background recording on unarmed tabs. Arm a tab when you want to capture, or click **Start & reload** to arm and refresh in one step.
- **Network-level detection** — intercepts `.m3u8` requests via Firefox's `webRequest` API (matching both `.m3u8` URL paths and HLS `Content-Type` headers like `application/vnd.apple.mpegurl`), including streams served from third-party CDNs.
- **Passive only** — never makes extra network requests, so single-use signed URLs aren't invalidated.
- **One-click copy** — copy the raw `.m3u8` URL, or a ready-to-run `yt-dlp` or `ffmpeg` command pre-populated with captured `Referer`, `Origin`, and `User-Agent` headers (cookies are never included).
- **Ephemeral by design** — armed tab state and captured URLs live only in session memory (`browser.storage.session`), clear automatically on top-level navigation, and vanish when the tab or browser closes.

## Installation

Download the latest Mozilla-signed `.xpi` from https://github.com/ianchesal/m3u8-extractor/releases — clicking the `.xpi` asset in Firefox installs it directly.

## Usage

1. Click the **m3u8-extractor** toolbar icon on the tab you want to inspect.
2. Click **Start capturing** (or **Start & reload** if the player already loaded its manifest).
   - On first use, Firefox will ask you to grant host permission (`<all_urls>`) so the extension can observe `.m3u8` requests from third-party video CDNs.
3. Play the video. The toolbar badge shows `ON` while armed and updates with the count of detected `.m3u8` URLs.
4. Click the toolbar icon to copy any captured URL, `yt-dlp` command, or `ffmpeg` command.
5. Click **Stop** (or close the tab) to disarm.

## Development

Requires Node.js 20+ and Firefox 120+.

```bash
npm install
npm run check
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run build` | Bundle TypeScript and copy static assets into `dist/` |
| `npm run watch` | Rebuild automatically on file changes |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run Vitest unit tests |
| `npm run lint:ext` | Validate the built extension with `web-ext lint` |
| `npm run check` | Run typecheck, tests, build, and `web-ext lint` |
| `npm run package` | Build and package a distributable `.zip` in `web-ext-artifacts/` |
| `npm run start:firefox` | Launch a temporary Firefox profile with the extension loaded |

### Loading Temporarily in Firefox

1. Run `npm run build`.
2. Open `about:debugging#/runtime/this-firefox` in Firefox.
3. Click **Load Temporary Add-on…** and select `dist/manifest.json`.

### Releasing a Signed `.xpi`

1. Bump `version` in both `package.json` and `src/manifest.json` (AMO rejects re-signing an existing version), and merge to `main`.
2. Tag and push `vX.Y.Z` (for example, `git tag v0.1.0 && git push origin v0.1.0`).
3. The `Release` workflow verifies the tag matches both version fields, runs `npm run check`, signs via `web-ext sign --channel=unlisted` using the `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` repository secrets, and attaches the signed `.xpi` and `SHA256SUMS.txt` to a GitHub Release.

## License

[MIT](LICENSE) © 2026 Ian Chesal
