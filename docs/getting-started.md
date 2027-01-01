# Getting Started

## Install

```bash
npm install canvasmapper        # stable (1.x)
```

Or via script tag (UMD build):

```html
<script src="https://unpkg.com/canvasmapper/dist/canvasmapper.umd.js"></script>
<script>
    const map = new CanvasMapper.MapEngine(document.getElementById('map'));
</script>
```

## First map

```javascript
import { MapEngine, UrlTileSource } from 'canvasmapper';

const map = new MapEngine(document.getElementById('map'), {
    minZoom: 0,
    maxZoom: 10,
    source: new UrlTileSource({ urlTemplate: '/tiles/{z}/{x}_{y}.png' }),
});

map.setView({ x: 0, y: 0, zoom: 2 });
map.on('click', (e) => console.log(e.world));
```

The container needs an explicit CSS size; the engine fills it completely and reacts to resizes automatically.

## Keeping the camera in a region

Pass `maxBounds` (world units) so users can never pan into empty space — handy for regional radars and admin panels:

```javascript
const map = new MapEngine(el, {
    source,
    maxBounds: { minX: 0, minY: 0, maxX: 256, maxY: 256 },
});
```

## Settled-view events

`viewchange` fires every frame. For data fetching (load players in this region, debounced), use `moveend` / `zoomend`, which fire once the camera stops:

```javascript
map.on('zoomend', (view) => fetchRegion(view));
```

## Exporting a frame

```javascript
const png = map.snapshot(); // data URL, or null if tiles taint the canvas
```

For OSM or other cross-origin tiles, enable CORS on the source (`crossOrigin: 'anonymous'`) so the canvas stays untainted.

## Slicing your own map

```bash
npm install -g canvasmapper
canvasmapper slice -i map.jpg -o ./tiles -s 256 -f jpeg -q 80
```

Then point `UrlTileSource` at the output folder:

```javascript
source: new UrlTileSource({ urlTemplate: '/tiles/{z}/{x}_{y}.jpeg' });
```

See [tile-sources.md](tile-sources.md) for all source types, [controls-styling.md](controls-styling.md) for theming the buttons and [api-reference.md](api-reference.md) for vector layers and projection helpers.
