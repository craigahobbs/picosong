// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The command line of the sign of contact's calibration (measure/strat/fit/contactCalibration.js), run on a small case, in a
// folder of its own - with its cache, which is where the environment says when it's imported

import {mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {recordingSpec, writeRecording} from './measureStratFitUtil.js';
import test, {after} from 'node:test';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {measureFolder} from './measureUtil.js';
import process from 'node:process';
import {tmpdir} from 'node:os';


const cache = mkdtempSync(join(tmpdir(), 'picosong-strat-'));
after(() => rmSync(cache, {'recursive': true}));
Object.assign(process.env, {'STRAT_CACHE': cache, 'STRAT_WORKERS': '2'});
const calibration = await import('../measure/strat/fit/contactCalibration.js');


test('modelSummary', () => {
    // How much of the contact is seen - at 8 dB
    const row = {'ix': 0, 'fret': 0, 'setting': 'neck', 'off': 1};
    assert.deepEqual(calibration.modelSummary([
        {...row, 'contacts': 0, 'lastMs': 0, 'on': 2}, {...row, 'contacts': 10, 'lastMs': 100, 'on': 3},
        {...row, 'contacts': 100, 'lastMs': 900, 'on': 9}, {...row, 'fret': 2, 'contacts': 500, 'lastMs': 2000, 'on': 30, 'off': 9}
    ]), {
        'renders': 4,
        'withContact': 3,
        'seenByStrikes': {'under 30': '0 of 1', '30 - 300': '1 of 1', '300 and over': '1 of 1'},
        'seenAtTheFirstStepWithContact': '1 of 2',
        'seenWhereContactEndsBefore': {'0.45 s': '0 of 1', 'later': '2 of 2'},
        'falseSigns': '1 of 4 notes without contact'
    });
});


test('contactCalibration', async (context) => {
    // Two of the calibration's jobs, and a recording of two notes, and a third that strikes the frets
    const {root, lines, log} = measureFolder(context);
    const spec = recordingSpec(
        {'fitting': ['Bridge'], 'heldOut': []}, {'fitting': [1], 'heldOut': []}, {'fitting': [15, 17], 'heldOut': [19]}
    );
    writeRecording(root, 'egfxset', spec, [
        ['Bridge/1-15.wav', 0, 15, 1, []], ['Bridge/1-17.wav', 0, 17, 2, []], ['Bridge/1-19.wav', 0, 19, 9, ['frets']]
    ]);
    await calibration.main([], {root, log, 'jobs': ['neck', 'bridge'].map((setting) => ({'ix': 0, 'fret': 19, setting}))});
    const {model, recording, renders} = JSON.parse(readFileSync(join(root, 'strat/fit/egfxset-contact.json'), 'utf8'));

    // The model's side: a string's notes at one fret, plucked harder until the string strikes the frets above it - the
    // hardest pluck that strikes none, and eight that do - and its strikes are the same at either pickup
    assert.deepEqual(renders.map(({setting}) => setting), [...Array(9).fill('bridge'), ...Array(9).fill('neck')]);
    const [bridge, neck] = [renders.slice(0, 9), renders.slice(9)];
    for (const rows of [bridge, neck]) {
        assert.deepEqual(rows.map(({contacts}) => contacts > 0), [false, ...Array(8).fill(true)]);
        assert(rows.slice(1).every(({force}, ix) => Math.abs(force / rows[ix].force - 1.12) < 0.001));
        assert(rows.some(({on}) => on > 8));
        assert(rows.slice(1).every(({off}) => off < 8));
    }
    assert.deepEqual(bridge.map(({contacts, lastMs}) => [contacts, lastMs]), neck.map(({contacts, lastMs}) => [contacts, lastMs]));
    assert.deepEqual(model, calibration.modelSummary(renders));

    // The recording's side: its notes are converted once, and only the third has the sign of contact
    assert.equal(recording.signed.length, 1);
    assert.match(recording.signed[0], /^Bridge\/1-19\.wav \(\d\d(\.\d)? dB\)$/);
    assert(recording.excessOverTime['0.45 s'].median < 8);
    assert.equal(readdirSync(join(cache, 'fit/egfxset')).length, 3);

    // The summary is what's printed
    assert.deepEqual(JSON.parse(lines.join('\n')), {model, recording});
});
