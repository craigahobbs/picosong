// The measured side of issanchou2017-glide: Issanchou's measured displacement of a plain G3 plucked on a bench (its
// release 20000 samples in), its fundamental traced as the model's is (../../strike.js), written into the benchmark's
// "measured"'s "analysis" - run after fetch.sh.

import {readFileSync, writeFileSync} from 'node:fs';
import {glide, readWav16} from '../../strike.js';
import {runScript, scriptContext} from '../../../script.js';

export function main(args, context) {
    const {root, log} = scriptContext(context);
    const path = `${root}/strat/benchmarks/issanchou2017-glide.json`;
    const bench = JSON.parse(readFileSync(path, 'utf8'));
    const m = bench.measured;
    const {samples, rate} = readWav16(`${root}/strat/cache/issanchou2018/${m.file}.wav`);
    const g = glide(samples.slice(20000), rate, m.guess, m.glideTimes);
    m.analysis = {'reference': +g.reference.toFixed(3), 'glide': g.relative.map((x) => +x.toExponential(4))};
    writeFileSync(path, JSON.stringify(bench, null, 4) + '\n');
    log(JSON.stringify(m.analysis));
}
runScript(import.meta, main);
