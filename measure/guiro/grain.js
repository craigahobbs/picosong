// A scrape's grain - its fine envelope (0.25 ms) relative to its slow envelope (5 ms), where it's loud: how much it varies
// (its coefficient of variation), and its strongest period (0.4-6 ms - the ridges)
export function grainStats(x, sr = 44100) {
    const k = 11, K = 220;
    const fine = new Float32Array(x.length), slow = new Float32Array(x.length);
    let acc = 0;
    for (let i = 0; i < x.length; i++) { acc += Math.abs(x[i]) - (i >= k ? Math.abs(x[i - k]) : 0); fine[i] = acc / k; }
    acc = 0;
    for (let i = 0; i < x.length; i++) { acc += fine[i] - (i >= K ? fine[i - K] : 0); slow[i] = acc / K; }
    let top = 0; for (const v of slow) top = Math.max(top, v);
    const r = [];
    for (let i = K; i < x.length; i += 2) { if (slow[i] > 0.2 * top) r.push(fine[i - K / 2] / slow[i]); }
    const m = r.reduce((a, b) => a + b, 0) / r.length;
    const c = r.map((v) => v - m);
    const c0 = c.reduce((a, v) => a + v * v, 0);
    let best = -1, lag = 0;
    for (let L = 9; L < 130; L++) { let s = 0; for (let i = 0; i + L < c.length; i++) s += c[i] * c[i + L]; s /= c0; if (s > best) { best = s; lag = L; } }
    return {'cv': Math.sqrt(c0 / c.length) / m, 'rate': sr / (2 * lag), 'corr': best};
}
