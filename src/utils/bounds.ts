import type { ViewState } from '../core/Camera';
import type { Size } from '../types';

export interface WorldBounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}

/**
 * Keeps the viewport inside a world rectangle.
 * When the view is larger than the bounds on an axis, the center snaps
 * to the bounds center on that axis instead of fighting the clamp.
 */
export function clampViewToBounds(state: ViewState, view: Size, bounds: WorldBounds): ViewState {
    const scale = Math.pow(2, state.zoom);
    const halfW = view.width / 2 / scale;
    const halfH = view.height / 2 / scale;
    const bw = bounds.maxX - bounds.minX;
    const bh = bounds.maxY - bounds.minY;

    const x = halfW * 2 >= bw ? (bounds.minX + bounds.maxX) / 2 : Math.min(Math.max(state.x, bounds.minX + halfW), bounds.maxX - halfW);
    const y = halfH * 2 >= bh ? (bounds.minY + bounds.maxY) / 2 : Math.min(Math.max(state.y, bounds.minY + halfH), bounds.maxY - halfH);

    return { x, y, zoom: state.zoom };
}
