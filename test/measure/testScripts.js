// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The measuring scripts that download, that run other programs and each other, and that change the synthesizer's gains
// (measure/)

import {FOLDERS, main as pluckedMain} from '../../measure/plucked.js';
import {IOWA_FOLDERS, main as fetchMain, pageRecordings} from '../../measure/fetch.js';
import {basename, join} from 'node:path';
import {changedModules, heldRecording, measureFolder, projectRoot} from './util.js';
import {main as convertMain, convertedName} from '../../measure/afconvert.js';
import {copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {joinSamples, writeFloatWav} from '../../measure/wav.js';
import {measureRoot, scriptContext} from '../../measure/script.js';
import {scaleGain, main as setgainMain} from '../../measure/setgain.js';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {execPath} from 'node:process';
import {main as heldRunsMain} from '../../measure/heldRuns.js';
import {noteFrequency} from '../../measure/dsp.js';
import {setImmediate} from 'node:timers/promises';
import test from 'node:test';


// A web that has pages, by their URLs - and the most of them that were being fetched at a time
function mockFetch(pages) {
    const fetched = [];
    let [now, most] = [0, 0];
    const fetch = async (url, {headers}) => {
        assert.deepEqual(headers, {'User-Agent': 'Mozilla/5.0'});
        fetched.push(url);
        now += 1;
        most = Math.max(most, now);
        await setImmediate();
        now -= 1;
        return new Response(pages[url] ?? 'Not found', {'status': url in pages ? 200 : 404});
    };
    return {fetch, fetched, 'most': () => most};
}

// A program that converts recordings - it copies them - and its calls' arguments
function mockConvert() {
    const calls = [];
    return {calls, 'run': (file, args) => {
        assert.equal(file, 'afconvert');
        calls.push(args.map((arg) => (arg.startsWith('/') ? basename(arg) : arg)).join(' '));
        copyFileSync(...args.slice(-2));
        return Promise.resolve({'stdout': ''});
    }};
}


//
// measure/fetch.js
//


test('fetch, a folder\'s URLs', async (context) => {
    // Each recording is named as its URL is, and one that's there isn't fetched again
    const folder = measureFolder(context);
    const {root, lines} = folder;
    const urls = Array.from({'length': 12}, (unused, ix) => `https://example.com/a%20banjo/A%23${ix}.wav`);
    mkdirSync(join(root, 'banjo/dl'), {'recursive': true});
    writeFileSync(join(root, 'banjo/urls.txt'), `${urls.join('\n')}\n`);
    writeFileSync(join(root, 'banjo/dl/A#3.wav'), 'kept');
    const {fetch, fetched, most} = mockFetch(Object.fromEntries(urls.map((url) => [url, `the samples of ${url}`])));
    await fetchMain(['banjo'], {...folder, fetch});
    assert.deepEqual(fetched, urls.filter((unused, ix) => ix !== 3));
    assert.equal(most(), 8);
    assert.deepEqual(readdirSync(join(root, 'banjo/dl')).sort(), urls.map((unused, ix) => `A#${ix}.wav`).sort());
    assert.equal(readFileSync(join(root, 'banjo/dl/A#11.wav'), 'utf-8'), `the samples of ${urls[11]}`);
    assert.equal(readFileSync(join(root, 'banjo/dl/A#3.wav'), 'utf-8'), 'kept');
    assert.deepEqual(lines, ['banjo 12']);

    // One that can't be fetched is an error, and it isn't kept
    writeFileSync(join(root, 'banjo/urls.txt'), 'https://example.com/none.wav\n');
    await assert.rejects(fetchMain(['banjo'], {...folder, fetch}), new Error('404 https://example.com/none.wav'));
    assert.equal(existsSync(join(root, 'banjo/dl/none.wav')), false);
});


test('fetch, checked recordings', async (context) => {
    // A recording whose SHA-256 is known is checked, and the Internet Archive's are fetched one at a time
    const folder = measureFolder(context);
    mkdirSync(join(folder.root, 'bench'));
    const urls = ['a', 'b', 'c'].map((name) => `https://web.archive.org/web/1id_/https://example.com/${name}.wav`);
    const {fetch, fetched, most} = mockFetch(Object.fromEntries(urls.map((url) => [url, 'samples'])));
    const hash = createHash('sha256').update('samples').digest('hex');
    writeFileSync(join(folder.root, 'bench/urls.txt'), urls.map((url) => `${url} ${hash}\n`).join(''));
    await fetchMain(['bench'], {...folder, fetch});
    assert.deepEqual(fetched, urls);
    assert.equal(most(), 1);
    assert.deepEqual(readdirSync(join(folder.root, 'bench/dl')), ['a.wav', 'b.wav', 'c.wav']);

    writeFileSync(join(folder.root, 'bench/urls.txt'), `${urls[0].replace('a.wav', 'd.wav')} ${hash}\n`);
    const other = mockFetch({[urls[0].replace('a.wav', 'd.wav')]: 'other samples'});
    await assert.rejects(fetchMain(['bench'], {...folder, 'fetch': other.fetch}), /d\.wav isn't the recording it was$/);
    assert.equal(existsSync(join(folder.root, 'bench/dl/d.wav')), false);
});


test('fetch, previews', async (context) => {
    // Each preview is converted to a WAV that's named for its note - the kept URLs are as many as the notes
    for (const [name, first, last, format] of [
        ['panFlute', 'PanPipe_G4.wav', 'PanPipe_C6.wav', 'LEF32'], ['mallets/celesta', 'Celesta_C5_.wav', 'Celesta_B4_.wav', 'LEI16']
    ]) {
        const folder = measureFolder(context, [`${name}/urls.txt`]);
        const urls = readFileSync(join(folder.root, name, 'urls.txt'), 'utf-8').trim().split('\n');
        const {fetch} = mockFetch(Object.fromEntries(urls.map((url) => [url, url])));
        const {calls, run} = mockConvert();
        await fetchMain([name], {...folder, fetch, run});
        const directory = join(folder.root, name, 'dl');
        assert.equal(readdirSync(directory).length, urls.length);
        assert.equal(readFileSync(join(directory, first), 'utf-8'), urls[0]);
        assert.equal(readFileSync(join(directory, last), 'utf-8'), urls.at(-1));
        assert.equal(calls[0], `-f WAVE -d ${format}@44100 -c 1 ${first}.mp3 ${first}`);
    }
});


test('pageRecordings', () => {
    const html = '<a href="MIStuba.html">Tuba</a> <a href="sound files/Brass/Tuba.pp. E2B2.aiff">pp</a>\n' +
        '<a href="Tuba.ff.C1B1.aiff">ff</a> <a href="sound files/Brass/Tuba.ambient.silence.aiff">silence</a>';
    const recordings = [
        {'url': 'https://theremin.music.uiowa.edu/sound%20files/Brass/Tuba.pp.%20E2B2.aiff', 'file': 'Tuba.pp.E2B2.aiff'},
        {'url': 'https://theremin.music.uiowa.edu/sound%20files/Brass/Tuba.ff.C1B1.aiff', 'file': 'Tuba.ff.C1B1.aiff'}
    ];
    assert.deepEqual(pageRecordings(html, {'skip': 'silence', 'unlinked': ['Tuba.ff.C1B1.aiff']}), recordings);
    assert.deepEqual(pageRecordings(html, {}).map(({file}) => file), ['Tuba.pp.E2B2.aiff', 'Tuba.ambient.silence.aiff']);
    assert.deepEqual(pageRecordings(html, {'only': '.pp.'}).map(({file}) => file), ['Tuba.pp.E2B2.aiff']);
});


//
// measure/afconvert.js
//


test('convertedName', () => {
    for (const [file, name] of [
        ['Banjo_Common - A#4_10.wav', 'As4_10.wav'], ['Cello.pizz.ff.sulA.A3Ab4.mono.aif', 'Cello.pizz.ff.sulA.A3Ab4.wav'],
        ['Guitar.ff.sul_E.E4B4.mono.aif', 'Guitar.ff.sul_E.E4B4.mono.wav'], ['Piano.ff.A0.aiff', 'Piano.ff.A0.wav']
    ]) {
        assert.equal(convertedName(file), name);
    }
});


test('afconvert', async (context) => {
    const folder = measureFolder(context);
    const directory = join(folder.root, 'pizz/viola');
    mkdirSync(join(directory, 'dl'), {'recursive': true});
    for (const name of ['Viola.pizz.b.mono.aif', 'Viola.pizz.a.wav']) { writeFileSync(join(directory, 'dl', name), name); }
    const {calls, run} = mockConvert();
    await convertMain(['pizz/viola'], {...folder, run});
    assert.deepEqual(calls, [
        '-f WAVE -d LEF32@44100 -c 1 Viola.pizz.a.wav Viola.pizz.a.wav',
        '-f WAVE -d LEF32@44100 -c 1 Viola.pizz.b.mono.aif Viola.pizz.b.wav'
    ]);
    assert.deepEqual(readdirSync(join(directory, 'ref')).sort(), ['Viola.pizz.a.wav', 'Viola.pizz.b.wav']);

    // In its own folder, a recording isn't converted onto itself
    calls.length = 0;
    await convertMain(['pizz/viola', 'dl'], {...folder, run});
    assert.deepEqual(calls, ['-f WAVE -d LEF32@44100 -c 1 Viola.pizz.b.mono.aif Viola.pizz.b.wav']);
    assert.deepEqual(folder.lines, ['pizz/viola 2', 'pizz/viola 3']);
});


//
// measure/heldRuns.js
//


test('the runs of notes, from their pages to their notes', async (context) => {
    // A tuba's page has one run, of three notes, and so has a bassoon's
    const folder = measureFolder(context);
    const {root, lines} = folder;
    const run = joinSamples([36, 37, 38].map((note) => heldRecording(noteFrequency(note), 1.5)));
    const path = join(root, 'run.wav');
    writeFloatWav(path, run);
    const site = 'https://theremin.music.uiowa.edu';
    const {fetch} = mockFetch({
        [`${site}/MIStuba.html`]: '<a href="sound files/Tuba.mf.C2D2.aiff">',
        [`${site}/sound%20files/Tuba.mf.C2D2.aiff`]: readFileSync(path),
        [`${site}/MISbassoon.html`]: '<a href="sound files/Bassoon.ff.C2D2.aiff">',
        [`${site}/sound%20files/Bassoon.ff.C2D2.aiff`]: readFileSync(path)
    });

    // The folders are measured together, by scripts in processes of their own, in the context's folder
    const convert = mockConvert();
    let [now, most] = [0, 0];
    const runProgram = async (file, ...args) => {
        if (file !== execPath) { return convert.run(file, ...args); }
        now += 1;
        most = Math.max(most, now);
        const printed = await scriptContext().run(file, ...args);
        now -= 1;
        return printed;
    };
    await heldRunsMain(['winds/tuba', 'winds/bassoon'], {...folder, fetch, 'run': runProgram});
    assert.equal(most, 4);
    for (const [name, file, dynamic] of [['tuba', 'Tuba.mf.C2D2.wav', 'mf'], ['bassoon', 'Bassoon.ff.C2D2.wav', 'ff']]) {
        const notes = JSON.parse(readFileSync(join(root, `winds/${name}/notes.json`), 'utf-8'));
        assert.deepEqual(notes.map((note) => [note.file, note.dynamic, note.note]), [36, 37, 38].map((note) => [file, dynamic, note]));
    }
    assert.equal(lines.filter((line) => /^Tuba\.mf\.C2D2 +chromatic C2\S+ Db2\S+ D2/.test(line)).length, 1);

    // With no folder named, it's every one of them
    const fetched = [];
    await assert.rejects(heldRunsMain([], {...folder, 'fetch': (url) => {
        fetched.push(url);
        return Promise.resolve(new Response('', {'status': 503}));
    }}), new Error(`503 ${site}/MIScello.html`));
    assert.equal(fetched.length, 1);
    assert.equal(IOWA_FOLDERS.length, 12);
});


//
// measure/plucked.js
//


test('plucked, its steps', async (context) => {
    // Every plucked instrument's kept measurements
    const kept = [...FOLDERS.map((name) => `${name}/raw.json`), 'harp/raw.mf.json', 'harpsi/raw.mf.json', 'sitar/raw.mf.json'];
    const files = [...kept, ...FOLDERS.flatMap((name) => [`${name}/model.json`, `${name}/knocks.json`])];
    const folder = measureFolder(context, files);
    const {root, lines} = folder;
    const calls = [];
    const run = async (file, [script, ...args], {env}) => {
        assert.equal(file, execPath);
        assert.deepEqual(env, {'MEASURE_ROOT': root});
        const call = [script.slice(measureRoot.length + 1), ...args].join(' ');
        calls.push(`${call} starts`);
        await setImmediate();
        calls.push(`${call} ends`);
    };

    // The modules are written from what's kept - no recording is read - and they're the library's
    const modules = ['banjo', 'bass', 'electricGuitar', 'guitar', 'harp', 'harpsichord', 'piano', 'pizzicato', 'sitar', 'uprightBass'];
    const empty = () => {
        for (const name of modules) {
            const path = join(folder.lib, `${name}.js`);
            writeFileSync(path, readFileSync(path, 'utf-8').replace(/(?<=\/\/ <generated \w+>\n)[^]*?(?=\/\/ <\/generated \w+>)/, ''));
        }
        assert.deepEqual(changedModules(folder), modules.map((name) => `${name}.js`));
    };
    empty();
    await pluckedMain(['write'], {...folder, run});
    assert.deepEqual(changedModules(folder), []);
    assert.deepEqual([calls, lines], [[], ['write done']]);

    // The electric guitar's knock is fitted before the others', which are fitted together
    empty();
    lines.length = 0;
    await pluckedMain(['knocks'], {...folder, run});
    assert.deepEqual(changedModules(folder), []);
    assert.deepEqual(lines, ['knocks done', 'write done']);
    const others = FOLDERS.filter((name) => name !== 'eguitar');
    assert.deepEqual(calls, [
        'knocks.js eguitar starts', 'knocks.js eguitar ends',
        ...others.map((name) => `knocks.js ${name} starts`), ...others.map((name) => `knocks.js ${name} ends`)
    ]);

    // Every step - the folders are measured together, then their models are built, before their knocks are fitted
    const banjo = JSON.parse(readFileSync(join(root, 'banjo/raw.json'), 'utf-8'));
    writeFileSync(join(root, 'banjo/raw.mf.json'), JSON.stringify(banjo.filter(({dyn}) => dyn === 'mf')));
    writeFileSync(join(root, 'pizz/cello/raw.all.json'), 'an old measurement');
    const model = readFileSync(join(root, 'harp/model.json'), 'utf-8');
    writeFileSync(join(root, 'harp/model.json'), 'an old model');
    [calls.length, lines.length] = [0, 0];
    await pluckedMain([], {...folder, 'run': (...args) => {
        const isKnocks = args[1][0].endsWith('/knocks.js');
        assert.equal(readFileSync(join(root, 'harp/model.json'), 'utf-8'), isKnocks ? model : 'an old model');
        return run(...args);
    }});
    assert.deepEqual(lines, ['measure done', 'knocks done', 'write done']);
    assert.deepEqual(calls.slice(0, FOLDERS.length), [
        'piano/measure.js starts', ...FOLDERS.slice(1).map((name) => `pluckedAnalyze.js ${name} starts`)
    ]);
    assert.equal(calls.length, 4 * FOLDERS.length);
    const cello = (directory, name) => readFileSync(join(directory, 'pizz/cello', name), 'utf-8');
    assert.equal(cello(root, 'raw.all.json'), cello(measureRoot, 'raw.json'));
});


//
// measure/setgain.js
//


test('setgain', (context) => {
    // An instrument's gain, and a drum's, are scaled - and nothing else is
    const folder = measureFolder(context);
    const path = join(folder.lib, '../synth.js');
    const synth = readFileSync(join(projectRoot, 'lib/synth.js'), 'utf-8');
    writeFileSync(path, synth);
    setgainMain(['piano=6', 'drumKick=-6'], folder);
    const [before, after] = [synth, readFileSync(path, 'utf-8')].map((text) => text.split('\n'));
    assert.equal(after.length, before.length);
    const changed = before.flatMap((line, ix) => (line === after[ix] ? [] : [[line, after[ix]]]));
    const gains = changed.map((lines) => lines.map((line) => Number(line.match(/'gain': ([0-9.]+)/)[1])));
    assert.equal(changed.length, 2);
    gains.sort(([gain1], [gain2]) => gain1 - gain2).forEach(([was, is], ix) => {
        assert.equal(is, Math.round(was * 10 ** ([6, -6][ix] / 20) * 100) / 100);
    });
    assert.deepEqual(folder.lines, [`piano ${gains[0].join(' -> ')}`, `drumKick ${gains[1].join(' -> ')}`]);
    assert.ok(changed.some(([line]) => line.includes('\'drumKick\'')));

    assert.throws(() => scaleGain(synth, 'kazoo', 1), new Error('lib/synth.js has no "kazoo"'));
});
