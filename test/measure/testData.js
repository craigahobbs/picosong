// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The measuring pipelines' data (measure/) - each script that writes an instrument's data writes, from the measurements that
// are kept, the data that's in the instrument's module, byte for byte

import {argv, env, execPath} from 'node:process';
import {assertNear, changedModules, measureFolder} from './util.js';
import {
    atNote, between, dynamicDifference, encodeTake, harmonicCount, oneDynamicTable, recordedTable, takeRow
} from '../../measure/heldData.js';
import {brightenNotes, main as guitarMain} from '../../measure/guitar/glib.js';
import {main as celloMain, levelsEven, raiseFundamentals} from '../../measure/cello/cdata.js';
import {compactNotes, evenNotes, folderKnocks, loudnessShifts, referenceLevel} from '../../measure/pluckedNotes.js';
import {main as harmonicaMain, lowered} from '../../measure/harmonica/hdata.js';
import {instrumentsRoot, measureRoot, runScript, scriptContext} from '../../measure/script.js';
import {limitTap, main as malletsMain} from '../../measure/mallets/mlib.js';
import {linesText, objectText, spliceData, valueText, wrapText} from '../../measure/splice.js';
import {readFileSync, rmSync, writeFileSync} from 'node:fs';
import {main as altoMain} from '../../measure/sax/sdata.js';
import {strict as assert} from 'node:assert';
import {main as banjoMain} from '../../measure/banjo/blib.js';
import {main as bassMain} from '../../measure/bass/glib.js';
import {main as drumsMain} from '../../measure/latin/dlib.js';
import {main as electricGuitarMain} from '../../measure/eguitar/glib2.js';
import {execFileSync} from 'node:child_process';
import {hitData} from '../../measure/hitData.js';
import {join} from 'node:path';
import {levelTotal} from '../../measure/dsp.js';
import {main as modeledBarsMain} from '../../measure/bars/voice.js';
import {main as modeledGuitarMain} from '../../measure/strat/module.js';
import {main as mutedTrumpetMain} from '../../measure/mutedTrumpet/mdata.js';
import {main as panFluteMain} from '../../measure/panFlute/pdata.js';
import {main as pianoMain} from '../../measure/piano/glib.js';
import {main as pipeOrganMain} from '../../measure/porgan/pdata.js';
import {main as pizzicatoMain} from '../../measure/pizz/pdata.js';
import {main as sitarMain} from '../../measure/sitar/sdata.js';
import {main as steelDrumMain} from '../../measure/steelDrum/pdata.js';
import test from 'node:test';
import {main as violaMain} from '../../measure/viola/cdata.js';
import {main as violinMain} from '../../measure/violin/cdata.js';
import {main as whistleMain} from '../../measure/whistle/wdata.js';
import {main as windsMain} from '../../measure/winds/wdata.js';


//
// The data's scripts
//


const WINDS = ['flute', 'clarinet', 'oboe', 'bassoon', 'trumpet', 'trombone', 'horn', 'tuba'].map((name) => `winds/${name}/notes.json`);
const HITS = ['drums', 'perc', 'latin'].flatMap((folder) => [`${folder}/measured.json`, `${folder}/shifts.json`]);
const MALLETS = ['marimba', 'xylophone', 'vibraphone', 'glockenspiel', 'bell', 'kalimba', 'timpani', 'musicBox', 'celesta'];

