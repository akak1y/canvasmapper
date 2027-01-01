import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const bytes = gzipSync(readFileSync('dist/canvasmapper.es.js')).length;
// Gate and report share the same precision (0.1 kB), so CI can never
// disagree with the number a human reads in the log.
const kb = Math.round((bytes / 1024) * 10) / 10;
console.log(kb.toFixed(1) + ' kB gzip');

const BUDGET_KB = Number(process.env.SIZE_BUDGET_KB ?? 19);
if (kb > BUDGET_KB) {
    console.error(`size budget exceeded: ${kb.toFixed(1)} kB > ${BUDGET_KB} kB`);
    process.exit(1);
}