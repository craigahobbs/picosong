const S = process.argv[2];
const oldM = await import(`${S}/headlib/lib/measured.js`);
const newM = await import('/Users/craighobbs/src/plunk/lib/measured.js');
const cases = [['organ', 36], ['organ', 72], ['strings', 48], ['strings', 79], ['brass', 60], ['cello', 43], ['flute', 84], ['tuba', 30], ['choir', 60], ['saxophone', 62]];
let tOld = 0, tNew = 0;
for (const [name, note] of cases) {
    let t = performance.now(); const a = oldM.measuredSamples(name, note, 1, 44100, {'seconds': 3}); tOld += performance.now() - t;
    t = performance.now(); const b = newM.measuredSamples(name, note, 1, 44100, {'seconds': 3}); tNew += performance.now() - t;
    let e = 0, p = 0, d = 0; for (let i = 0; i < a.length; i++) { p += a[i] * a[i]; d += (a[i] - b[i]) ** 2; }
    // spectra-level comparison: RMS in 50 ms frames
    let worst = 0; const f = 2205;
    for (let s = 0; s + f <= a.length; s += f) { let x = 0, y = 0; for (let i = s; i < s + f; i++) { x += a[i] * a[i]; y += b[i] * b[i]; } if (x > 1e-8) worst = Math.max(worst, Math.abs(10 * Math.log10(y / x))); }
    console.log(name.padEnd(10), note, `difference ${(10 * Math.log10(d / p)).toFixed(1)} dB of the note, frame level within ${worst.toFixed(2)} dB, lengths ${a.length === b.length}`);
}
console.log(`old ${tOld.toFixed(0)} ms, new ${tNew.toFixed(0)} ms`);
