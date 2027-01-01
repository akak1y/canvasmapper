import { describe, expect, it } from 'vitest';
import { clampViewToBounds } from '../../src/utils/bounds';

const VIEW = { width: 800, height: 600 };
const BOUNDS = { minX: 0, minY: 0, maxX: 256, maxY: 256 };

describe('clampViewToBounds', () => {
    it('leaves an interior view untouched', () => {
        const s = { x: 128, y: 128, zoom: 2 };
        expect(clampViewToBounds(s, VIEW, BOUNDS)).toEqual(s);
    });

    it('clamps a view pushed past the right edge', () => {
        const s = { x: 400, y: 128, zoom: 2 };
        const c = clampViewToBounds(s, VIEW, BOUNDS);
        // halfW = 400 / 4 = 100 -> max center = 156
        expect(c.x).toBe(156);
        expect(c.y).toBe(128);
    });

    it('centers the axis when the view is larger than the bounds', () => {
        const s = { x: 400, y: 128, zoom: -2 };
        const c = clampViewToBounds(s, VIEW, BOUNDS);
        expect(c.x).toBe(128);
        expect(c.y).toBe(128);
    });
});
