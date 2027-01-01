EN | [RU](docs/i18n/README_RU.md) | [ZH](docs/i18n/README_ZH-CN.md) | [ES](docs/i18n/README_ES.md) | [JA](docs/i18n/README_JA.md) | [PT-BR](docs/i18n/README_PT-BR.md) | [FR](docs/i18n/README_FR.md)

# 🗺️ CanvasMapper

[![npm](https://img.shields.io/npm/v/canvasmapper.svg)](https://www.npmjs.com/package/canvasmapper)
[![npm downloads](https://img.shields.io/npm/dm/canvasmapper.svg)](https://www.npmjs.com/package/canvasmapper)
[![CI](https://github.com/akak1y/canvasmapper/actions/workflows/ci.yml/badge.svg)](https://github.com/akak1y/canvasmapper/actions/workflows/ci.yml)
[![bundle size](https://img.shields.io/badge/bundle%20size-18.0%20kB%20gzip-06d6a0)](https://www.npmjs.com/package/canvasmapper)
[![demo](https://img.shields.io/badge/demo-live-06d6a0)](https://akak1y.github.io/canvasmapper/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> High-performance Canvas map engine for large-scale interactive maps.

Built for maps with thousands of dynamic objects: game admin panels, live radars, dashboards. Everything is drawn on a single canvas - no DOM nodes per marker, no heavy dependencies. Born in production (RAGE MP admin panel).

## ✨ Features

- 🚀 rAF render loop with dirty flag - idle costs ~0 CPU
- 🗺️ Tile rendering: viewport culling, LRU cache, in-flight dedup, LOD clamping, center-out loading
- 🔌 Pluggable sources: URL pyramid, flat matrix, single big image
- 📐 Vector layers: polylines, polygons, circles, GeoJSON import, click hit-testing
- 🎯 Markers & layers with culling, sprite cache and hit-testing (1000+ at 60 FPS)
- 🖱️ Smooth fractional zoom, zoom-to-cursor, inertia, touch & pinch, keyboard nav
- 🧱 `maxBounds` keeps the camera inside a world rectangle
- 📸 `map.snapshot()` exports the current frame as PNG
- 🎨 Zoom controls with CSS theming + built-in attribution - your CSS always wins
- ♿ Retina/HiDPI aware, respects `prefers-reduced-motion`
- 🧰 CLI: slice any image into a tile pyramid
- ⚡ Zero runtime dependencies in the browser; full TypeScript types

## 📦 Install

```bash
npm install canvasmapper
```

Or via script tag (UMD):

```html
<script src="https://unpkg.com/canvasmapper/dist/canvasmapper.umd.js"></script>
```

## 🚀 Quick start

```javascript
import { MapEngine, UrlTileSource } from 'canvasmapper';

const map = new MapEngine(document.getElementById('map'), {
    source: new UrlTileSource({
        urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }),
    maxBounds: { minX: 0, minY: 0, maxX: 256, maxY: 256 },
});
map.setView({ x: 0, y: 0, zoom: 2 });
map.on('zoomend', (view) => console.log('settled at', view.zoom));
```

## 🧰 CLI

```bash
npm install -g canvasmapper
canvasmapper slice -i map.jpg -o ./tiles -s 256 -f jpeg -q 80
```

## 📚 Docs

- [Getting Started](docs/getting-started.md)
- [Tile Sources](docs/tile-sources.md)
- [Controls & CSS Theming](docs/controls-styling.md)
- [API Reference](docs/api-reference.md)

## 🧪 Development

```bash
npm run dev      # demos at http://localhost:3000
npm run test     # vitest watch mode
npm run check    # lint + format + build + build:cli
npm run size     # gzip size + budget gate
```

## 🛣️ Roadmap

- Marker clustering for dense low-zoom views
- PMTiles source (one file, HTTP range requests)
- Object pooling for ephemeral effects (pings, shots)
- Web Worker tile decoding

## 📄 License

MIT © akak1y
