// The fit's searches - bounded, one value at a time (each value's own features decide it, and a value that its
// features don't decide stays where it was: a search keeps its start unless another point is better).

// A golden-section search of an async function on [lo, hi], from a start: the start and the ends are evaluated, then
// the bracket around the best is narrowed "steps" times -> {x, loss, evaluations: [[x, loss]]}. log: search in log x.
// gain: the value moves from its start only if the loss falls by more than this share of the start's (a value that its
// features don't decide stays, and doesn't drift to an end of its range on a difference that's nothing).
export async function golden(lossOf, lo, hi, start, {steps = 8, log = false, gain = 0} = {}) {
    const to = log ? Math.log : (value) => value, from = log ? Math.exp : (value) => value;
    const evaluations = [];
    const at = async (place) => {
        const value = Math.min(hi, Math.max(lo, from(place)));
        const loss = await lossOf(value);
        evaluations.push([value, loss]);
        return loss;
    };
    const a0 = to(lo), b0 = to(hi), s0 = Math.min(b0, Math.max(a0, to(start)));
    // (a coarse look first - the start, the ends, and the quarter points - so that a far basin is found)
    const coarse = [...new Set([
        s0, a0, b0, a0 + 0.25 * (b0 - a0), a0 + 0.5 * (b0 - a0), a0 + 0.75 * (b0 - a0)
    ])].sort((one, other) => one - other);
    const losses = await Promise.all(coarse.map(at));
    let best = coarse.indexOf(s0);
    const startLoss = losses[best];
    losses.forEach((loss, ix) => { if (loss < losses[best] - 1e-12) { best = ix; } });
    let left = coarse[Math.max(0, best - 1)], right = coarse[Math.min(coarse.length - 1, best + 1)];
    let bestU = coarse[best], bestLoss = losses[best];
    const ratio = (Math.sqrt(5) - 1) / 2;
    let inner1 = right - ratio * (right - left), inner2 = left + ratio * (right - left);
    let [fc, fd] = await Promise.all([at(inner1), at(inner2)]);
    for (let step = 0; step < steps; step++) {
        if (fc < bestLoss) { bestLoss = fc; bestU = inner1; }
        if (fd < bestLoss) { bestLoss = fd; bestU = inner2; }
        if (fc < fd) {
            right = inner2;
            inner2 = inner1;
            fd = fc;
            inner1 = right - ratio * (right - left);
            fc = await at(inner1);
        } else { left = inner1; inner1 = inner2; fc = fd; inner2 = left + ratio * (right - left); fd = await at(inner2); }
    }
    if (fc < bestLoss) { bestLoss = fc; bestU = inner1; }
    if (fd < bestLoss) { bestLoss = fd; bestU = inner2; }
    if (!(bestLoss < startLoss * (1 - gain))) {
        return {'x': Math.min(hi, Math.max(lo, from(s0))), 'loss': startLoss, evaluations, 'stayed': true};
    }
    return {'x': Math.min(hi, Math.max(lo, from(bestU))), 'loss': bestLoss, evaluations};
}

// A grid search of an async function, then a golden-section search between the best point's neighbours
export async function gridThenGolden(lossOf, lo, hi, points, {steps = 6} = {}) {
    const xs = Array.from({'length': points}, (unused, ix) => lo + (hi - lo) * ix / (points - 1));
    const losses = await Promise.all(xs.map(lossOf));
    let best = 0;
    losses.forEach((loss, ix) => { if (loss < losses[best]) { best = ix; } });
    const left = xs[Math.max(0, best - 1)], right = xs[Math.min(points - 1, best + 1)];
    const fine = await golden(lossOf, left, right, xs[best], {steps});
    return fine.loss < losses[best]
        ? {'x': fine.x, 'loss': fine.loss, 'grid': losses}
        : {'x': xs[best], 'loss': losses[best], 'grid': losses};
}

export const median = (values) => {
    const sorted = values.filter((value) => value !== null && !Number.isNaN(value)).sort((one, other) => one - other);
    return sorted.length ? (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2 : null;
};
export const quantile = (values, share) => {
    const sorted = values.filter((value) => value !== null && !Number.isNaN(value)).sort((one, other) => one - other);
    return sorted.length ? sorted[Math.floor(share * (sorted.length - 1))] : null;
};
