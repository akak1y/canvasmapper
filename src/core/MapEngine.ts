import { InputController } from '../input/InputController';
import type { Point } from '../types';
import { clamp } from '../utils/math';
import { clampViewToBounds, type WorldBounds } from '../utils/bounds';
import { Camera, type ViewState } from './Camera';
import { EventEmitter } from './EventEmitter';
import { Renderer } from './Renderer';
import { Viewport } from './Viewport';
import { TileManager } from '../tiles/TileManager';
import type { TileSource } from '../tiles/TileSource';
import { UrlTileSource } from '../tiles/UrlTileSource';
import { Controls, type ControlsOptions } from '../controls/Controls';
import { LayerManager } from '../layers/LayerManager';
import type { MarkerLayer } from '../layers/MarkerLayer';
import type { LayerOptions } from '../layers/MarkerLayer';
import { VectorLayer, type VectorLayerOptions } from '../layers/VectorLayer';

export interface MapEngineOptions {
    tileSize?: number;
    urlTemplate?: string;
    minZoom?: number;
    maxZoom?: number;
    zoom?: {
        /** Fractional, animated zoom. Default: true */
        smooth?: boolean;
        /** Step for zoomIn()/zoomOut(). Default: 1 */
        step?: number;
    };
    /** Custom tile source; defaults to UrlTileSource built from urlTemplate */
    source?: TileSource;
    /** Zoom/reset buttons: false to disable, or an options object */
    controls?: boolean | ControlsOptions;
    /** World rectangle the viewport may never leave (world units) */
    maxBounds?: WorldBounds;
    /** false = crisp nearest-neighbour scaling for pixel-art maps. Default: true */
    tileSmoothing?: boolean;
    /** Arrow keys pan, +/- zoom, Home resets. Default: true */
    keyboard?: boolean;
    /** Overrides source.attribution for the attribution control */
    attribution?: string;
}

interface ResolvedOptions {
    tileSize: number;
    urlTemplate: string;
    minZoom: number;
    maxZoom: number;
    smoothZoom: boolean;
    zoomStep: number;
    maxBounds: WorldBounds | null;
    tileSmoothing: boolean;
    keyboard: boolean;
}

const END_EVENT_DELAY = 150;

/**
 * Main entry point of CanvasMapper.
 * Orchestrates viewport, camera, input and the render loop.
 */
export class MapEngine extends EventEmitter {
    private readonly viewport: Viewport;
    private readonly camera: Camera;
    private readonly renderer: Renderer;
    private readonly input: InputController;
    private readonly options: ResolvedOptions;
    private readonly tiles: TileManager;
    private readonly controls: Controls | null;
    private readonly layers = new LayerManager();
    /** Vector layers shared with the renderer by reference - additions sort in place. */
    private readonly vectors: VectorLayer[] = [];
    private homeView: ViewState = { x: 0, y: 0, zoom: 0 };

    private dirty = true;
    private raf = 0;
    private lastTime = 0;
    private targetZoom: number;
    private zoomAnchor: Point;
    private inertia: Point | null = null;

    private moveEndTimer = 0;
    private zoomEndTimer = 0;
    private lastZoomEnd: number;
    private reducedMotion = false;
    private motionQuery: MediaQueryList | null = null;

