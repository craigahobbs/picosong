// The measured side of issanchou2017-glide: Issanchou's measured displacement of a plain G3 plucked on a bench (its
// release 20000 samples in), its fundamental traced as the model's is (../../strike.js), written into the benchmark's
// "measured"'s "analysis" - run after ../../../fetch.js.

import {glide, readWav16} from '../../strike.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from '../../../script.js';

export function main(args, context) {
    const {root, log} = scriptContext(context);
    const path = `${root}/strat/benchmarks/issanchou2017-glide.json`;
    const bench = JSON.parse(readFileSync(path, 'utf8'));
    const {measured} = bench;
    const {samples, rate} = readWav16(`${root}/strat/benchmarks/issanchou2018/dl/${measured.file}_44p1.wav`);
    const bend = glide(samples.slice(20000), rate, measured.guess, measured.glideTimes);
    measured.analysis = {'reference': +bend.reference.toFixed(3), 'glide': bend.relative.map((value) => +value.toExponential(4))};
    writeFileSync(path, `${JSON.stringify(bench, null, 4)}\n`);
    log(JSON.stringify(measured.analysis));
}
runScript(import.meta, main);
