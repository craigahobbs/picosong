// Tension modulation's two fingerprints (the catalogue's level-dependent mechanism): a stretched string's tension rises
// with its amplitude, which (1) glides its pitch down as it fades, and (2) couples its two directions more strongly at a
// large amplitude - does the model, with its tension's modulation (Kirchhoff - Carrier), make two-stage fades grow with
// the dynamic, as the Gretsch's recordings' knees do (detection-controlled: 36%, 51%, 72% at pp, mf, ff)?
// Each note at pp, mf, and ff (the forces' centres), with and without the tension's modulation - the difference is the
// mechanism's; and without either it or the pickup's nonlinearity (its flux law) - a linear model, whose knees can't
// depend on the dynamic.
//
// usage: node tension.mjs  -> its report, and tension.json

import {measureNote} from './measures.mjs';
import {renderNote} from './engine.mjs';
import {writeFileSync} from 'node:fs';

const OPEN = [64, 59, 55, 50, 45, 40];
const FRETS = [0, 3, 7, 12, 17, 22];
const out = [];
for (const dynamic of ['pp', 'mf', 'ff']) {
    for (const [noTension, noNonlinear] of [[false, false], [true, false], [true, true]]) {
        const rows = [];
        for (let ix = 0; ix < 6; ix++) {
            for (const fret of FRETS) {
                const {samples} = renderNote(ix, fret, dynamic, 'centre', {'seconds': 3.2, noTension, noNonlinear});
                const m = measureNote(samples, OPEN[ix] + fret);
                const ps = m.partials.filter((p) => p.f < 4000 && p.slope1 > -199);
                rows.push({'string': ix, fret, 'glide': m.glide?.cents ?? null, 'partials': ps.length, 'knees': ps.filter((p) => p.slope2 > p.slope1 + 1 && p.knee > 0.02).length});
            }
        }
        const partials = rows.reduce((s, r) => s + r.partials, 0), knees = rows.reduce((s, r) => s + r.knees, 0);
        const glides = rows.map((r) => r.glide?.[0]).filter((g) => g !== undefined && g !== null).sort((a, b) => a - b);
        const glides1 = rows.map((r) => r.glide?.[2]).filter((g) => g !== undefined && g !== null).sort((a, b) => a - b);
        const med = (v) => v[v.length >> 1];
        out.push({dynamic, noTension, noNonlinear, partials, knees, 'glide003': med(glides), 'glide01': med(glides1), 'glideMax': glides[glides.length - 1], rows});
        console.log(`${dynamic} ${noTension ? 'without' : 'with   '} the tension's modulation${noNonlinear ? ', a linear pickup' : ''}: knees ${knees}/${partials} (${(100 * knees / partials).toFixed(0)}%); the glide at 0.03 s median ${med(glides).toFixed(1)} cents (largest ${glides[glides.length - 1].toFixed(1)}), at 0.1 s ${med(glides1).toFixed(1)}`);
    }
}
writeFileSync(new URL('tension.json', import.meta.url), JSON.stringify(out));
