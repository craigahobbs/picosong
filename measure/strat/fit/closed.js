// An ordinary note in closed form - what it sounds like without rendering it, so that a whole guitar is fitted in under a
// minute. A pluck that touches no fret leaves the string ringing in its modes, each known: its level is the pluck's comb (a
// string plucked at a mode's node doesn't sound it), the pickup's, and a response; and it fades at its own rate. (A partial is two
// vibrations, which beat, each partial its own way - the engine's ownDirections part. This is what they come to on average.)
//
// The response and the losses are what's learned, in the engine's own parts (lib/instruments/stringModel.js):
//
// - "frequency", "wavenumber" - the response part's curves (dB), and "tilt", its tilt by the pluck's force; "comb", what's left
//   of a mode that's plucked at its node, at each force
// - "bridge" - the end's loss, a conductance by frequency (bridgeTable), which a string has more of as it's tighter, or shorter
// - "own", "string" - each string's own loss (measuredLoss): a drag that grows as the square root of the frequency, and the wound
//   strings' internal loss, with each string's factor (and its slope)
// - "body" - the body part's: how loud each of a body's resonances rings when a string is let go (its push on the bridge, F (1 - x / L)
//   for a string plucked at x), re the string's partials. Their frequencies and fades are measured (body.js), and an instrument that
//   has none has no such sound.
// - "knock" - the knock part's: how loud the burst of noise that a hard pluck starts with is, by the third of an octave
// - "kick" - how much louder the knock is, re the string, at each doubling of the pluck's force. (The body only rings as hard as it's
//   pushed)
//
// They're fitted to what's heard: the ear model's bands (../../ear.js), computed from the partials - a partial's share of each band
// is its frequency's alone - so that no weak or quick partial is missed because it wasn't measured. The cost is the yardstick's
// (../yardstick.js) - the note as it's heard, its attack, its partials' levels, and their fades - and has a gradient.

import {BANDS, background, distance, loudestOf, momentsOf, profile, spectraOf} from '../../ear.js';
import {SR, aWeight, mean, median} from '../../dsp.js';

// The curves' knots - from a frequency (Hz) or a wavenumber (1/m), a share of an octave apart, and how smooth each is
const CURVES = {
    'frequency': {'from': 75 / 2 ** 1.2, 'octaves': 0.1, 'count': 93, 'smooth': 0.004, 'step': 0.4},
    'wavenumber': {'from': 3, 'octaves': 0.5, 'count': 17, 'smooth': 1e-4, 'step': 0.4},
    'bridge': {'from': 75 / 2 ** 1.25, 'octaves': 0.25, 'count': 35, 'smooth': 0.003, 'step': 0.03}
};
export const knotsOf = (name) => {
    const {from, octaves, count} = CURVES[name];
    return Array.from({'length': count}, (unused, ix) => from * 2 ** (ix * octaves));
};

// Where each learned value is, in the array of them
// (six strings, and four dynamics - an instrument that has fewer leaves the others' as they start)
const SIZES = {
    'frequency': 93, 'wavenumber': 17, 'bridge': 35, 'own': 2, 'string': 12, 'comb': 4, 'tilt': 1, 'body': 40, 'knock': 24, 'kick': 1
};
const AT = {};
export const COUNT = Object.entries(SIZES).reduce((sum, [name, size]) => { AT[name] = sum; return sum + size; }, 0);
export const valuesOf = (values, name) => Array.from(values.slice(AT[name], AT[name] + SIZES[name]));

// (dB)
const RING_START = -30;
export function startValues() {
    const values = new Float64Array(COUNT);
    values.fill(Math.log(4), AT.bridge, AT.bridge + SIZES.bridge);
    values.set([Math.log(7), Math.log(5)], AT.own);
    values.fill(Math.log(0.15), AT.comb, AT.comb + SIZES.comb);
    values.fill(RING_START, AT.body, AT.knock + SIZES.knock);
    return values;
}