    constructor(container: HTMLElement, options: MapEngineOptions = {}) {
        super();
        this.options = {
            tileSize: options.tileSize ?? 256,
            urlTemplate: options.urlTemplate ?? '/tiles/{z}/{x}_{y}.png',
            minZoom: options.minZoom ?? 0,
            maxZoom: options.maxZoom ?? 18,
            smoothZoom: options.zoom?.smooth ?? true,
            zoomStep: options.zoom?.step ?? 1,
            maxBounds: options.maxBounds ?? null,
            tileSmoothing: options.tileSmoothing ?? true,
            keyboard: options.keyboard ?? true,
        };

        this.viewport = new Viewport(container);
        this.camera = new Camera({
            minZoom: this.options.minZoom,
            maxZoom: this.options.maxZoom,
        });
        const source = options.source ?? new UrlTileSource({ urlTemplate: this.options.urlTemplate });
        this.tiles = new TileManager(source, this.options.tileSize, () => {
            this.dirty = true;
        });
        this.layers.onRequestRedraw = () => {
            this.dirty = true;
        };
        // Pass the SAME vectors array to the renderer - later additions are seen automatically.
        this.renderer = new Renderer(this.viewport, this.camera, this.tiles, this.layers, this.vectors);
        this.renderer.tileSmoothing = this.options.tileSmoothing;
        this.targetZoom = this.camera.getViewState().zoom;
        this.lastZoomEnd = this.targetZoom;
        this.zoomAnchor = this.center();

        // Respect the OS-level motion preference: no easing, no inertia.
        if (typeof matchMedia === 'function') {
            this.motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
            this.reducedMotion = this.motionQuery.matches;
            this.motionQuery.addEventListener('change', this.onMotionChange);
        }

        if (this.options.keyboard) {
            this.viewport.canvas.tabIndex = 0;
            this.viewport.canvas.addEventListener('keydown', this.onKey);
        }

        this.input = new InputController(this.viewport.canvas, {
            onPanStart: () => {
                this.inertia = null;
            },
            onPan: (dx, dy) => {
                this.camera.panByScreen(dx, dy);
                this.applyBounds();
                this.dirty = true;
            },
            onPanEnd: (velocity) => {
                if (!this.reducedMotion && Math.hypot(velocity.x, velocity.y) > 0.05) this.inertia = velocity;
            },
            onZoom: (delta, anchor) => this.applyZoom(delta, anchor),
            onTap: (screen) => {
                // screen is already in canvas-local coords (TouchStrategy.toLocal / mouse click offset)
                const world = this.screenToWorld(screen);
                const marker = this.layers.hitTest(screen, this.camera, this.viewport.size);
                if (marker) {
                    this.emit('marker:click', { marker, screen, world });
                    marker.layer?.emit('click', marker);
                } else {
                    // Vector hit-test (top layer first)
                    const z = this.camera.getViewState().zoom;
                    for (let i = this.vectors.length - 1; i >= 0; i--) {
                        const v = this.vectors[i];
                        if (!v.visible) continue;
                        const shape = v.hitTest(world, 4, z);
                        if (shape) {
                            this.emit('vector:click', { layer: v, shape, screen, world });
                            break;
                        }
                    }
                }
                this.emit('click', { screen, world, marker });
            },
        });
        const controlsRaw = options.controls ?? true;
        const controlsOptions: ControlsOptions = typeof controlsRaw === 'boolean' ? { enabled: controlsRaw } : controlsRaw;
        const attribution = controlsOptions.attribution ?? options.attribution ?? source.attribution;
        this.controls = controlsOptions.enabled === false ? null : new Controls(this, container, { ...controlsOptions, attribution });

        this.viewport.onResize = () => {
            this.applyBounds();
            this.dirty = true;
        };
        this.raf = requestAnimationFrame(this.frame);
    }

    /** Current view: world-space center + fractional zoom */
    getView(): ViewState {
        return this.camera.getViewState();
    }

    setView(state: Partial<ViewState>): void {
        this.camera.setViewState(state);
        if (state.zoom !== undefined) this.targetZoom = this.camera.getViewState().zoom;
        this.zoomAnchor = this.center();
        this.applyBounds();
        this.dirty = true;
        this.homeView = this.camera.getViewState();
    }

    zoomIn(): void {
        this.applyZoom(this.options.zoomStep, this.center());
    }

    zoomOut(): void {
        this.applyZoom(-this.options.zoomStep, this.center());
    }

    /** Return to the last explicitly set view */
    resetView(): void {
        this.setView({ ...this.homeView });
    }

    getOptions(): Readonly<ResolvedOptions> {
        return this.options;
    }

    worldToScreen(point: Point): Point {
        return this.camera.worldToScreen(point, this.viewport.size);
    }

    screenToWorld(point: Point): Point {
        return this.camera.screenToWorld(point, this.viewport.size);
    }

    /**
     * PNG data URL of the current frame.
     * Returns null (with a warning) when cross-origin tiles taint the canvas:
     * use a CORS-enabled tile server plus UrlTileSource crossOrigin option.
     */
    snapshot(): string | null {
        try {
            this.renderer.render();
            return this.viewport.canvas.toDataURL('image/png');
        } catch {
            console.warn(
                'CanvasMapper: snapshot blocked by cross-origin tiles. ' + 'Use CORS-enabled tiles and set crossOrigin on the source.'
            );
            return null;
        }
    }

    destroy(): void {
        cancelAnimationFrame(this.raf);
        clearTimeout(this.moveEndTimer);
        clearTimeout(this.zoomEndTimer);
        this.input.destroy();
        this.viewport.canvas.removeEventListener('keydown', this.onKey);
        this.motionQuery?.removeEventListener('change', this.onMotionChange);
        this.viewport.destroy();
        this.controls?.destroy();
    }

