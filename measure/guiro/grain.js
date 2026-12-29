// A scrape's grain - its fine envelope (0.25 ms) relative to its slow envelope (5 ms), where it's loud: how much it varies
// (its coefficient of variation), and its strongest period (0.4-6 ms - the ridges)
export function grainStats(samples, sr = 44100) {
    // A moving average (of the samples until each one)
    const averaged = (values, size) => {
        let sum = 0;
        return values.map((value, ix) => {
            sum += value - (ix >= size ? values[ix - size] : 0);
            return sum / size;
        });
    };
    const fineSize = 11, slowSize = 220;
    const fine = averaged(samples.map(Math.abs), fineSize), slow = averaged(fine, slowSize);
    const top = slow.reduce((most, value) => Math.max(most, value), 0);
    const ratios = [];
    for (let ix = slowSize; ix < samples.length; ix += 2) {
        if (slow[ix] > 0.2 * top) { ratios.push(fine[ix - slowSize / 2] / slow[ix]); }
    }
    const average = ratios.reduce((total, value) => total + value, 0) / ratios.length;
    const centered = ratios.map((value) => value - average);
    const c0 = centered.reduce((total, value) => total + value * value, 0);
    let best = -1, lag = 0;
    for (let offset = 9; offset < 130; offset++) {
        let sum = 0;
        for (let ix = 0; ix + offset < centered.length; ix++) { sum += centered[ix] * centered[ix + offset]; }
        sum /= c0;
        if (sum > best) { best = sum; lag = offset; }
    }
    return {'cv': Math.sqrt(c0 / centered.length) / average, 'rate': sr / (2 * lag), 'corr': best};
}