// A curve at a place: the knot below it, and how far it is toward the next
function placeOn(name, place) {
    const {from, octaves, count} = CURVES[name];
    const knot = Math.max(0, Math.min(count - 1.0001, Math.log2(place / from) / octaves)), below = Math.floor(knot);
    return [AT[name] + below, knot - below];
}
const read = (values, [below, share]) => values[below] * (1 - share) + values[below + 1] * share;
const push = (gradient, [below, share], amount) => { gradient[below] += amount * (1 - share); gradient[below + 1] += amount * share; };

// The power of a sinusoid of amplitude 1 in each of the ear model's bands, at a frame's size - its Hann window's lobe
const LOBE = 6;
function bandShares(frequency, size) {
    const shares = new Map(), centre = frequency * size / SR;
    for (let bin = Math.max(1, Math.ceil(centre - LOBE)); bin <= Math.min(size / 2 - 1, centre + LOBE); bin++) {
        // (a little off its bin - the lobe's formula has no value at its middle)
        const off = bin - centre + 1e-7, hz = bin * SR / size, band = BANDS.findIndex(([low, high]) => hz >= low && hz < high);
        if (band >= 0) {
            const height = Math.sin(Math.PI * off) / (Math.PI * off) / (1 - off * off);
            shares.set(band, (shares.get(band) ?? 0) + height * height * aWeight(hz) ** 2 * size / 16);
        }
    }
    return [...shares];
}

// A dB is this many nepers of power; a partial that fades faster than this (dB/s) is as good as gone
const NEPERS = Math.LN10 / 10, RATE_MOST = 400;
// The variance of a Hann window's time, and of its square's (its length 1) - a fade's and a beat's change across a frame
const HANN_VARIANCE = 0.0327;
// The partials that are fitted: those within 30 dB of the strongest, and a fade of those within 20 (the yardstick's)
const HEARD = -30, STRONG = -20;
// The pickup's comb's depth at a node. (A microphone hears the string through the bridge: it's a pickup at the saddle, which has
// no nodes)
const PICKUP_LEAST = 0.05;

// A recorded note as it's fitted. note: {samples, description (describe.js's, at its own partials), dynamic, force, ix, place:
// {vibrating (m), tension (N), internal (its string's internal loss at each partial, dB/s - 0 for a plain string),
// pickups (their places, m)}, body and knock: their resonances (body.js), in groups that are as loud as each other - each group's
// [[Hz, dB/s]]}
export function targetOf({samples, description, dynamic, force, ix, place, body, knock}) {
    const moments = momentsOf(samples), spectra = spectraOf(samples, moments), {partials, f1} = description;
    const strongest = Math.max(...partials.map(({levels}) => levels[1])), times = [];
    const size = 2 ** Math.max(10, Math.min(13, Math.ceil(Math.log2(6 * SR / f1))));
    for (let time = Math.max(0.1, size / SR); time <= 1 + 1e-9; time += 0.05) { times.push(time); }
    const middle = mean(times), spread = times.reduce((sum, time) => sum + (time - middle) ** 2, 0);
    return {
        ix, dynamic, 'loudness': Math.log2(force), 'vibrating': place.vibrating, 'heard': profile(spectra),
        'background': background(samples, partials.map(({f: frequency}) => frequency)).map((power) => power / loudestOf(spectra)),
        'moments': moments.map(([start, frame]) => ({'time': start + frame / 2 / SR, 'span': frame / SR})),
        'rings': [[body, AT.body, false], [knock, AT.knock, true]].flatMap(([groups, first, isKicked]) => (
            groups.map((group, gx) => (
                {'at': first + gx, isKicked, 'powers': moments.map(([start, frame]) => ringPowers(group, start, frame))}
            ))
        )),
        'span': size / SR, times, 'slope': times.map((time) => (middle - time) / spread),
        'partials': partials.map(({n: number, f: frequency, levels, decay1}) => {
            const waves = number * Math.PI / place.vibrating, level = levels[1] - strongest;
            const comb = mean(place.pickups.map((pickup) => Math.sin(waves * pickup)));
            const least = Math.min(PICKUP_LEAST, waves * Math.max(...place.pickups));
            return {
                waves, 'octave': Math.log2(frequency / 1000), 'root': Math.sqrt(frequency / 1000),
                'internal': place.internal[number - 1] ?? 0,
                'tightness': 20 / Math.LN10 * place.tension / place.vibrating / 1000,
                'base': 10 * Math.log10(comb * comb + least ** 2) - 20 * Math.log10(number),
                'shares': moments.map(([, frame]) => bandShares(frequency, frame)), 'frequency': placeOn('frequency', frequency),
                'wavenumber': placeOn('wavenumber', waves), 'bridge': placeOn('bridge', frequency),
                'level': level > HEARD ? level : null, 'fade': level > STRONG ? -decay1 : null
            };
        })
    };
}

