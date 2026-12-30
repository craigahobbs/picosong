// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/instruments/held */

import {
    bandResonator, dynamicBetween, evenGain, fadeEnd, frequencyMax, levelTotal, noteDynamic, noteFrequency, noteSecondsMax, startPower
} from './util.js';


// A held note's harmonics are computed in blocks of samples - each harmonic's level is ramped across a block
const heldBlock = 32;


// The natural logarithm of an amplitude's ratio, per decibel
const heldDecibelScale = Math.LN10 / 20;


// A held note's harmonics' fluctuation - its time constant (seconds) and its scale (of the measured fluctuation)
const heldFluctuationTime = 0.05;
const heldFluctuationScale = 0.4;

// A held note's pitch wander - its RMS (cents) and its time constant (seconds)
const heldWander = 1.5;
const heldWanderTime = 0.25;

// The time constant (seconds) of a held note's vibrato's drift - how slowly its depth and its rate wander - and how much
// its rate wanders, of its depth's
const heldDriftTime = 0.5;
const heldDriftRate = 0.3;

// How much a note's scoop varies from note to note (its depth's, RMS of its natural log) - a reed's onset isn't the same
// for each of its notes
const heldScoopSpread = 0.4;

// The frequency (Hz) at and above which a held note's vibrato moves its harmonics' levels by its resonance (less, below)
const heldVibratoFrequency = 2000;

// The lowest noise band's center (Hz), and the time constant of a held note's attack noise (of its attack)
const heldBandLow = 50;
const heldAttackNoiseTime = 0.4;

// The levels below which a held note's harmonics (at its top) and its noise bands are left out (dB, of the note's)
const heldHarmonicFloor = -60;
const heldNoiseFloor = -70;

// The time that a held note's noise rises over (seconds)
const heldNoiseRise = 0.01;

// A held note's end's fade (seconds), and its scale (its harmonics' total amplitude)
const heldEndFade = 0.02;
const heldScale = 0.25;


// A held note's measurements at a dynamic - between its measurements at the two dynamics around it (in dB). The noise
// bands are the bands from the lowest band of either. The levels are of the note's harmonics together, so that every note is
// as loud, at any dynamic (its loudness is its envelope's): a recorded note that swells isn't measured so, and harmonics that
// are strong at only one of the two dynamics are weaker between them.
function heldMeasurements(noteData, dynamic) {
    const [ixLow, fraction] = dynamicBetween(dynamic);
    const [low, high] = [noteData[ixLow], noteData[ixLow + 1]];
    const between = (lowValues, highValues) => lowValues.map((value, ix) => value + (highValues[ix] - value) * fraction);
    const bandFirst = Math.min(low[3], high[3]);
    const count = Math.min(low[3] + low[4].length, high[3] + high[4].length) - bandFirst;
    const bandsBetween = (ixValues) => between(...[low, high].map((entry) => {
        const total = levelTotal(entry[0]);
        return Array.from({'length': count}, (unused, ix) => (entry[ixValues][ix + bandFirst - entry[3]] ?? -99) - total);
    }));
    const levels = between(low[0], high[0]);
    const total = levelTotal(levels);
    return {
        'levels': levels.map((level) => level - total),
        'attacks': between(low[1], high[1]),
        'fluctuations': between(low[2], high[2]),
        bandFirst,
        'noise': bandsBetween(4),
        'attackNoise': bandsBetween(5)
    };
}


// The square root of 3 - a uniform's standard deviation is 1 / (2 * sqrt3)
const sqrt3 = Math.sqrt(3);


// A held note's random numbers - a xorshift generator, seeded by the note, so that a note is the same each time
function heldRandom(seed) {
    let state = (0x9e3779b9 ^ (seed * 0x85ebca6b)) >>> 0;
    const next = () => {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return state;
    };
    const uniform = () => (next() >>> 0) / 0x100000000;
    // Approximately normal - the sum of four uniforms, of variance 1
    const normal = () => (uniform() + uniform() + uniform() + uniform() - 2) * sqrt3;
    return {next, uniform, normal};
}