const WRITERS = [
    ['piano', pianoMain, ['piano/model.json', 'piano/knocks.json'], ['piano']],
    ['guitar', guitarMain, ['guitar/model.json', 'guitar/knocks.json'], ['guitar']],
    ['the upright bass', bassMain, ['bass/model.json', 'bass/knocks.json'], ['uprightBass']],
    ['banjo', banjoMain, ['banjo/model.json', 'banjo/knocks.json'], ['banjo']],
    ['the electric guitar', electricGuitarMain, ['eguitar/model.json', 'eguitar/knocks.json'], ['electricGuitar']],
    [
        'pizzicato', pizzicatoMain,
        ['cello', 'viola', 'violin'].flatMap((name) => [`pizz/${name}/model.json`, `pizz/${name}/knocks.json`]), ['pizzicato']
    ],
    ['sitar', sitarMain, ['sitar/raw.mf.json', 'eguitar/raw.json'], ['sitar']],
    ['the steel drum', steelDrumMain, [], ['steelDrum']],
    ['cello', celloMain, ['cello/notes.json'], ['cello']],
    ['the violas', violaMain, ['viola/notes.json'], ['strings']],
    ['violin', violinMain, ['violin/notes.json'], ['violin']],
    ['saxophone', altoMain, ['sax/notes.json'], ['saxophone']],
    ['the winds and the brass', windsMain, WINDS, [
        'flute', 'clarinet', 'oboe', 'bassoon', 'trumpet', 'trombone', 'frenchHorn', 'tuba'
    ]],
    ['harmonica', harmonicaMain, ['harmonica/notes.json'], ['harmonica']],
    ['whistle', whistleMain, ['whistle/notes.json'], ['whistle']],
    ['the pan flute', panFluteMain, ['panFlute/notes.json'], ['panFlute']],
    ['the muted trumpet', mutedTrumpetMain, ['mutedTrumpet/notes.json'], ['mutedTrumpet']],
    ['the pipe organ', pipeOrganMain, ['porgan/notes.json'], ['pipeOrgan']],
    ['drums', drumsMain, HITS, ['drums']],
    ['mallets', malletsMain, ['mallets/measured.json', 'mallets/shifts.json'], MALLETS],
    [
        'the modeled bars', modeledBarsMain,
        ['glockenspiel', 'celesta'].flatMap((name) => [`bars/data/${name}.json`, `bars/data/${name}-voicing.json`]),
        ['glockenspielModel', 'celestaModel']
    ],
    ['the modeled electric guitar', modeledGuitarMain, [], ['electricGuitarModel']]
];


for (const [title, main, kept, modules] of WRITERS) {
    test(`the data of ${title.startsWith('the ') ? title : `the ${title}`}`, (context) => {
        const folder = measureFolder(context, kept);

        // Its modules have no data - then the script writes it as it's in the library
        for (const name of modules) {
            const path = join(folder.lib, `${name}.js`);
            const text = readFileSync(path, 'utf-8');
            const emptied = text.replace(/(?<=\/\/ <generated \w+>\n)[^]*?(?=\/\/ <\/generated \w+>)/, '');
            assert.notEqual(emptied, text);
            writeFileSync(path, emptied);
        }
        assert.deepEqual(changedModules(folder), modules.map((name) => `${name}.js`).sort());
        main([], folder);
        assert.deepEqual(changedModules(folder), []);
        assert.match(folder.lines.at(-1), /bytes \d+/);
    });
}