// The power in each band of a group of resonances that start at 0 dB, in a frame (from a time, s, and its samples)
function ringPowers(group, start, frame) {
    const powers = new Map();
    for (const [frequency, rate] of group) {
        const [power] = powerAt(rate, start + frame / 2 / SR, frame / SR);
        for (const [band, share] of bandShares(frequency, frame)) { powers.set(band, (powers.get(band) ?? 0) + power * share); }
    }
    return [...powers];
}

// A vibration's amplitude at a time, seen through a frame, and its derivative by its rate (dB/s)
function fadeAt(rate, time, span) {
    const nepers = NEPERS / 2, across = 0.5 * (rate * nepers * span) ** 2 * HANN_VARIANCE;
    const amplitude = 10 ** (-rate * time / 20) * Math.exp(across);
    return [amplitude, amplitude * (rate * (nepers * span) ** 2 * HANN_VARIANCE - time * nepers)];
}

// A partial's power at a time (its amplitude 1 at the start), and its derivative by its rate
export function powerAt(rate, time, span) {
    const [amplitude, byRate] = fadeAt(rate, time, span);
    return [amplitude * amplitude + 1e-12, 2 * amplitude * byRate];
}

// Each partial's level at the start (dB) and its rate (dB/s), at the learned values and a pluck's place
export function partialsAt(target, values, pluckAt) {
    const dynamic = AT.comb + target.dynamic, least = Math.exp(values[dynamic]), string = AT.string + 2 * target.ix;
    return target.partials.map((partial) => {
        const factor = Math.exp(values[string] + values[string + 1] * partial.octave), shape = Math.sin(partial.waves * pluckAt);
        const drag = Math.exp(values[AT.own]) * partial.root * factor, internal = Math.exp(values[AT.own + 1]) * partial.internal * factor;
        const end = Math.exp(read(values, partial.bridge)) * partial.tightness, plucked = shape * shape + least * least;
        return {
            drag, internal, end, 'rate': Math.min(RATE_MOST, drag + internal + end),
            'combed': 2 * least * least / plucked / NEPERS,
            'level': partial.base + 10 * Math.log10(plucked) + read(values, partial.frequency) + read(values, partial.wavenumber) +
                values[AT.tilt] * target.loudness * partial.octave
        };
    });
}

// The powers at the start of what rings beside the string - the body's groups, and the knock's - at the learned values and a pluck's
// place
const ringsAt = ({rings, loudness, vibrating}, values, pluckAt) => rings.map(({at, isKicked}) => (
    10 ** ((values[at] + (isKicked ? values[AT.kick] * loudness : 0) + 20 * Math.log10(1 - pluckAt / vibrating)) / 10)
));

// The errors' weights in the cost, beside the note as it's heard - and an error's sign, eased through zero
const WEIGHTS = {'attack': 0.3, 'levels': 0.6, 'decay': 0.15};
const EASE = 0.5;
const signOf = (error) => (Math.abs(error) < EASE ? error / EASE : Math.sign(error));