// Add a player's harmonics of a held note to its samples - they rise at their attacks, waver, and move with the
// vibrato. They're summed by the recurrence sin((n + 1)x) = 2cos(x)sin(nx) - sin((n - 1)x), so that their pitch moves
// freely. A player of a section is detuned, starts late (its "delay", seconds), has its own vibrato's rate (a fraction of
// the instrument's) and phase (turns), and its own color - its harmonics' levels vary from the note's (dB RMS). "scoop"
// is how flat the note goes (cents), the time (seconds) that it sags flat over (its "rise" - 0 to start flat), and the
// time (seconds) that it rises to its pitch over.
function heldHarmonics(samples, instrument, measurements, noteNumber, attack, sampleRate, random, singer, gain, color, scoop) {
    const {ratio, vibrato} = instrument;
    const frequency = ratio * noteFrequency(noteNumber, singer.detune);
    const offset = Math.min(samples.length, Math.round(singer.delay * sampleRate));
    const length = samples.length - offset;

    // The harmonics below the Nyquist frequency, at the vibrato's highest
    const drift = vibrato.drift ?? 0;
    const highest = frequency * 2 ** ((vibrato.depth * (1 + 3 * drift) + 3 * heldWander) / 1200);
    const audible = measurements.levels.findLastIndex((level) => level >= heldHarmonicFloor) + 1;
    const count = Math.min(audible, Math.floor(frequencyMax * sampleRate / highest));
    const amplitudes = measurements.levels.slice(0, count).map((level) => (
        gain * heldScale * 10 ** ((level + (color === 0 ? 0 : color * random.normal())) / 20)
    ));
    const rises = measurements.attacks.slice(0, count).map((tenths) => Math.max(0.01, 0.2 * tenths * attack));
    const sigmas = measurements.fluctuations.slice(0, count).map((fluctuation) => heldFluctuationScale * fluctuation);
    const slopes = amplitudes.map((unused, ix) => (
        random.normal() * vibrato.resonance * Math.min(1, (ix + 1) * frequency / heldVibratoFrequency) +
            vibrato.pulse[Math.min(ix, 1)]
    ));

    // The harmonics, a block at a time
    const fluctuationRho = Math.exp(-heldBlock / (heldFluctuationTime * sampleRate));
    const fluctuationKick = Math.sqrt(1 - fluctuationRho * fluctuationRho);
    const fluctuations = amplitudes.map(() => random.normal());
    const wanderRho = Math.exp(-heldBlock / (heldWanderTime * sampleRate));
    const wanderKick = Math.sqrt(1 - wanderRho * wanderRho);
    let wander = random.normal();

    // The vibrato's drift - its depth and its rate wander, as a player's hand does (an instrument whose vibrato has none
    // draws no random numbers for it, so that its notes are as they were)
    const driftRho = Math.exp(-heldBlock / (heldDriftTime * sampleRate));
    const driftKick = Math.sqrt(1 - driftRho * driftRho);
    let driftDepth = drift !== 0 ? random.normal() : 0;
    let driftRate = drift !== 0 ? random.normal() : 0;
    const current = new Float64Array(count);
    const steps = new Float64Array(count);
    let phase = 0;
    let vibratoPhase = 2 * Math.PI * singer.phase;
    const vibratoTurn = 2 * Math.PI * vibrato.rate * singer.rate / sampleRate;
    for (let blockStart = 0; blockStart < length; blockStart += heldBlock) {
        const blockEnd = Math.min(blockStart + heldBlock, length);
        const time = blockEnd / sampleRate;
        if (drift !== 0) {
            driftDepth = driftDepth * driftRho + driftKick * random.normal();
            driftRate = driftRate * driftRho + driftKick * random.normal();
        }
        const blockTurn = vibratoTurn * (1 + heldDriftRate * drift * driftRate);
        const vibratoAmount = Math.min(1, Math.max(0, (time - vibrato.delay) / vibrato.fade)) * Math.max(0, 1 + drift * driftDepth);
        const vibratoLevel = vibratoAmount * Math.sin(vibratoPhase + blockTurn * (blockEnd - blockStart));
        for (let ix = 0; ix < count; ix++) {
            fluctuations[ix] = fluctuations[ix] * fluctuationRho + fluctuationKick * random.normal();
            const rise = time >= rises[ix] ? 1 : Math.sin(0.5 * Math.PI * time / rises[ix]) ** 2;
            const level = sigmas[ix] * fluctuations[ix] + slopes[ix] * vibratoLevel;
            steps[ix] = (amplitudes[ix] * rise * Math.exp(heldDecibelScale * level) - current[ix]) / (blockEnd - blockStart);
        }
        wander = wander * wanderRho + wanderKick * random.normal();

        // The block's pitch - the vibrato's and the wander's at its middle - turns the phase by a rotation each sample
        // (its sine and its cosine, set exactly at the block's start)
        const blockLength = blockEnd - blockStart;
        const scoopSample = blockStart + 0.5 * blockLength;
        const scoopRise = scoop.rise === 0 ? 1 : 1 - Math.exp(-scoopSample / (scoop.rise * sampleRate));
        const scoopCents = scoop.cents === 0 ? 0 : scoop.cents * scoopRise * Math.exp(-scoopSample / (scoop.time * sampleRate));
        const cents = vibrato.depth * vibratoAmount * Math.sin(vibratoPhase + blockTurn * 0.5 * blockLength) + heldWander * wander -
            scoopCents;
        const turn = 2 * Math.PI * frequency * 2 ** (cents / 1200) / sampleRate;
        const [cosTurn, sinTurn] = [Math.cos(turn), Math.sin(turn)];
        vibratoPhase += blockTurn * blockLength;
        let sine = Math.sin(phase + turn);
        let cosine = Math.cos(phase + turn);
        phase = (phase + turn * blockLength) % (2 * Math.PI);

        // Four samples at a time - their recurrences are independent, so they're computed together, and quickly
        let ixSample = blockStart;
        for (; ixSample + 4 <= blockEnd; ixSample += 4) {
            const sine1 = sine * cosTurn + cosine * sinTurn;
            const cosine1 = cosine * cosTurn - sine * sinTurn;
            const sine2 = sine1 * cosTurn + cosine1 * sinTurn;
            const cosine2 = cosine1 * cosTurn - sine1 * sinTurn;
            const sine3 = sine2 * cosTurn + cosine2 * sinTurn;
            const cosine3 = cosine2 * cosTurn - sine2 * sinTurn;
            const twice0 = 2 * cosine;
            const twice1 = 2 * cosine1;
            const twice2 = 2 * cosine2;
            const twice3 = 2 * cosine3;
            let previous0 = 0;
            let previous1 = 0;
            let previous2 = 0;
            let previous3 = 0;
            let current0 = sine;
            let current1 = sine1;
            let current2 = sine2;
            let current3 = sine3;
            let sum0 = 0;
            let sum1 = 0;
            let sum2 = 0;
            let sum3 = 0;
            for (let ix = 0; ix < count; ix++) {
                const step = steps[ix];
                const amplitude = current[ix];
                sum0 += (amplitude + step) * current0;
                sum1 += (amplitude + 2 * step) * current1;
                sum2 += (amplitude + 3 * step) * current2;
                sum3 += (amplitude + 4 * step) * current3;
                current[ix] = amplitude + 4 * step;
                const next0 = twice0 * current0 - previous0;
                const next1 = twice1 * current1 - previous1;
                const next2 = twice2 * current2 - previous2;
                const next3 = twice3 * current3 - previous3;
                previous0 = current0;
                previous1 = current1;
                previous2 = current2;
                previous3 = current3;
                current0 = next0;
                current1 = next1;
                current2 = next2;
                current3 = next3;
            }
            samples[offset + ixSample] += sum0;
            samples[offset + ixSample + 1] += sum1;
            samples[offset + ixSample + 2] += sum2;
            samples[offset + ixSample + 3] += sum3;
            sine = sine3 * cosTurn + cosine3 * sinTurn;
            cosine = cosine3 * cosTurn - sine3 * sinTurn;
        }

        // The block's last samples, one at a time
        for (; ixSample < blockEnd; ixSample++) {
            const twiceCos = 2 * cosine;
            let sinPrevious = 0;
            let sinCurrent = sine;
            let sum = 0;
            for (let ix = 0; ix < count; ix++) {
                current[ix] += steps[ix];
                sum += current[ix] * sinCurrent;
                const sinNext = twiceCos * sinCurrent - sinPrevious;
                sinPrevious = sinCurrent;
                sinCurrent = sinNext;
            }
            samples[offset + ixSample] += sum;
            const sineNext = sine * cosTurn + cosine * sinTurn;
            cosine = cosine * cosTurn - sine * sinTurn;
            sine = sineNext;
        }
    }
}


