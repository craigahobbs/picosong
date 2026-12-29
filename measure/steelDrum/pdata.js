// The steel drum's data - computed, not measured (no free steel pan is recorded): a lead (tenor) pan's notes, in the
// mallets' form (see lib/instruments/marimba.js), written to lib/instruments/steelDrum.js.
//
// A pan's note is a tuned area of its hammered steel - its modes are tuned to the note, its octave, and its twelfth (the
// lower notes) or its double octave (the higher). The octave rings nearly as loud as the note, and fades faster; a harder
// strike brings out the upper modes. A little of the neighboring notes' areas rings with it (a fifth above, and an octave
// below), and the stick's rubber tip thumps - a short, dull noise.
// usage: node pdata.js
import {linesText, spliceData} from '../splice.js';
import {runScript, scriptContext} from '../script.js';
import {round} from '../hitData.js';

const NOTES = [48, 55, 62, 69, 76, 83, 90];

// A note's tones at a dynamic (0 - pp, 1 - mf, 2 - ff): [ratio, level (dB), first fade, knee, second fade] - a higher note
// fades faster
function tones(note, dynamic) {
    const bright = [-1, 0, 1][dynamic];
    const speed = 2 ** ((note - 69) / 24);
    const third = note < 72 ? 3 : 4;
    return [
        [1, 0, -24 * speed, 0.15, -11 * speed],
        [2, -3 + 3 * bright, -40 * speed, 0.12, -18 * speed],
        [third, -13 + 6 * bright, -70 * speed, 0.08, -32 * speed],
        [third === 3 ? 4 : 3, -24 + 6 * bright, -90 * speed, 0.06, -45 * speed],
        [1.5, -32, -30 * speed, 0.1, -20 * speed],
        [0.5, -34, -20 * speed, 0.1, -14 * speed]
    ];
}

// The stick's thump - third-octave bands from 160 Hz to 2.5 kHz: [band, level (dB, of the note's), rise, first fade, knee,
// second fade]
function thump(dynamic) {
    const bands = [];
    for (let band = 5; band <= 17; band++) {
        const level = -30 + 4 * [-1, 0, 1][dynamic] - 1.5 * Math.abs(band - 10);
        bands.push([band, level, 0.002, -450, 0.02, -250]);
    }
    return bands;
}

// Each note as loud as each other - its tones' energy over their first half second, as the mf A4's with its note at -20 dB
function energy(ts) {
    return ts.reduce((sum, [, level, fade]) => {
        const rate = -fade * Math.LN10 / 20;
        return sum + 10 ** (level / 10) * (1 - Math.exp(-2 * rate * 0.5)) / (2 * rate);
    }, 0);
}

const DOC = `The steel drum's data - computed, not measured (no free steel pan is recorded; see measure/steelDrum/pdata.js), in the
mallets' form (see the marimba's (lib/instruments/marimba.js)), from which the library synthesizes its
notes. A lead pan's note is a tuned area of its hammered steel: its modes are tuned to the note, its octave, and its
twelfth (the lower notes) or its double octave (the higher) - the octave nearly as loud as the note, and fading
faster, and a harder strike brings out the upper modes. A little of the neighboring notes' areas rings with it, and the
stick's rubber tip thumps.`;


export function main(args, context) {
    const {lib, log} = scriptContext(context);
    const hits = [];
    for (const dynamic of [0, 1, 2]) {
        for (const note of NOTES) {
            const ts = tones(note, dynamic);
            const scale = -20 - 10 * Math.log10(energy(ts) / energy(tones(69, 1)));
            hits.push([
                note, dynamic,
                ts.flatMap(([ratio, level, f1, knee, f2]) => [ratio, round(level + scale), round(f1), knee, round(f2)]),
                thump(dynamic).flatMap(([band, level, rise, f1, knee, f2]) => [band, round(level + scale), rise, f1, knee, f2])
            ]);
        }
    }
    const text = linesText(hits.map((hit) => JSON.stringify(hit)));
    const bytes = spliceData('steelDrum', {'name': 'steelDrumData', 'doc': DOC, 'type': 'Object[]', text}, lib);
    log('hits', hits.length, 'bytes', bytes);
}
runScript(import.meta, main);
