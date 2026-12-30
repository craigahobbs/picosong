// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// How evenly the library's instruments play (measure/evenness.js)

import {addTone, assertNear, measureFolder, silence} from './util.js';
import {main as evennessMain, noteLevels} from '../../measure/evenness.js';
import {strict as assert} from 'node:assert';
import {instrumentNames} from '../../lib/instruments/index.js';
import {instruments} from '../../lib/music.js';
import test from 'node:test';


test('noteLevels', () => {
    // A tone that's 6 dB louder is 6 dB louder by both measures, and one that's twice as long is as loud - its whole sound is 3 dB more
    const [soft, loud, long] = [[-20, 0.6], [-14, 0.6], [-20, 1.2]].map(([level, seconds]) => {
        const samples = silence(1.3);
        addTone(samples, 1000, level, 0, 0, seconds);
        return noteLevels(samples);
    });
    assertNear(loud[0] - soft[0], 6, 0.01);
    assertNear(loud[1] - soft[1], 6, 0.01);
    assertNear(long[0] - soft[0], 0, 0.1);
    assertNear(long[1] - soft[1], 3, 0.1);

    // Loudness is as it's heard - a low tone is softer
    const low = silence(1.3);
    addTone(low, 100, -20, 0, 0, 0.6);
    assertNear(noteLevels(low)[0] - soft[0], -19.1, 1);
});


test('evenness', async (context) => {
    // An instrument's notes that stand out are printed - the piano's C6 is a softer one, whose sound rings longer
    const {lines, ...folder} = measureFolder(context);
    await evennessMain(['trumpet', 'piano'], folder);
    assert.equal(lines.length, 2);
    assert.match(lines[0], /^piano +1 of 164 C6@0\.7:-\d\.\d\/-\d\.\d$/);
    assert.match(lines[1], /^trumpet +0 of \d+ $/);
});


test('every instrument\'s notes are about as loud as the notes around them', async (context) => {
    // Few of the notes stand out, and none by far (most of those that do are a section's, whose players vary)
    const {lines, ...folder} = measureFolder(context);
    await evennessMain([], folder);
    assert.equal(lines.length, instruments.filter(({name}) => instrumentNames.includes(name)).length);
    const notes = lines.flatMap((line) => line.split(/ +/).slice(4).filter((note) => note !== ''));
    assert.ok(notes.length <= 30, notes.join(' '));
    for (const note of notes) {
        assert.ok(note.split(':')[1].split('/').every((difference) => Math.abs(difference) < 5), note);
    }
});
