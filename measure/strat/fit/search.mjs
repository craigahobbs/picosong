// The fit's searches - bounded, one value at a time (each value's own features decide it, and a value that its
// features don't decide stays where it was: a search keeps its start unless another point is better).

// A golden-section search of an async function on [lo, hi], from a start: the start and the ends are evaluated, then
// the bracket around the best is narrowed "steps" times -> {x, loss, evaluations: [[x, loss]]}. log: search in log x.
// gain: the value moves from its start only if the loss falls by more than this share of the start's (a value that its
// features don't decide stays, and doesn't drift to an end of its range on a difference that's nothing).
export async function golden(f, lo, hi, start, {steps = 8, log = false, gain = 0} = {}) {
    const to = log ? Math.log : (x) => x, from = log ? Math.exp : (x) => x;
    const evaluations = [];
    const at = async (u) => {
        const x = Math.min(hi, Math.max(lo, from(u)));
        const loss = await f(x);
        evaluations.push([x, loss]);
        return loss;
    };
    const a0 = to(lo), b0 = to(hi), s0 = Math.min(b0, Math.max(a0, to(start)));
    // (a coarse look first - the start, the ends, and the quarter points - so that a far basin is found)
    const coarse = [...new Set([s0, a0, b0, a0 + 0.25 * (b0 - a0), a0 + 0.5 * (b0 - a0), a0 + 0.75 * (b0 - a0)])].sort((x, y) => x - y);
    const losses = await Promise.all(coarse.map(at));
    let best = coarse.indexOf(s0);
    const startLoss = losses[best];
    losses.forEach((loss, k) => { if (loss < losses[best] - 1e-12) { best = k; } });
    let a = coarse[Math.max(0, best - 1)], b = coarse[Math.min(coarse.length - 1, best + 1)];
    let bestU = coarse[best], bestLoss = losses[best];
    const ratio = (Math.sqrt(5) - 1) / 2;
    let c = b - ratio * (b - a), d = a + ratio * (b - a);
    let [fc, fd] = await Promise.all([at(c), at(d)]);
    for (let step = 0; step < steps; step++) {
        if (fc < bestLoss) { bestLoss = fc; bestU = c; }
        if (fd < bestLoss) { bestLoss = fd; bestU = d; }
        if (fc < fd) { b = d; d = c; fd = fc; c = b - ratio * (b - a); fc = await at(c); } else { a = c; c = d; fc = fd; d = a + ratio * (b - a); fd = await at(d); }
    }
    if (fc < bestLoss) { bestLoss = fc; bestU = c; }
    if (fd < bestLoss) { bestLoss = fd; bestU = d; }
    if (!(bestLoss < startLoss * (1 - gain))) { return {'x': Math.min(hi, Math.max(lo, from(s0))), 'loss': startLoss, evaluations, 'stayed': true}; }
    return {'x': Math.min(hi, Math.max(lo, from(bestU))), 'loss': bestLoss, evaluations};
}

// A grid search of an async function, then a golden-section search between the best point's neighbours
export async function gridThenGolden(f, lo, hi, points, {steps = 6} = {}) {
    const xs = Array.from({'length': points}, (_, k) => lo + (hi - lo) * k / (points - 1));
    const losses = await Promise.all(xs.map(f));
    let best = 0;
    losses.forEach((loss, k) => { if (loss < losses[best]) { best = k; } });
    const a = xs[Math.max(0, best - 1)], b = xs[Math.min(points - 1, best + 1)];
    const fine = await golden(f, a, b, xs[best], {steps});
    return fine.loss < losses[best] ? {'x': fine.x, 'loss': fine.loss, 'grid': losses} : {'x': xs[best], 'loss': losses[best], 'grid': losses};
}

export const median = (values) => { const s = values.filter((v) => v !== null && !Number.isNaN(v)).sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
export const quantile = (values, p) => { const s = values.filter((v) => v !== null && !Number.isNaN(v)).sort((x, y) => x - y); return s.length ? s[Math.floor(p * (s.length - 1))] : null; };
