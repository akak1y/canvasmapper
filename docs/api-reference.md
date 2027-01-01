# API Reference (v1.2.x)

## MapEngine

```ts
new MapEngine(container: HTMLElement, options?: MapEngineOptions)
```

Options:

- `tileSize` (default 256)
- `urlTemplate` (default `/tiles/{z}/{x}_{y}.png`, used only when no `source`)
- `minZoom` / `maxZoom`
- `zoom: { smooth, step }`
- `source` — a `TileSource`; defaults to `UrlTileSource` from `urlTemplate`
- `controls` — `false` or a `ControlsOptions` object
- `maxBounds` — `{ minX, minY, maxX, maxY }` in world units; the viewport can never leave this rectangle. When the view is larger than the bounds on an axis, the center snaps to the bounds center on that axis
- `tileSmoothing` (default `true`) — `false` = crisp nearest-neighbour scaling for pixel-art maps
- `keyboard` (default `true`) — arrows pan (Shift = fast), `+`/`-` zoom, `Home` resets; the canvas becomes focusable
- `attribution` — HTML string shown in the attribution control; overrides `source.attribution`

Methods: `setView`, `getView`, `zoomIn`, `zoomOut`, `resetView`, `createLayer(name, opts)`, `createVectorLayer(name, opts)`, `snapshot()`, `worldToScreen`, `screenToWorld`, `getOptions`, `on`/`off`, `destroy`.

`snapshot()` returns a PNG data URL of the current frame, or `null` (with a console warning) when cross-origin tiles taint the canvas — use a CORS-enabled tile server plus `UrlTileSource.crossOrigin` to make it work.

Events:

- `viewchange` (ViewState) — fires every frame the camera moves
- `moveend` (ViewState) — debounced, fires 150 ms after the camera settles
- `zoomend` (ViewState) — debounced, fires 150 ms after zooming settles
- `click` ({ screen, world, marker })
- `marker:click` ({ marker, screen, world })
- `vector:click` ({ layer, shape, screen, world })

`prefers-reduced-motion: reduce` disables smooth zoom and inertia automatically.

## Layers & markers

```ts
const layer = map.createLayer('players', { zIndex: 2, visible: true });
const marker = layer.addMarker({ x, y, icon?, label?, color?, size?, data? });

marker.setPosition(x, y);
marker.update({ label: 'p2' });
marker.remove();
layer.hide(); layer.show(); layer.clear();
layer.on('click', (marker) => ...);
```

Markers are drawn in screen pixels (constant size across zooms); only visible markers are rendered (viewport culling).

## Vector layers

```ts
const vec = map.createVectorLayer('ops', { zIndex: 1 });

vec.addPolyline([{ x, y }, ...], { strokeColor, strokeWidth, dash }, data);
vec.addPolygon([{ x, y }, ...], { strokeColor, strokeWidth, fillColor, fillOpacity }, data);
vec.addCircle({ x, y }, radius, style, data);
vec.addGeoJSON(featureCollectionOrGeometry, style, data); // lon/lat input

vec.remove(shape);
vec.clear();
vec.hide(); vec.show();
```

Shapes live in world units; stroke widths are screen-constant (px). Off-viewport shapes are culled by bbox before any path building. `addGeoJSON` supports LineString / MultiLineString / Polygon / MultiPolygon (holes ignored in v1). Clicks emit `vector:click` with the topmost shape under the pointer.

## Projection helpers

```ts
import { lonLatToWorld, worldToLonLat } from 'canvasmapper';

const { x, y } = lonLatToWorld(37.617, 55.756); // Web Mercator → world units
const { lon, lat } = worldToLonLat({ x, y }); // inverse
```

World units are the 256×256 z0 pixel space.

## Camera math

World units are abstract; `scale = 2^zoom` pixels per world unit. `worldToScreen` / `screenToWorld` convert points; `setView` accepts fractional zoom.
