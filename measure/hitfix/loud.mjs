// Each drum hit's loudness (its first 0.3 s, as normalize.mjs measures it) in a lib, against -20 dB
const lib = process.argv[2];
const {measuredDrums, measuredHitSamples} = await import(`${lib}/measured.js`);
// normalize.mjs's loudness - copied, since importing normalize.mjs runs it
const {spectrum} = await import('/private/tmp/claude-501/-Users-craighobbs-src-plunk/2ad1daac-b55d-4de3-ac39-c03516e9f460/scratchpad/drums/dsp.mjs');
function loudness(samples) {
    let energy = 0;
    for (let start = 0; start < 0.3 * 44100; start += 1024) { const mag = spectrum(samples, start, 2048); for (let k = 1; k < mag.length; k++) { energy += mag[k] ** 2; } }
    return 10 * Math.log10(energy + 1e-20);
}
let worst = 0;
const out = measuredDrums.map((name) => { const l = [0, 1, 2].map((d) => loudness(measuredHitSamples(name, d, 44100)) + 20); worst = Math.max(worst, ...l.map(Math.abs)); return `${name} ${l.map((v) => v.toFixed(1)).join('/')}`; });
console.log(out.join('; ')); console.log('worst', worst.toFixed(1));
