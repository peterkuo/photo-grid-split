# Grid Splitter

Split photos into Instagram profile grids (`3×3`, `3×2`, `3×1`, `2×2`) or seamless horizontal panorama carousels (`2`–`10` slides) and download them as a numbered ZIP — 100% locally in your browser with zero ads, zero logins, and zero uploads.

Live site (pending first GitHub Pages publish): `https://peterkuo.github.io/photo-grid-split/`

Shared directory: `https://peterkuo.github.io/webApps/`

## Features

- **Profile Grid & Seamless Carousel**: Switch between Instagram profile grids (`3×3`, `3×2`, `3×1`, `2×2`) and seamless panorama swipe carousels (`2`–`10` slides).
- **Modern Aspect Ratios**: Export at `1080×1350` (`4:5`), `1080×1440` (`3:4`), or `1080×1080` (`1:1`).
- **Interactive Framing**: Drag to pan, scroll or pinch to zoom, use keyboard arrows / `+`/`−`, rotate 90°, switch **Fill / Fit** (with white or dark mat), and toggle numbered cut guides.
- **Smart Upload Order**: Automatically numbers grid slices in posting order (`01` bottom-right → `09` top-left) or reading order (`1→N`), so files line up on your profile effortlessly.
- **Pure-JS ZIP & Single-Tile Downloads**: Zero-dependency client-side ZIP packager (JPG or PNG), plus tap any preview tile to save it individually.
- **iOS Safari Memory Safe**: Large camera photos are scaled cleanly to a `4096 px` max working edge, and slices are rendered one tile at a time on a reusable canvas.
- **Ready Out of the Box**: Includes 3 locally rendered photographic-style sample scenes (no downloads or network required) so you can try slicing immediately.

## Privacy & Page Views

All image decoding, cropping, slicing, and ZIP packaging happen strictly inside your browser memory. Photos never leave your device.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/photo-grid-split/`. The request uses a fixed title and a random cache buster and excludes URL parameters, fragments, user input, and files. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and Offline Use

Browser tabs check for a new release when opened or reloaded. An installed app keeps a separate copy and only updates via **? → Check for updates and install**. Both modes work offline using their last complete copy.

Press `Ctrl+S` / `⌘S` or open **? → Download offline HTML** to save a standalone portable HTML copy. Downloaded HTML files never update themselves even online.

- **iPhone / iPad**: Open in Safari → Share → **Add to Home Screen**.
- **Android**: Open in Chrome → `⋮` → **Install** or **Add to Home screen**.

Supports 18 languages automatically using your browser's primary language (English fallback when unsupported). Only language and layout preferences are stored locally.

## Version History

Open **?** and expand **Version history** while online to open or download archived releases independently.

## Development

Requires Node.js 22.15+ (or 24+) and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Fill all 18 localized names in `tools/directory-names.json` before publishing (completed for `v001`). On an authorized release, publish clean `main` with `node tools/publish.mjs` or `node ../webapp-kit/tools/publish-app.mjs photo-grid-split --publish`.

## Author and License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
