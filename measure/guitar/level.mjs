import {measuredSamples} from '/Users/craighobbs/src/plunk/lib/measured.js';
const rms = (s, a, b) => { let p = 0; for (let i = a; i < b; i++) p += s[i] * s[i]; return Math.sqrt(p / (b - a)); };
for (const note of [40, 48, 55, 60, 67, 72, 79, 84]) {
    const row = [note];
    for (const [name, tilt] of [['piano', 0], ['guitar', 0], ['guitar', 3]]) {
        const t0 = performance.now();
        const s = measuredSamples(name, note, 1, 44100, {tilt});
        let nan = 0; for (const v of s) if (!Number.isFinite(v)) nan++;
        row.push(`${name}${tilt}: rms ${(20 * Math.log10(rms(s, 0, 22050))).toFixed(1)} len ${(s.length / 44100).toFixed(1)}s ${(performance.now() - t0).toFixed(0)}ms${nan ? ' NAN' : ''}`);
    }
    console.log(row.join(' | '));
}
