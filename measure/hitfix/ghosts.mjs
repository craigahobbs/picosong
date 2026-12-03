// Ghost tones - a tone within one and a half bins of its fit window of a louder tone, and within 10 dB of
// it: its fit measured the louder one's. node ghosts.mjs [lib path]
const LIB = process.argv[2] ?? '/Users/craighobbs/src/plunk/lib';
const malletData = {};
for (const name of ['marimba', 'xylophone', 'vibraphone', 'glockenspiel', 'bell', 'kalimba', 'timpani', 'musicBox']) { malletData[name] = (await import(`${LIB}/${name}Data.js`))[`${name}Data`]; }
const {drumData} = await import(`${LIB}/drumData.js`);
const SR = 44100;
const lobe = (f) => 1.5 * SR / Math.min(8192, Math.max(1024, 2 ** Math.ceil(Math.log2(4 * SR / f))));
const ghosts = (tones) => {   // tones: [[frequency, level]...]
    const out = [];
    for (const [f, l] of tones) for (const [g, m] of tones) if (g !== f && m >= l && m - l < 10 && Math.abs(g - f) < lobe(f)) { out.push(`${f.toFixed(0)}~${g.toFixed(0)}`); break; }
    return out;
};
const report = (name, hits) => { const bad = hits.filter(([, t]) => ghosts(t).length); console.log(name.padEnd(12), `${bad.length}/${hits.length} hits`, bad.slice(0, 4).map(([k, t]) => `${k}: ${ghosts(t).join(',')}`).join('  ')); };
for (const [name, hits] of Object.entries(malletData)) report(name, hits.map(([note, d, tones]) => { const f = 440 * 2 ** ((note - 69) / 12); const t = []; for (let i = 0; i < tones.length; i += 5) t.push([tones[i] * f, tones[i + 1]]); return [`${note}/${d}`, t]; }));
for (const [name, hits] of Object.entries(drumData)) report(name, hits.map((hit, d) => { const tones = hit[0]; const t = []; for (let i = 0; i < tones.length; i += 5) t.push([tones[i], tones[i + 1]]); return [`${d}`, t]; }));
