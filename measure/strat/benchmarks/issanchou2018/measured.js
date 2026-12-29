// The measured side of issanchou2018-frets: Issanchou's measured displacements, and her simulations of them (fetch.sh), described as the model's
// are (../../strike.js), written into the benchmark's file (its "measured"'s "analysis") - run after fetch.sh.
//
// The WAVs are 20000 samples of silence, then the figure's time origin (within 0.1 ms of the release - see the
// benchmark's "how"); each is peak-normalized, so only ratios are compared (a band's change less the fundamental band's).

import {readFileSync, writeFileSync} from 'node:fs';
import {bands, glide, readWav16} from '../../strike.js';
import {runScript, scriptContext} from '../../../script.js';

export function main(args, context) {
    const {root, log} = scriptContext(context);
    const path = `${root}/strat/benchmarks/issanchou2018-frets.json`;
    const bench = JSON.parse(readFileSync(path, 'utf8'));
    const m = bench.measured;
    const analyze = (file) => {
        const {samples, rate} = readWav16(`${root}/strat/cache/issanchou2018/${file}.wav`);
        const u = samples.slice(20000);
        const g = glide(u, rate, m.guess, m.glideTimes);
        return {
            'reference': +g.reference.toFixed(3),
            'glide': g.relative.map((x) => +x.toFixed(4)),
            'bands': bands(u, rate, m.bandSpan[0], m.bandSpan[1], m.bandCentres).map((x) => +x.toFixed(2))
        };
    };
    const analysis = Object.fromEntries(m.cases.map((c) => [c.name, analyze(c.file)]));
    m.analysis = analysis;
    // Issanchou's own simulations, described the same way (not compared - the model class's reference, for the report)
    m.analysisSimulated = Object.fromEntries(m.cases.map((c) => [c.name, analyze(c.simulated)]));
    writeFileSync(path, JSON.stringify(bench, null, 4) + '\n');
    log(JSON.stringify(analysis));
}
runScript(import.meta, main);