    /** Create a marker layer (drawn in z-index order) */
    createLayer(name: string, options: LayerOptions = {}): MarkerLayer {
        return this.layers.createLayer(name, options);
    }

    /** Create a vector layer for polylines, polygons and circles */
    createVectorLayer(name: string, options: VectorLayerOptions = {}): VectorLayer {
        const layer = new VectorLayer(name, options);
        layer.onRequestRedraw = () => {
            this.dirty = true;
        };
        this.vectors.push(layer);
        this.vectors.sort((a, b) => a.zIndex - b.zIndex);
        this.dirty = true;
        return layer;
    }

    private center(): Point {
        const size = this.viewport.size;
        return { x: size.width / 2, y: size.height / 2 };
    }

    private applyBounds(): void {
        if (!this.options.maxBounds) return;
        const s = this.camera.getViewState();
        const c = clampViewToBounds(s, this.viewport.size, this.options.maxBounds);
        if (c.x !== s.x || c.y !== s.y) this.camera.setViewState({ x: c.x, y: c.y });
    }

    private onMotionChange = (e: MediaQueryListEvent): void => {
        this.reducedMotion = e.matches;
        if (e.matches) this.inertia = null;
        this.dirty = true;
    };

    private onKey = (e: KeyboardEvent): void => {
        const step = e.shiftKey ? 240 : 80;
        switch (e.key) {
            case 'ArrowLeft':
                this.camera.panByScreen(step, 0);
                break;
            case 'ArrowRight':
                this.camera.panByScreen(-step, 0);
                break;
            case 'ArrowUp':
                this.camera.panByScreen(0, step);
                break;
            case 'ArrowDown':
                this.camera.panByScreen(0, -step);
                break;
            case '+':
            case '=':
                this.zoomIn();
                break;
            case '-':
            case '_':
                this.zoomOut();
                break;
            case 'Home':
                this.resetView();
                break;
            default:
                return;
        }
        e.preventDefault();
        this.applyBounds();
        this.dirty = true;
    };

    private applyZoom(delta: number, anchor: Point): void {
        this.zoomAnchor = anchor;
        const next = clamp(this.targetZoom + delta, this.options.minZoom, this.options.maxZoom);
        this.targetZoom = next;
        if (!this.options.smoothZoom || this.reducedMotion) {
            this.camera.zoomAt(anchor, this.viewport.size, next);
            this.applyBounds();
            this.dirty = true;
        }
        // smooth mode: the render loop eases towards targetZoom itself
    }

    /** Debounced moveend/zoomend: fired once the view settles for 150ms */
    private scheduleEndEvents(): void {
        clearTimeout(this.moveEndTimer);
        this.moveEndTimer = window.setTimeout(() => this.emit('moveend', this.getView()), END_EVENT_DELAY);
        const zoom = this.camera.getViewState().zoom;
        if (zoom !== this.lastZoomEnd) {
            clearTimeout(this.zoomEndTimer);
            this.zoomEndTimer = window.setTimeout(() => {
                this.lastZoomEnd = this.camera.getViewState().zoom;
                this.emit('zoomend', this.getView());
            }, END_EVENT_DELAY);
        }
    }

    /** The heartbeat: rAF loop with dirty flag, smooth zoom and inertia */
    private frame = (now: number): void => {
        this.raf = requestAnimationFrame(this.frame);
        const dt = this.lastTime ? Math.min(50, now - this.lastTime) : 16;
        this.lastTime = now;
        let active = this.dirty;

        // 1) ease current zoom towards the target (fractional smooth zoom)
        const zoom = this.camera.getViewState().zoom;
        const diff = this.targetZoom - zoom;
        if (Math.abs(diff) > 0.0005) {
            // Frame-rate independent exponential smoothing
            const t = 1 - Math.pow(0.001, dt / 1000);
            this.camera.zoomAt(this.zoomAnchor, this.viewport.size, zoom + diff * t);
            active = true;
        }

        // 2) inertia after a drag release
        if (this.inertia) {
            this.camera.panByScreen(this.inertia.x * dt, this.inertia.y * dt);
            const decay = Math.pow(0.5, dt / 120); // speed halves every 120ms
            this.inertia.x *= decay;
            this.inertia.y *= decay;
            if (Math.hypot(this.inertia.x, this.inertia.y) < 0.02) this.inertia = null;
            active = true;
        }

        if (active) {
            this.applyBounds();
            this.renderer.render();
            this.dirty = false;
            this.emit('viewchange', this.getView());
            this.scheduleEndEvents();
        }
    };
}