// The singer of a held instrument that has no section - its one player
const heldSoloist = {'detune': 0, 'delay': 0, 'rate': 1, 'phase': 0};


// Synthesize a held instrument's note - its harmonics, which rise at their attacks, waver, and move with the vibrato, and
// its bow's (or breath's) noise, which is louder at its attack. A section's note is each of its players' harmonics,
// summed, and its noise.
function heldSamples(instrument, data, noteNumber, dynamic, sampleRate, seconds) {
    const {attacks, section} = instrument;
    const measurementsOf = (note) => (
        heldMeasurements(data.notes[Math.min(Math.max(note - data.low, 0), data.notes.length - 1)], dynamic)
    );
    const measurements = measurementsOf(noteNumber);
    const even = evenGain(noteNumber, (note, noteSeconds) => {
        const {levels, noise, bandFirst} = measurementsOf(note);
        const frequency = instrument.ratio * noteFrequency(note);
        const sounds = [
            ...levels.map((level, ix) => [(ix + 1) * frequency, level]),
            ...noise.map((level, ix) => [heldBandLow * 2 ** ((bandFirst + ix) / 3), level])
        ];
        return sounds.reduce((power, [soundFrequency, level]) => (
            power + startPower(soundFrequency, [[10 ** (level / 20), 0]], noteSeconds)
        ), 0);
    });
    const seed = noteNumber * 16 + Math.round(dynamic * 4);
    const random = heldRandom(seed);
    const length = Math.ceil(seconds * sampleRate);
    const samples = new Float32Array(length);

    // The note's attack - between the attacks of the dynamics around it
    const [ixAttack, attackFraction] = dynamicBetween(dynamic);
    const attack = attacks[ixAttack] + (attacks[ixAttack + 1] - attacks[ixAttack]) * attackFraction;

    // The note's scoop - how flat it starts, between the dynamics around it, less an octave higher, and varied
    // from note to note (an instrument that has none draws no random number for it, so that its notes are as they were)
    const scoopSettings = instrument.vibrato.scoop ?? null;
    let scoop = {'cents': 0, 'rise': 0, 'time': 1};
    if (scoopSettings !== null) {
        const {cents, note, octave = 0.5, rise = 0, time} = scoopSettings;
        const atDynamic = cents[ixAttack] + (cents[ixAttack + 1] - cents[ixAttack]) * attackFraction;
        const spread = Math.exp(heldScoopSpread * random.normal());
        scoop = {'cents': atDynamic * octave ** (Math.max(0, noteNumber - note) / 12) * spread, rise, time};
    }

    // The players' harmonics - the first's random numbers are the note's, and each other's its own
    if (section === null) {
        heldHarmonics(samples, instrument, measurements, noteNumber, attack, sampleRate, random, heldSoloist, even, 0, scoop);
    } else {
        const gain = even / Math.sqrt(section.singers.length);
        section.singers.forEach((singer, ixSinger) => {
            const singerRandom = ixSinger === 0 ? random : heldRandom(seed + 7919 * ixSinger);
            heldHarmonics(
                samples, instrument, measurements, noteNumber, attack, sampleRate, singerRandom, singer, gain, section.color, scoop
            );
        });
    }

    // The bow's noise - each third-octave band's (a two-pole resonator's, normalized to an RMS of 1, for uniform noise of
    // variance 1/3), from its attack level to its level while the bow is drawn. The bands filter one white noise.
    const white = new Float32Array(length);
    for (let ixSample = 0; ixSample < length; ixSample++) {
        white[ixSample] = random.next() / 0x80000000;
    }
    const attackNoiseTime = heldAttackNoiseTime * attack;
    const attackShrink = Math.exp(-1 / (attackNoiseTime * sampleRate));
    const attackLength = Math.min(length, Math.ceil(8 * attackNoiseTime * sampleRate));
    const riseLength = Math.min(attackLength, Math.ceil(heldNoiseRise * sampleRate));
    const bands = [];
    measurements.noise.forEach((level, ixBand) => {
        const center = heldBandLow * 2 ** ((measurements.bandFirst + ixBand) / 3);
        if (center >= frequencyMax * sampleRate || Math.max(level, measurements.attackNoise[ixBand]) < heldNoiseFloor) {
            return;
        }
        const {a1, a2, variance} = bandResonator(center, sampleRate);
        const norm = even / Math.sqrt(variance);
        const amplitude = norm * heldScale * 10 ** (level / 20);
        const excess = Math.max(0, norm * heldScale * 10 ** (measurements.attackNoise[ixBand] / 20) - amplitude);
        bands.push({a1, a2, amplitude, excess, 'y1': 0, 'y2': 0});
    });

    // The attack - the noise rises, and its excess fades - each band in turn
    for (const band of bands) {
        const {a1, a2, amplitude} = band;
        let {excess, y1, y2} = band;
        for (let ixSample = 0; ixSample < riseLength; ixSample++) {
            const value = white[ixSample] + a1 * y1 + a2 * y2;
            y2 = y1;
            y1 = value;
            samples[ixSample] += value * (amplitude + excess) * (ixSample / riseLength);
            excess *= attackShrink;
        }
        for (let ixSample = riseLength; ixSample < attackLength; ixSample++) {
            const value = white[ixSample] + a1 * y1 + a2 * y2;
            y2 = y1;
            y1 = value;
            samples[ixSample] += value * (amplitude + excess);
            excess *= attackShrink;
        }
        Object.assign(band, {y1, y2});
    }

    // The noise while the bow is drawn - four bands together (their resonators are independent, so they're computed
    // together, and quickly), and then the rest, one at a time. Each sample is the sum of the bands in order, rounded as a
    // Float32Array rounds each sum - so that a note's samples are the same however they're computed.
    let ixBand = 0;
    for (; ixBand + 4 <= bands.length; ixBand += 4) {
        const [band0, band1, band2, band3] = bands.slice(ixBand, ixBand + 4);
        const [a10, a20, amplitude0] = [band0.a1, band0.a2, band0.amplitude];
        const [a11, a21, amplitude1] = [band1.a1, band1.a2, band1.amplitude];
        const [a12, a22, amplitude2] = [band2.a1, band2.a2, band2.amplitude];
        const [a13, a23, amplitude3] = [band3.a1, band3.a2, band3.amplitude];
        let [y10, y20, y11, y21] = [band0.y1, band0.y2, band1.y1, band1.y2];
        let [y12, y22, y13, y23] = [band2.y1, band2.y2, band3.y1, band3.y2];
        for (let ixSample = attackLength; ixSample < length; ixSample++) {
            const noise = white[ixSample];
            const value0 = noise + a10 * y10 + a20 * y20;
            const value1 = noise + a11 * y11 + a21 * y21;
            const value2 = noise + a12 * y12 + a22 * y22;
            const value3 = noise + a13 * y13 + a23 * y23;
            y20 = y10;
            y21 = y11;
            y22 = y12;
            y23 = y13;
            y10 = value0;
            y11 = value1;
            y12 = value2;
            y13 = value3;
            samples[ixSample] = Math.fround(Math.fround(Math.fround(samples[ixSample] + value0 * amplitude0) + value1 * amplitude1) +
                value2 * amplitude2) + value3 * amplitude3;
        }
    }
    for (; ixBand < bands.length; ixBand++) {
        const {a1, a2, amplitude} = bands[ixBand];
        let {y1, y2} = bands[ixBand];
        for (let ixSample = attackLength; ixSample < length; ixSample++) {
            const value = white[ixSample] + a1 * y1 + a2 * y2;
            y2 = y1;
            y1 = value;
            samples[ixSample] += value * amplitude;
        }
    }

    // The note's end fades
    fadeEnd(samples, Math.min(length, Math.ceil(heldEndFade * sampleRate)));
    return samples;
}