// A note's errors at the learned values and a pluck's place - {cost, heard, attack, levels, decay}, and its profile (ear.js) - its
// cost's gradient added to "gradient", if there's one
export function noteCost(target, values, pluckAt, gradient = null) {
    const played = partialsAt(target, values, pluckAt), byLevel = new Float64Array(played.length), byRate = new Float64Array(played.length);
    const powerOf = (ix, time, span) => powerAt(played[ix].rate, time, span);

    // The ear model's bands, from the partials, and the recording's background with them
    const starts = played.map(({level}) => 10 ** (level / 10)), rings = ringsAt(target, values, pluckAt);
    const bands = target.moments.map(({time, span}, mx) => {
        const row = new Float64Array(BANDS.length);
        target.partials.forEach((partial, ix) => {
            const power = starts[ix] * powerOf(ix, time, span)[0];
            for (const [band, share] of partial.shares[mx]) { row[band] += power * share; }
        });
        target.rings.forEach(({powers}, ix) => {
            for (const [band, share] of powers[mx]) { row[band] += rings[ix] * share; }
        });
        return row;
    });
    const loudest = loudestOf(bands);
    const withBackground = bands.map((row) => row.map((power, band) => power / loudest + target.background[band]));
    const heardBands = profile(withBackground), {total, perMoment} = distance(target.heard, heardBands);

    // The partials' levels and fades, as the yardstick has them
    const levels = [], fades = [];
    target.partials.forEach(({level, fade}, ix) => {
        if (level !== null) { levels.push([ix, played[ix].level + 10 * Math.log10(powerOf(ix, 0.1, target.span)[0]) - level]); }
        if (fade !== null) {
            const course = target.times.map((time) => 10 * Math.log10(powerOf(ix, time, target.span)[0]));
            fades.push([ix, course.reduce((sum, value, tx) => sum + target.slope[tx] * value, 0) - fade]);
        }
    });
    const middle = median(levels.map(([, error]) => error));
    const errors = {
        'heard': total, 'attack': perMoment[0], 'levels': mean(levels.map(([, error]) => Math.abs(error - middle))),
        'decay': mean(fades.map(([, error]) => Math.abs(error))), 'profile': heardBands
    };
    errors.cost = Object.entries(WEIGHTS).reduce((sum, [name, weight]) => sum + weight * errors[name], total);
    if (gradient === null) { return errors; }

    // The cost by each partial's level and rate: through the bands that it's in ...
    const back = (ix, amount, time, span) => { byRate[ix] += amount * powerOf(ix, time, span)[1]; };
    const byBands = target.moments.map((unused, mx) => {
        // (a band's weight is its level's, too - the louder of its two)
        const weights = heardBands[mx].map((level, band) => Math.max(0, Math.max(level, target.heard[mx][band]) + 60) / 60);
        const weight = (1 / target.moments.length + (mx === 0 ? WEIGHTS.attack : 0)) / weights.reduce((sum, value) => sum + value, 0);
        return heardBands[mx].map((level, band) => {
            const error = level - target.heard[mx][band], heavier = error > 0 ? (error - perMoment[mx]) / 60 : 0;
            return level > -60 ? weight * (weights[band] * signOf(error) + heavier) / NEPERS / withBackground[mx][band] / loudest : 0;
        });
    });
    // (each band is relative to the loudest, which moves them all)
    const together = byBands.reduce((sum, row, mx) => row.reduce((within, amount, band) => within + amount * bands[mx][band], sum), 0);
    const loudestAt = bands.findIndex((row) => row.includes(loudest));
    byBands[loudestAt][bands[loudestAt].indexOf(loudest)] -= together / loudest;
    target.moments.forEach(({time, span}, mx) => {
        target.partials.forEach((partial, ix) => {
            const amount = partial.shares[mx].reduce((sum, [band, share]) => sum + byBands[mx][band] * share, 0) * starts[ix];
            byLevel[ix] += amount * powerOf(ix, time, span)[0] * NEPERS;
            back(ix, amount, time, span);
        });
        target.rings.forEach(({at, isKicked, powers}, ix) => {
            const amount = powers[mx].reduce((sum, [band, share]) => sum + byBands[mx][band] * share, 0) * rings[ix] * NEPERS;
            gradient[at] += amount;
            if (isKicked) { gradient[AT.kick] += amount * target.loudness; }
        });
    });
    // ... and through its own level and fade
    for (const [ix, error] of levels) {
        const amount = WEIGHTS.levels / levels.length * signOf(error - middle);
        byLevel[ix] += amount;
        back(ix, amount / NEPERS / powerOf(ix, 0.1, target.span)[0], 0.1, target.span);
    }
    for (const [ix, error] of fades) {
        const amount = WEIGHTS.decay / fades.length * signOf(error);
        target.times.forEach((time, tx) => {
            back(ix, amount * target.slope[tx] / NEPERS / powerOf(ix, time, target.span)[0], time, target.span);
        });
    }

    // ... and by each learned value, through its partials
    const string = AT.string + 2 * target.ix;
    target.partials.forEach((partial, ix) => {
        const {drag, internal, end, rate, combed} = played[ix], faded = rate < RATE_MOST ? byRate[ix] : 0;
        push(gradient, partial.frequency, byLevel[ix]);
        push(gradient, partial.wavenumber, byLevel[ix]);
        push(gradient, partial.bridge, faded * end);
        gradient[AT.tilt] += byLevel[ix] * target.loudness * partial.octave;
        gradient[AT.comb + target.dynamic] += byLevel[ix] * combed;
        gradient[AT.own] += faded * drag;
        gradient[AT.own + 1] += faded * internal;
        gradient[string] += faded * (drag + internal);
        gradient[string + 1] += faded * (drag + internal) * partial.octave;
    });
    return errors;
}

