// The ensemble judge - a note that strikes the frets is chaotic: any change, however small (its relief moved a
// micrometre), strikes them differently, and two single renders can't be compared. Such a note is judged by an
// ensemble: rendered several times, each with its gesture moved a little (seeded - far below what a player could
// repeat or a listener hear: GESTURE_JITTER), and the distributions of what's heard - its band levels over time, its
// partials' levels and decays, its pitch and its glide - compared by their means (meanDescription), in thresholds.
//
// realizations(inst, count) -> the instrument's variants (the first count of one seeded sequence - a larger ensemble
//     has a smaller's realizations, and more)
// meanDescription(descriptions) -> a description (describe.js) of the ensemble's means
// struck(description) -> whether a note struck the frets
// strikeRegime(strikes, spans) -> when it did: at its attack only (all before 0.1 s), late (after 0.1 s, none after 1 s), or
//     throughout - its strikes in spans of time, and the spans' starts (s)

// Each gesture's constant's jitter: its realizations are uniform within +- this (relative, or absolute)
export const GESTURE_JITTER = {
    'pluckPosition': {'absolute': 2e-5},
    'pluckForce': {'relative': 0.001},
    'releaseAngle': {'absolute': 0.02},
    'releaseTime': {'relative': 0.002},
    'pickDepth': {'absolute': 1e-6},
    'pickAngle': {'absolute': 0.02},
    'pickSpeed': {'relative': 0.002}
};

// A seeded generator (mulberry32) - uniform in [0, 1)
export function generator(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let mixed = state;
        mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
}

export function realizations(inst, count, seed = 1) {
    const random = generator(seed);
    const out = [];
    for (let rx = 0; rx < count; rx++) {
        const overrides = {};
        for (const [name, jitter] of Object.entries(GESTURE_JITTER)) {
            const value = inst.value(name);
            const move = (from) => {
                const offset = 2 * random() - 1;
                return jitter.relative ? from * (1 + jitter.relative * offset) : from + jitter.absolute * offset;
            };
            overrides[name] = typeof value === 'object'
                ? Object.fromEntries(Object.entries(value).map(([key, field]) => [key, move(field)]))
                : move(value);
        }
        out.push(inst.with({overrides}));
    }
    return out;
}

export const struck = (description) => description.strikes !== null && description.strikes.some((count) => count > 0);

export function strikeRegime(strikes, spans) {
    const after = (time) => strikes.some((count, sx) => spans[sx] >= time && count >= 0.5);
    return after(1) ? 'throughout' : after(0.1) ? 'late' : 'attack';
}

// The mean of numbers that aren't null (null, if all are)
function mean(values) {
    const known = values.filter((value) => value !== null && value !== undefined);
    return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null;
}

export function meanDescription(descriptions) {
    const [first] = descriptions;
    const at = (pick) => mean(descriptions.map(pick));
    return {
        'f1': at((description) => description.f1),
        'glide': first.glide.map((unused, ix) => at((description) => description.glide[ix])),
        'B': at((description) => description.B),
        'partials': first.partials.map((partial, px) => ({
            'n': partial.n, 'f': partial.f,
            'levels': partial.levels.map((unused, ix) => at((description) => description.partials[px].levels[ix])),
            'decay1': at((description) => description.partials[px].decay1),
            'decay2': at((description) => description.partials[px].decay2)
        })),
        'level': at((description) => description.level),
        'ear': first.ear.map((span, sx) => span.map((unused, bx) => at((description) => description.ear[sx][bx]))),
        'strikes': first.strikes === null ? null : first.strikes.map((unused, ix) => at((description) => description.strikes[ix])),
        'realizations': descriptions.length
    };
}