test('the data of a wind that\'s named', (context) => {
    const folder = measureFolder(context, WINDS);
    for (const name of ['tuba', 'oboe']) {
        const path = join(folder.lib, `${name}.js`);
        writeFileSync(path, `// <generated ${name}Data>\n// </generated ${name}Data>\n`);
    }
    windsMain(['tuba'], folder);
    const tubaText = readFileSync(join(folder.lib, 'tuba.js'), 'utf-8');
    assert.match(tubaText, /^\/\/ <generated tubaData>\n[^]*\n \* - "low" - the lowest note's number \(C1\)\n/);
    assert.equal(readFileSync(join(folder.lib, 'oboe.js'), 'utf-8'), '// <generated oboeData>\n// </generated oboeData>\n');
});


//
// measure/script.js, measure/splice.js
//


test('scriptContext', async () => {
    const {run, ...context} = scriptContext();
    assert.deepEqual(context, {'root': measureRoot, 'lib': instrumentsRoot, env, 'log': console.log, 'fetch': globalThis.fetch});
    assert.deepEqual(await run(execPath, ['--eval', 'process.stdout.write("printed")']), {'stdout': 'printed', 'stderr': ''});
    assert.deepEqual(scriptContext({'root': 'folder', 'env': {}}), {...scriptContext(), 'root': 'folder', 'env': {}});
    assert.ok(readFileSync(join(measureRoot, 'README.md'), 'utf-8').startsWith('# measure\n'));
    assert.ok(readFileSync(join(instrumentsRoot, 'piano.js'), 'utf-8').includes('// <generated pianoData>'));
});


test('runScript', () => {
    // The script that node was given is run with the command line's arguments - an imported one isn't
    const ran = [];
    const main = (args) => ran.push(args);
    runScript({'main': false}, main);
    assert.deepEqual(ran, []);
    runScript({'main': true}, main);
    assert.deepEqual(ran, [argv.slice(2)]);
    // (the script prints as it would to a file - in a terminal, the test runner asks its tests' processes for colors)
    const options = {'encoding': 'utf-8', 'env': {...env, 'FORCE_COLOR': '0'}};
    const output = execFileSync(execPath, [join(measureRoot, 'epiano/proto.js'), '0.7'], options);
    assert.match(output, /^40 pp @0\.1s {4}0/);
});


test('spliceData', (context) => {
    const folder = measureFolder(context);
    const path = join(folder.lib, 'kazoo.js');
    writeFileSync(path, 'before\n// <generated kazooData>\nold\n// </generated kazooData>\nafter\n');
    const text = objectText({'low': 60, 'notes': linesText([[1, 'two'], [3]].map(valueText), '    ')});
    const doc = 'The kazoo\'s data\n\n- "low" - its lowest';
    const length = spliceData('kazoo', {'name': 'kazooData', doc, 'type': 'Object', text}, folder.lib);
    assert.equal(readFileSync(path, 'utf-8'), `before
// <generated kazooData>
/* simple-lint-disable max-len */
/**
 * The kazoo's data
 *
 * - "low" - its lowest
 *
 * @returns {Object}
 */
function kazooData() {
    return {
        'low': 60,
        'notes': [
            [1,'two'],
            [3]
        ]
    };
}
/* simple-lint-enable max-len */
// </generated kazooData>
after
`);
    assert.equal(length, readFileSync(path, 'utf-8').length);
    assert.throws(
        () => spliceData('kazoo', {'name': 'otherData', 'doc': 'Other', 'type': 'Object', text}, folder.lib),
        new Error(`${path} has no "// <generated otherData>" and "// </generated otherData>"`)
    );
});


test('wrapText', () => {
    assert.equal(wrapText('one two three four', 9), 'one two\nthree\nfour');
    assert.equal(wrapText('one', 2), 'one');
});


//
// measure/pluckedNotes.js, measure/guitar/glib.js, measure/banjo/blib.js
//


test('compactNotes', () => {
    const tables = {
        '0': {'cents': 9, 'B': 9, 'partials': [[1, -30, -5, 0.5, -2], [3, -31, -5, 0.5, -2]]},
        '1': {'cents': 1.26, 'B': 0.00012345, 'partials': [[1, -10.4, -5.05, 0.123, -2.22], [2, -61, -6, 0.5, -3]]},
        '2': {'cents': 9, 'B': 9, 'partials': [[1, -5, -5, 0.5, -2], [2, -50, -6, 0.5, -3]]}
    };

    // A partial that's more than the floor below its note's strongest is left out - as is a pp partial with no fades
    assert.deepEqual(compactNotes((note, position) => tables[position], 60, 60, 50), [
        [1.3, 0.000123, [1, -10, -5, 0.12, -2.2], [1, -5, -5, 0.5, -2, 2, -50, -6, 0.5, -3], [1, -30]]
    ]);
});


test('evenNotes', () => {
    // Nine equal notes, but the middle one is 10 dB louder, and its loudness is its neighbors' after
    const notes = Array.from({'length': 9}, (unused, ix) => {
        const level = ix === 4 ? -10 : -20;
        return [0, 0, [1, level, -10, 1, -10], [1, level + 5, -10, 1, -10], [1, level - 5]];
    });
    const lines = [];
    const shifts = loudnessShifts(notes, 60);
    assert.ok(Math.abs(shifts[4] - (shifts[3] - 10)) <= 1);
    evenNotes(notes, 60, (...values) => lines.push(values.join(' ')));
    assert.deepEqual(lines, [`shifts ${shifts.join(' ')}`]);
    const levels = notes.map(([, , mf]) => mf[1]);
    assert.ok(levels.every((level) => Math.abs(level - levels[4]) <= 2));
    assert.deepEqual(notes[4], [0, 0, [1, levels[4], -10, 1, -10], [1, levels[4] + 5, -10, 1, -10], [1, levels[4] - 5]]);
});


test('referenceLevel, folderKnocks', () => {
    assert.equal(referenceLevel([[0, 0, [1, -9, -1, 1, -1]], [0, 0, [1, -30, -1, 1, -1, 2, -25, -1, 1, -1]]], 59), -25);

    // A folder's knocks are its pp's, its mf's, and its ff's
    const {pp, mf, ff} = JSON.parse(readFileSync(join(measureRoot, 'guitar/knocks.json'), 'utf-8'));
    assert.deepEqual(folderKnocks(measureRoot, 'guitar'), [pp, mf, ff]);
});


test('brightenNotes', () => {
    // Every note's ff is 4 dB louder than its mf, and its second partial 6 dB, but for a misread note (D2), which the model
    // has at mf and not at ff, and the beeps from A5, a fundamental alone - they're brightened as the others are, a partial
    // that no other note has as it is
    const notes = Array.from({'length': 47}, () => (
        [0, 0, [1, -20, -1, 1, -1, 2, -30, -1, 1, -1], [1, -16, -1, 1, -1, 2, -24, -1, 1, -1], [1, -30, 2, -40]]
    ));
    notes[0] = [0, 0, [1, -20, -2, 1, -1, 2, -30, -2, 1, -1, 7, -50, -2, 1, -1], [9, -45, -1, 1, -1], [1, -30, 7, -55, 9, -50]];
    for (let ix = 43; ix < 47; ix++) { notes[ix][3] = [1, -5, -1, 1, -1]; }
    const lines = [];
    const model = {'notes': [{'note': 38, 'dyn': 'mf'}, {'note': 39, 'dyn': 'mf'}, {'note': 39, 'dyn': 'ff'}, {'note': 40, 'dyn': 'ff'}]};
    brightenNotes(notes, model, (...values) => lines.push(values.join(' ')));
    assert.deepEqual(lines, ['misread ff 38']);
    assert.deepEqual(notes[0].slice(3), [[1, -16, -2, 1, -1, 2, -24, -2, 1, -1, 7, -50, -2, 1, -1], [1, -30, 7, -55]]);
    assert.deepEqual(notes[43][3], [1, -16, -1, 1, -1, 2, -24, -1, 1, -1]);
});


//
// measure/heldData.js, measure/cello/cdata.js, measure/harmonica/hdata.js
//


// A take's noise's bands - its first few, and no others
const takeBands = (...levels) => [...levels, ...Array(30 - levels.length).fill(null)];

// A held note's kept measurements
const heldNote = (note, dynamic, levels, other = {}) => ({
    note, dynamic, 'seconds': 1, 'cents': 5, 'attack': 0.1, 'string': 'sulG', 'open': 55,
    'harmonics': levels.map((level) => [level, 0.05, 1, 2.4]), 'noise': [null, -50, null], 'attackNoise': [null, null, -40], ...other
});


test('recordedTable', () => {
    const notes = [
        heldNote(60, 'mf', [-1, -10, -20], {'cents': 9}), heldNote(60, 'mf', [-2, -11, -21], {'cents': -3}),
        heldNote(60, 'mf', [-9], {'seconds': 0.5}), heldNote(60, 'ff', [-1, -5]), heldNote(65, 'mf', [-3, -12, -22, -32]),
        heldNote(61, 'mf', [-4], {'open': 48}), heldNote(61, 'mf', [-5], {'open': 41}),
        heldNote(62, 'mf', [-6]), heldNote(63, 'mf', [-7]), heldNote(64, 'mf', [-8])
    ];
    const lines = [];
    const table = recordedTable(notes, 60, 65, (line) => lines.push(line), () => 55);

    // C4's mf is its take that's nearest in tune (and that's long enough) - a note's three dynamics have the same harmonics
    assert.deepEqual(table[0][1], [[-2, -11], [5, 5], [2, 2], 1, [-46, -99], [-46, -36]]);
    assert.deepEqual(table[0][2][0], [-1, -5]);
    // its pp isn't recorded, and no note is at pp - it's its mf, unchanged
    assert.deepEqual(table[0][0][0], [-2, -11]);
    // Db4's takes are on other strings - its is the nearest one's, and its ff is C4's
    assert.deepEqual(table[1].map(([levels]) => levels), [[-4], [-4], [-1]]);
    // F4's ff is its mf's, with the mean difference of the notes at both - the last harmonic's, for those above - and as loud (2 dB
    // less, all of them)
    assert.deepEqual(table[5][2][0], [-3 + 1 - 2, -12 + 6 - 2, -22 + 6 - 2, -32 + 6 - 2]);
    assert.equal(lines[0].split(' ').slice(0, 4).join(' '), 'C4.pp<mf:sulG-3 C4.mf:sulG-3 C4.ff:sulG+5 Db4.pp<mf:sulG+5');
    assert.ok(lines[0].endsWith(' F4.pp<mf:sulG+5 F4.mf:sulG+5 F4.ff<mf:sulG+5'));
});


test('recordedTable, a note between its neighbors', () => {
    // C4 is flat and D4 is sharp, so Db4 is halfway from one to the other - and F4 is a fourth of the way from E4 to G#4
    const noise = {'noise': takeBands(-50), 'attackNoise': takeBands(-40)};
    const notes = ['pp', 'mf', 'ff'].flatMap((dynamic) => [
        heldNote(60, dynamic, [-10, -20], {...noise, 'cents': -20}),
        heldNote(62, dynamic, [-20, -40], {'noise': takeBands(-60), 'attackNoise': takeBands(-60), 'cents': 20}),
        heldNote(64, dynamic, [-10, -20], {...noise, 'cents': 0}), heldNote(68, dynamic, [-30, -60], {...noise, 'cents': 0})
    ]);
    const lines = [];
    const table = recordedTable(notes, 60, 68, (line) => lines.push(line));
    assert.deepEqual(table[1][0], [[-15, -30], [5, 5], [2, 2], 0, [-51, ...Array(29).fill(-99)], [-46, ...Array(29).fill(-99)]]);
    assert.deepEqual(table[5][0][0], [-15, -30]);
    assert.deepEqual(lines[0].split(' ').filter((take) => take.includes('pp')).slice(0, 6), [
        'C4.pp:sulG-20', 'Db4.pp<C4-D4', 'D4.pp:sulG+20', 'Eb4.pp<D4-E4', 'E4.pp:sulG+0', 'F4.pp<E4-Ab4'
    ]);
});


test('between', () => {
    const [first, second] = [
        {'levels': [-10, -20], 'attacks': [2, 4], 'fasts': [1, 1], 'noise': takeBands(-50), 'attackNoise': takeBands(-40, -40)},
        {'levels': [-20], 'attacks': [6], 'fasts': [3], 'noise': takeBands(-60, -70), 'attackNoise': takeBands(-60)}
    ];
    const middle = between(first, second, 0.5);
    assert.deepEqual([middle.attacks, middle.fasts], [[4, 7], [2, 0.5]]);
    // Its harmonics are between theirs, and they're as loud together as is between them
    assertNear(middle.levels[0] - middle.levels[1], 44.5, 1e-9);
    assertNear(levelTotal(middle.levels), (levelTotal(first.levels) + levelTotal(second.levels)) / 2, 1e-6);
    assert.deepEqual([middle.noise.slice(0, 3), middle.attackNoise.slice(0, 3)], [[-55, -70, null], [-50, -40, null]]);
    assert.deepEqual(between(second, first, 0.5), middle);
});


test('atNote, encodeTake', () => {
    const bands = {'noise': takeBands(null, -50), 'attackNoise': takeBands(null, null, -40)};
    const recorded = [heldNote(60, 'mf', [0, -10], bands), heldNote(64, 'mf', [-4, -20], bands)];
    const at = (note) => {
        const {below, above, 'take': measures} = atNote(recorded, note);
        return [below.note, above.note, measures.levels.map((level) => Number(level.toFixed(2)))];
    };
    assert.deepEqual([57, 60, 61, 64, 70].map(at), [
        [60, 60, [0, -10]], [60, 60, [0, -10]], [60, 64, [-0.96, -12.46]], [64, 64, [-4, -20]], [64, 64, [-4, -20]]
    ]);
    assert.deepEqual(encodeTake(atNote(recorded, 61).take, 1).slice(0, 4), [[-1], [5], [2], 1]);
    assert.deepEqual(encodeTake(atNote(recorded, 61, {'noiseBias': 0, 'fastMax': 1}).take, 1)[4].slice(0, 2), [-50, -99]);
});


test('harmonicCount, takeRow', () => {
    assert.deepEqual([24, 69, 127].map((note) => harmonicCount(note)), [48, 27, 1]);
    assert.equal(harmonicCount(24, 96), 96);
    const row = [[[1, 2, 3], [1, 2, 3], [1, 2, 3], 0, [], []], [[4, 5], [4, 5], [4, 5], 0, [], []]];
    assert.deepEqual(takeRow(row).map(([levels]) => levels), [[1, 2], [4, 5]]);
    assert.deepEqual(takeRow(row, () => 1).map(([, attacks]) => attacks), [[1], [4]]);
});


test('dynamicDifference', () => {
    // One note, whose pp is 10 dB and 20 dB quieter than its mf, and its noise 5 dB (its bands from another first band)
    const data = {'low': 60, 'notes': [[
        [[-10, -30, -99], [], [], 2, [-55, -65, -99]], [[0, -10, -20], [], [], 1, [-99, -50, -60, -70]], [[0, -10, -20], [], [], 9, [-1]]
    ]]};
    assert.deepEqual(dynamicDifference(data, 72, 0), {'levels': [-10, -20, 0], 'noise': -5});
    assert.deepEqual(dynamicDifference(data, 60, 1), {'levels': [0, 0, 0], 'noise': 0});
    assert.deepEqual(dynamicDifference(data, 60, 2), {'levels': [0, 0, 0], 'noise': 0});
});


test('oneDynamicTable', () => {
    // A take at C4, with the other data's second harmonic 10 dB quieter at pp than at mf, and 6 dB louder at ff, where its
    // harmonics are together as loud (1 dB less, both of them) - and with its noise's difference
    const take = heldNote(60, 'mf', [0, -10, -99], {'noise': takeBands(null, -50), 'attackNoise': takeBands(null, null, -40)});
    const data = {'low': 60, 'notes': [[
        [[0, -20], [], [], 1, [-55]], [[0, -10], [], [], 1, [-50]], [[0, -4], [], [], 1, [-48]]
    ]]};
    const lines = [];
    const table = oneDynamicTable([take], 60, 61, data, (line) => lines.push(line));
    assert.deepEqual(table[0].map(([levels]) => levels), [[0, -20, -99], [0, -10, -99], [-1, -5, -99]]);
    assert.deepEqual(table[0].map(([, , , first, noise, attackNoise]) => [first, noise[0], attackNoise[1]]), [
        [1, -51, -41], [1, -46, -36], [1, -44, -34]
    ]);
    assert.deepEqual(table[1], table[0]);
    assert.deepEqual(lines, ['C4:C4 Db4:C4']);
});


test('levelsEven', () => {
    // The notes' levels are even, but one take's harmonic is 30 dB dull and another's is 30 dB bright
    const table = Array.from({'length': 9}, () => [[-10, -10, -10, -10]]);
    table[4] = [[-10, -40, 20, -10]];
    const lines = [];
    const log = (...values) => lines.push(values.join(' '));
    assert.deepEqual(levelsEven(table, 60, log)[4], [[-10, -18, -2, -10]]);

    // A note with too few neighbors is as it is
    assert.deepEqual(levelsEven([[[-10]], [[-50]]], 60, log), [[[-10]], [[-50]]]);
    assert.equal(lines.at(-1), 'levels limited 0');
});


test('raiseFundamentals', () => {
    const levels = [[[-20, -5]], [[-20, -5]], [[-6, -5]]];
    const lines = [];
    raiseFundamentals(levels, 63, (...values) => lines.push(values.join(' ')));
    assert.deepEqual(levels, [[[-20, -5]], [[-9, -5]], [[-6, -5]]]);
    assert.deepEqual(lines, ['fundamentals raised 1']);
});


test('lowered', () => {
    // The Super 64's second harmonic is 10 dB louder at the note than at the lowest, and its noise 6 dB
    const measures = {'levels': [-3, -13, -99, -40], 'attacks': [1], 'noise': [-60, null, -70], 'attackNoise': [-50, null, -99]};
    const low = {'levels': [-5, -15, -20], 'noise': [-60, -60, null], 'attackNoise': [-50, -60, -50]};
    const at = {'levels': [-5, -5, -20], 'noise': [-54, -60, -50], 'attackNoise': [-44, -60, -50]};
    const {levels, attacks, noise, attackNoise} = lowered(measures, low, at);
    const power = (values) => 10 * Math.log10(values.reduce((sum, level) => sum + 10 ** (level / 10), 0));
    assert.ok(Math.abs(power(levels) - power(measures.levels)) < 0.001);
    const shift = levels[0] + 3;
    assert.ok(shift < 0);
    assert.deepEqual([levels, attacks, noise, attackNoise], [
        [-3 + shift, -3 + shift, -99, -40 + shift], [1], [-54 + shift, null, -70 + shift], [-44 + shift, null, -99]
    ]);
});


//
// measure/hitData.js, measure/mallets/mlib.js
//


test('hitData', () => {
    const tones = [[440.123456, -10.04, -20, 0.12345, -5.06], [880, -71, -20, 0.1, -5], [660, -60, -99999, -1, 3]];
    const bands = [[-30, 0.00123456, -100, 0.05, -50], [-51, 0.002, -100, 0.05, -50], [-120, 0, -200, 0.05, -200]];
    assert.deepEqual(hitData({tones, bands}, 2, 1, 40), [
        [440.1, -8, -20, 0.123, -5.1, 660, -58, -30000, 0, -0.5], [0, -28, 0.0012, -100, 0.05, -50]
    ]);
    assert.deepEqual(hitData({tones, bands}, 0, 1, 60)[1].filter((value, ix) => ix % 6 === 0), [0, 1]);
});


test('limitTap', () => {
    // A celesta's tap is at most 30 dB below its lasting tones - its clicks and its noise are lowered together
    const tones = [[1, -10, -20, 0.1, -20], [6, -30, -600, 0.1, -600], [7, -30, -100, 0.1, -100]];
    const bands = [[-35, 0.01, -300, 0.1, -300]];
    assert.deepEqual(limitTap('celesta', {tones, bands}), {
        'tones': [tones[0], [6, -40, -600, 0.1, -600], tones[2]], 'bands': [[-45, 0.01, -300, 0.1, -300]]
    });
    assert.deepEqual(limitTap('marimba', {tones, bands}), {tones, bands});
});


test('the mallets\' shifts', (context) => {
    // The library's hits are as loud as each other - so normalized again, their shifts are the same, and with no shifts, the
    // data's hits would each need what they have
    const folder = measureFolder(context, ['mallets/measured.json', 'mallets/shifts.json']);
    const path = join(folder.root, 'mallets/shifts.json');
    const kept = JSON.parse(readFileSync(path, 'utf-8'));
    malletsMain(['normalize', 'celesta'], folder);
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf-8')), kept);
    assert.deepEqual(folder.lines, [`celesta      ${Array(9).fill('-20.0').join(' ')}`]);

    // Without the shifts (the folder has none), each is what brings the library's hit to -20 dB
    writeFileSync(path, JSON.stringify({'celesta:69:1': 5}));
    malletsMain(['normalize'], folder);
    const shifts = JSON.parse(readFileSync(path, 'utf-8'));
    assert.equal(shifts['celesta:69:1'], 5);
    assert.equal(shifts['celesta:70:1'], 0);
    assert.deepEqual(Object.keys(shifts).sort(), Object.keys(kept).sort());

    // With no shifts at all, the data's hits are their measurements
    rmSync(path);
    malletsMain([], folder);
    const [{tones}] = JSON.parse(readFileSync(join(folder.root, 'mallets/measured.json'), 'utf-8')).celesta;
    const text = readFileSync(join(folder.lib, 'celesta.js'), 'utf-8');
    const [[ratio, level]] = tones;
    assert.ok(text.includes(`[${Number(ratio.toFixed(4))},${Number(level.toFixed(1))},`));
});