// Where a note was plucked (m from the saddle) - where its cost is the least, to 2 mm
const PLUCK_FIRST = 0.02, PLUCK_LAST = 0.2, PLUCK_STEP = 0.002;
export function pluckPlace(target, values) {
    let best = null;
    for (let place = PLUCK_FIRST; place < Math.min(PLUCK_LAST, 0.55 * target.vibrating); place += PLUCK_STEP) {
        const {cost} = noteCost(target, values, place);
        if (best === null || cost < best.cost) { best = {cost, place}; }
    }
    return best.place;
}

// How far some notes lean together (dB) - each moment's and band's errors, with their signs, summed over the notes, each weighted as the
// ear model's distance weighs it. (A guitar that's a little dull at every note is heard to be dull, and its notes' distances don't say so:
// they're as far from the real ones when half of them are bright)
function leanOf(pairs) {
    const errors = pairs.flatMap(([real, modeled]) => real.flatMap((row, mx) => row.map((level, band) => {
        const other = modeled[mx][band], weight = Math.max(0, Math.max(level, other) + 60) / 60;
        return {'at': mx * BANDS.length + band, weight, 'error': weight * (other - level)};
    })));
    const sums = new Float64Array(Math.max(...errors.map(({at}) => at)) + 1);
    for (const {at, error} of errors) { sums[at] += error; }
    return sums.reduce((total, sum) => total + Math.abs(sum), 0) / errors.reduce((total, {weight}) => total + weight, 0);
}

// A place on a string (m from the saddle), or as near to its other end as it's plucked, if that's nearer
const WITHIN = 0.92;
export const reached = (place, vibrating) => Math.min(place, WITHIN * vibrating);