/**
 * Create a held instrument - an instrument whose notes are bowed, blown, or piped: held for as long as they're played. A
 * note is synthesized from measurements of a real instrument's held notes (its data), for as long as is asked (its
 * options' "seconds" - eight seconds by default): its harmonics, which rise at their attacks, waver, and move with its
 * vibrato (as a body's resonances move them), and its bow's (or its breath's) noise, which is louder at its attack.
 *
 * A bowed instrument's recordings have no vibrato, so its vibrato is its own; a harmonica's is measured, and a
 * saxophone's - its recordings have none - is a player's jaw's, a flute's is its player's breath's (louder and brighter,
 * with a little pitch), a pan flute's is its player's breath's (measured - louder and brighter, with a little pitch), a
 * trumpet's, a trombone's, and a tuba's are slight and late, a clarinet, a French horn, and a pipe organ have none, and
 * an oboe's and a bassoon's are a player's breath's.
 *
 * @param {Object} settings - The instrument's settings: its notes' "attacks" at pp, mf, and ff (seconds - each harmonic's
 *     attack is measured relative to its note's, and a note's is shorter than its recording's, whose player swelled into
 *     it), its harmonics' "ratio" (to the note's frequency - 1, but a pipe organ's, whose 16' pipes sound an octave below
 *     its notes: its harmonics are of half the note's frequency), its "vibrato" - its "rate" (Hz), its pitch's "depth"
 *     (cents), the "delay" (seconds) before it starts, the time that it fades in over ("fade", seconds), its "pulse" (how
 *     much louder and brighter it makes the note, together - the fundamental's and the other harmonics' levels, dB, as a
 *     harmonica player's throat does), its "resonance" (how much it moves the harmonics' levels each its own way, at
 *     2 kHz and above - dB RMS, as a string instrument's body's resonances do), and its optional "drift" (how much its
 *     depth wanders through a note, a fraction RMS - and its rate, a third as much - as a player's hand's does), and its
 *     optional "scoop" (how flat a note starts, as a reed's does as it's first blown, or a string's as it's first
 *     bowed: its "cents" at pp, mf, and ff, at its "note" and below - times "octave" an octave higher (half, by
 *     default), and varied from note to note - the optional "rise", seconds, that it sags flat over (a flute's note
 *     starts in tune, and sags as its player's breath settles - 0, to start flat), and the "time", seconds, that it
 *     rises to its pitch over) - and its
 *     "section": several players of
 *     the same notes (its "singers"), each detuned (cents), starting late (its "delay", seconds), with its own vibrato's
 *     rate (a fraction of the instrument's) and phase (turns), and its own "color" (its harmonics' levels vary from the
 *     note's, dB RMS) - or null, for an instrument that's one player
 * @param {Object} data - The instrument's data - its lowest note's number ("low"), and each note's measurements from it
 *     ("notes"): at pp, mf, and ff, its harmonics' levels, their attacks, and their fluctuations, its noise's first
 *     third-octave band, and its noise in each band from it, while it's held and at its attack
 * @returns {module:lib/instruments/index~Instrument}
 */
export function heldInstrument(settings, data) {
    return {
        settings,
        data,
        'held': true,
        'dynamic': noteDynamic,
        'samples': (noteNumber, dynamic, sampleRate, {seconds = null} = {}) => (
            heldSamples(settings, data, noteNumber, dynamic, sampleRate, seconds ?? noteSecondsMax)
        )
    };
}
