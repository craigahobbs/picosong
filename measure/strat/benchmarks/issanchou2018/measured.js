// The measured side of issanchou2018-frets: Issanchou's measured displacements, and her simulations of them (urls.txt),
// described as the model's are (../../strike.js), written into the benchmark's file (its "measured"'s "analysis") - run
// after ../../../fetch.js.
//
// The WAVs are 20000 samples of silence, then the figure's time origin (within 0.1 ms of the release - see the
// benchmark's "how"); each is peak-normalized, so only ratios are compared (a band's change less the fundamental band's).

import {bands, glide, readWav16} from '../../strike.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../../../script.js';

export function main(args, context) {
    const {root, log} = scriptContext(context);
    const path = `${root}/strat/benchmarks/issanchou2018-frets.json`;
    const bench = JSON.parse(readFileSync(path, 'utf8'));
    const {measured} = bench;
    const analyze = (file) => {
        const {samples, rate} = readWav16(`${root}/strat/benchmarks/issanchou2018/dl/${file}_44p1.wav`);
        const signal = samples.slice(20000);
        const bend = glide(signal, rate, measured.guess, measured.glideTimes);
        return {
            'reference': +bend.reference.toFixed(3),
            'glide': bend.relative.map((value) => +value.toFixed(4)),
            'bands': bands(signal, rate, measured.bandSpan[0], measured.bandSpan[1], measured.bandCentres).map((value) => +value.toFixed(2))
        };
    };
    const analysis = Object.fromEntries(measured.cases.map((entry) => [entry.name, analyze(entry.file)]));
    measured.analysis = analysis;
    // Issanchou's own simulations, described the same way (not compared - the model class's reference, for the report)
    measured.analysisSimulated = Object.fromEntries(measured.cases.map((entry) => [entry.name, analyze(entry.simulated)]));
    writeFileSync(path, `${JSON.stringify(bench, null, 4)}\n`);
    log(JSON.stringify(analysis));
}
runScript(import.meta, main);