// Where a player plucked a dynamic's notes, on each string - the one place that fits the string's notes best together, and where they lean
// least. (A note's own can be anywhere: a string that's plucked this far from one end sounds as it does when it's plucked as far from the
// other, and a high fret's two places are near each other.) A player's hand isn't at one place for every string, but a few notes hardly
// say where it was: so what a string's notes say counts by how many pitches they are, and what all of the dynamic's notes say, as
// much as this many
const TOGETHER_LAST = 0.24, TRUST = 12;
export function pluckedPlaces(targets, values, strings) {
    const places = Array.from({'length': Math.round((TOGETHER_LAST - PLUCK_FIRST) / PLUCK_STEP) + 1}, (unused, px) => (
        PLUCK_FIRST + px * PLUCK_STEP
    ));
    const errors = places.map((place) => targets.map((target) => noteCost(target, values, reached(place, target.vibrating))));
    const costsOf = (isIn) => errors.map((row) => {
        const own = row.filter((unused, tx) => isIn(targets[tx])), heard = targets.filter(isIn).map((target) => target.heard);
        return mean(own.map(({cost}) => cost)) + leanOf(own.map(({profile: modeled}, ox) => [heard[ox], modeled]));
    });
    const together = costsOf(() => true);
    return Array.from({'length': strings}, (unused, ix) => {
        const isOn = (target) => target.ix === ix, pitches = new Set(targets.filter(isOn).map(({vibrating}) => vibrating)).size;
        const own = pitches > 0 ? costsOf(isOn) : together;
        const costs = together.map((cost, px) => TRUST * cost + pitches * own[px]);
        return places[costs.indexOf(Math.min(...costs))];
    });
}

// The learned values that fit the notes best (Adam's descent), each note's pluck where it fits best
// -> {values, places}
// (a kick's most is in dB for each doubling of the force: the softest notes hardly say what it is, and with none it's 25, and two plucks
// of a note are too far apart)
const RING_STEP = 0.3, KICK_STEP = 0.1, KICK_MOST = 14, COMB_MOST = Math.log(2);
export function trainGuitar(targets, {iterations = 900, replaced = 150} = {}) {
    const values = startValues(), steps = new Float64Array(COUNT).fill(0.03);
    const first = new Float64Array(COUNT), second = new Float64Array(COUNT);
    const placesOf = () => targets.map((target) => pluckPlace(target, values));
    for (const [name, {step, count}] of Object.entries(CURVES)) { steps.fill(step, AT[name], AT[name] + count); }
    steps.fill(RING_STEP, AT.body, AT.knock + SIZES.knock);
    steps[AT.kick] = KICK_STEP;
    let places = null;
    for (let iteration = 0; iteration < iterations; iteration++) {
        if (iteration % replaced === 0) { places = placesOf(); }
        const gradient = new Float64Array(COUNT);
        for (const [ix, target] of targets.entries()) { noteCost(target, values, places[ix], gradient); }
        for (let ix = 0; ix < COUNT; ix++) { gradient[ix] /= targets.length; }

        // The curves are smooth, and a string's factor is near 1. A level common to every partial isn't heard - the curves' are near 0
        for (const [name, {smooth, count}] of Object.entries(CURVES)) {
            for (let ix = AT[name]; ix + 2 < AT[name] + count; ix++) {
                const bend = 2 * smooth * (values[ix] - 2 * values[ix + 1] + values[ix + 2]);
                gradient[ix] += bend;
                gradient[ix + 1] -= 2 * bend;
                gradient[ix + 2] += bend;
            }
        }
        for (let ix = AT.frequency; ix < AT.bridge; ix++) { gradient[ix] += 1e-4 * values[ix]; }
        for (let ix = AT.string; ix < AT.string + SIZES.string; ix++) { gradient[ix] += 0.02 * values[ix]; }

        // Adam's step - shorter over the second half
        const pace = Math.min(1, 1 - 0.95 * (2 * iteration / iterations - 1));
        for (let ix = 0; ix < COUNT; ix++) {
            first[ix] = 0.9 * first[ix] + 0.1 * gradient[ix];
            second[ix] = 0.99 * second[ix] + 0.01 * gradient[ix] ** 2;
            const size = Math.sqrt(second[ix] / (1 - 0.99 ** (iteration + 1))) + 3e-4;
            values[ix] -= pace * steps[ix] * first[ix] / (1 - 0.9 ** (iteration + 1)) / size;
        }
        // (a comb that's this washed out is flat)
        for (let ix = AT.comb; ix < AT.comb + SIZES.comb; ix++) { values[ix] = Math.min(values[ix], COMB_MOST); }
        values[AT.kick] = Math.min(values[AT.kick], KICK_MOST);
    }
    return {values, places};
}
