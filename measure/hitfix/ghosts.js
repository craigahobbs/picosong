// Ghost tones - a tone within one and a half bins of its fit window of a louder tone, and within 10 dB of it: its fit
// measured the louder one's
// usage: node ghosts.js
import {SR, noteFrequency} from '../dsp.js';
import {runScript, scriptContext} from '../script.js';
import {instrumentData} from '../lib.js';
import {toneWindow} from '../drums/analyze.js';

const MALLETS = ['marimba', 'xylophone', 'vibraphone', 'glockenspiel', 'bell', 'kalimba', 'timpani', 'musicBox'];


// The ghosts of a hit's tones in the data's form (each tone's frequency - times "scale" - and level are its first two of
// five values)
export function ghostTones(flat, scale = 1) {
    const tones = Array.from({'length': flat.length / 5}, (unused, ix) => [flat[5 * ix] * scale, flat[5 * ix + 1]]);
    return tones.flatMap(([frequency, level]) => {
        const louder = tones.find(([other, otherLevel]) => (
            other !== frequency && otherLevel >= level && otherLevel - level < 10 &&
                Math.abs(other - frequency) < 1.5 * SR / toneWindow(frequency)
        ));
        return louder ? [`${frequency.toFixed(0)}~${louder[0].toFixed(0)}`] : [];
    });
}

export function main(args, context) {
    const {log} = scriptContext(context);
    const report = (name, hits) => {
        const bad = hits.filter(([, ghosts]) => ghosts.length);
        const ghostsText = bad.slice(0, 4).map(([take, ghosts]) => `${take}: ${ghosts.join(',')}`).join('  ');
        log(name.padEnd(12), `${bad.length}/${hits.length} hits`, ghostsText);
    };
    for (const name of MALLETS) {
        report(name, instrumentData(name).map(([note, dynamic, tones]) => [`${note}/${dynamic}`, ghostTones(tones, noteFrequency(note))]));
    }
    for (const [name, hits] of Object.entries(instrumentData('drums'))) {
        report(name, hits.map(([tones], dynamic) => [`${dynamic}`, ghostTones(tones)]));
    }
}
runScript(import.meta, main);
