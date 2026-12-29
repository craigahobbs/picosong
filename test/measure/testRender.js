// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The renders' tools (measure/render/), the parts' times (measure/partTimes.js), and the measuring scripts' library
// (measure/lib.js)

import {addNoise, addTone, measureFolder, projectRoot, silence} from './util.js';
import {main as aweightMain, levelsOf} from '../../measure/render/aweight.js';
import {main as calSongsMain, calibrationSong, soloSong} from '../../measure/render/calSongs.js';
import {existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync} from 'node:fs';
import {findPops, main as popsMain} from '../../measure/render/pops.js';
import {instrumentData, measuredHitSamples, measuredSamples} from '../../measure/lib.js';
import {pitchNumbers, instruments as songInstruments} from '../../lib/music.js';
import {main as roughMain, roughness} from '../../measure/render/rough.js';
import {SR} from '../../measure/dsp.js';
import {strict as assert} from 'node:assert';
import {instrumentGet} from '../../lib/instruments/index.js';
import {join} from 'node:path';
import {once} from 'node:events';
import {originalsText} from '../util.js';
import {parseSongMarkdown} from '../../lib/songMarkdownParser.js';
import {main as partTimesMain} from '../../measure/partTimes.js';
import {main as renderMain} from '../../measure/render/render.js';
import {renderPage} from '../../measure/render/page/render.js';
import {renderServer} from '../../measure/render/server.js';
import test from 'node:test';
import {validateSong} from '../../lib/model.js';
import {writeFloatWav} from '../../measure/wav.js';


// Assert that a value is within a tolerance of what it should be
function assertNear(value, expected, tolerance, what = '') {
    assert.ok(Math.abs(value - expected) <= tolerance, `${what} ${value} isn't within ${tolerance} of ${expected}`);
}


test('measure/lib.js', () => {
    assert.equal(instrumentData('piano'), instrumentGet('piano').data);
    assert.deepEqual(measuredSamples('piano', 60, 1, 8000), instrumentGet('piano').samples(60, 1, 8000));
    assert.deepEqual(measuredHitSamples('kick', 1, 8000), instrumentGet('drums').samples('kick', 1, 8000));
});


//
// measure/render/
//


test('render/aweight', (context) => {
    // A 1 kHz tone is as loud A-weighted as flat, and a 100 Hz tone is 19 dB quieter
    const [middle, low, both] = [[[1000, -20]], [[100, -20]], [[1000, -20], [4000, -20]]].map((tones) => (
        levelsOf(tones.reduce((samples, [frequency, level]) => addTone(samples, frequency, level), silence(0.5)))
    ));
    assertNear(middle.weighted, middle.flat, 0.05);
    assertNear(low.weighted - low.flat, -19.1, 0.3);
    assertNear(both.high, -3, 0.1);

    // The new build's render is 6 dB louder
    const folder = measureFolder(context);
    mkdirSync(join(folder.root, 'render/out'), {'recursive': true});
    writeFloatWav(join(folder.root, 'render/out/carnation-pub-song-stream.wav'), addNoise(silence(0.5), -30));
    writeFloatWav(join(folder.root, 'render/out/carnation-new-song-stream.wav'), addNoise(silence(0.5), -24));
    aweightMain(['song'], folder);
    assert.match(folder.lines[0], /^song {13}A-weighted new-old 6\.0 dB; flat 6\.0 dB; above 2 kHz old (-0\.\d) new \1$/);
});


test('render/calSongs', (context) => {
    // An instrument's calibration song is its notes, in the middle of its range, at two volumes
    const {'songs': originals} = parseSongMarkdown(originalsText).album;
    const [original] = originals;
    const guitar = songInstruments.find(({name}) => name === 'acousticGuitar');
    const song = calibrationSong(guitar, original);
    for (const instrument of songInstruments) {
        assert.deepEqual(validateSong(calibrationSong(instrument, original)), [], instrument.name);
    }
    assert.equal(song.title, 'Calibration acousticGuitar');
    assert.deepEqual(Object.values(song.voices), [0.7, 1].map((volume) => ({'instrument': 'acousticGuitar', volume})));
    const {bars} = song.sections.A.parts.lead;
    assert.equal(bars.length, 8);
    const notes = bars.flat(3).filter((note) => note !== '-').map((note) => pitchNumbers[note]);
    const [low, high] = [guitar.low, guitar.high].map((note) => pitchNumbers[note]);
    const margin = Math.round(0.2 * (high - low));
    assert.ok(notes.length > 20 && notes.every((note) => note >= low + margin && note <= high - margin));
    assert.deepEqual(new Set(notes.map((note) => [0, 2, 4, 5, 7, 9, 11].includes(note % 12))), new Set([true]));

    // A song's instrument alone - its other voices and its drums rest
    const [[voice, {instrument}]] = Object.entries(original.voices);
    const solo = soloSong(original, instrument);
    const sounding = Object.keys(original.voices).filter((name) => !solo.form[0].rest.includes(name));
    assert.ok(sounding.includes(voice) && sounding.every((name) => original.voices[name].instrument === instrument));
    assert.ok(Object.keys(original.drums).every((drum) => solo.form.every(({rest}) => rest.includes(drum))));

    const folder = measureFolder(context);
    mkdirSync(join(folder.root, 'render/page'), {'recursive': true});
    calSongsMain(['acousticGuitar', 'piano'], folder);
    const read = () => JSON.parse(readFileSync(join(folder.root, 'render/page/carnation.json'), 'utf-8'));
    assert.deepEqual(read()['cal-acousticGuitar'], JSON.parse(JSON.stringify(song)));
    calSongsMain([], {...folder, 'env': {'EXTRA': `${original.title}:${instrument}`}});
    const name = `${instrument}-${original.title.replace(/[^A-Za-z]/g, '')}`;
    assert.deepEqual(read(), {[name]: JSON.parse(JSON.stringify(solo))});
    assert.deepEqual(folder.lines, ['cal-acousticGuitar cal-piano', name]);
});


test('render/pops', (context) => {
    // Two clicks - one with a weaker one right after it, and one with one right before it, in a noise
    const samples = addTone(silence(1), 200, -20);
    samples[10000] += 0.3;
    samples[10500] += 0.1;
    addNoise(samples.subarray(29500, 30100), -50);
    samples[30000] += 0.1;
    samples[30600] += 0.4;
    const pops = findPops(samples, 8);
    assert.deepEqual(pops.map(({ix}) => Math.abs(ix - 10001) <= 1 || Math.abs(ix - 30601) <= 1), [true, true]);
    assertNear(pops[0].bend, 0.6, 0.02);
    assert.ok(pops[0].ratio > 8);
    assert.deepEqual(findPops(samples, 1000), []);

    const folder = measureFolder(context);
    const path = join(folder.root, 'render.wav');
    writeFloatWav(path, samples);
    popsMain([path], folder);
    assert.equal(folder.lines[0], '2 pops');
    assert.match(folder.lines[1], /^0\.227s x\d+ 0\.[56]\d\d\n0\.694s x\d+ 0\.[78]\d\d$/);
    popsMain([path, '1000'], folder);
    assert.deepEqual(folder.lines.slice(2), ['0 pops', '']);
});


test('render/rough', (context) => {
    // Four seconds - a steady tone, one whose loudness flutters 60 times a second by a fifth, silence, and a steady one
    const samples = addTone(silence(4.5), 1000, -10);
    for (let ix = 0; ix < SR; ix++) {
        samples[SR + ix] *= 1 + 0.2 * Math.sin(2 * Math.PI * 60 * ix / SR);
        samples[2 * SR + ix] = 0;
    }
    const rows = roughness(samples);
    assert.deepEqual(rows.map(([second]) => second), [0, 1, 3]);
    assertNear(rows[1][1], 20 * Math.log10(0.2), 2.5);
    assert.ok(rows[0][1] < -40);

    const folder = measureFolder(context);
    const path = join(folder.root, 'render.wav');
    writeFloatWav(path, samples);
    roughMain([path, '1'], folder);
    assert.match(folder.lines[0], /^median -\d+\.\d \| worst 1s:\d+\.\d$/);
    roughMain([path], folder);
    assert.equal(folder.lines[1].split('worst ')[1].split(' ').length, 3);
});


test('render/server', async (context) => {
    const {root} = measureFolder(context);
    const [page, out] = ['page', 'out'].map((name) => join(root, name));
    [join(page, 'sub'), out].forEach((path) => mkdirSync(path, {'recursive': true}));
    writeFileSync(join(page, 'index.html'), '<p>Hello</p>');
    writeFileSync(join(page, 'sub/data.bin'), 'data');
    const {server, finished} = renderServer({page}, out);
    context.after(() => server.close());
    await once(server, 'listening');
    const get = async (path, options) => {
        const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, options);
        return [response.status, response.headers.get('Content-Type'), await response.text()];
    };
    assert.deepEqual(await get('/page/index.html'), [200, 'text/html', '<p>Hello</p>']);
    assert.deepEqual(await get('/page/sub/data.bin'), [200, 'application/octet-stream', 'data']);
    assert.deepEqual(await get('/page/none.html'), [404, null, 'Not found']);
    assert.deepEqual(await get('/other/index.html'), [404, null, 'Not found']);

    // A post saves a file, or it's the page's end
    assert.deepEqual(await get('/save/song.wav', {'method': 'POST', 'body': 'samples'}), [200, null, 'ok']);
    assert.equal(readFileSync(join(out, 'song.wav'), 'utf-8'), 'samples');
    await get('/done', {'method': 'POST', 'body': 'finished'});
    assert.equal(await finished, 'finished');
});


// A program that's Chrome - "visit" is what its page does, given its URL - until it's killed
const mockChrome = (visit, calls) => (file, args, options) => {
    const {promise, resolve, reject} = Promise.withResolvers();
    calls.push({file, args, options});
    promise.child = {'kill': () => reject(new Error('killed'))};
    visit(args.at(-1), resolve);
    return promise;
};


test('render/render', async (context) => {
    // Chrome opens the page, which has the page's files and the build's library, and posts what it's done
    const folder = measureFolder(context);
    const {root, lines} = folder;
    mkdirSync(join(root, 'render'));
    symlinkSync(join(projectRoot, 'measure/render/page'), join(root, 'render/page'));
    const calls = [];
    const texts = [];
    await renderMain(['new'], {...folder, 'run': mockChrome(async (url) => {
        for (const path of [url, '/page/render.js', '/lib/index.js', '/node_modules/bare-script/package.json']) {
            const response = await fetch(new URL(path, url));
            texts.push([response.status, await response.text()]);
        }
        await fetch(new URL('/done', url), {'method': 'POST', 'body': 'The songs'});
    }, calls)});
    assert.deepEqual(lines, ['The songs']);
    assert.deepEqual(texts.map(([status]) => status), [200, 200, 200, 200]);
    assert.equal(texts[2][1], readFileSync(join(projectRoot, 'lib/index.js'), 'utf-8'));
    const [{file, args, options}] = calls;
    assert.match(file, /Google Chrome$/);
    assert.match(args.at(-1), /^http:\/\/127\.0\.0\.1:\d+\/page\/render\.html\?build=new$/);
    assert.deepEqual(options, {'timeout': 280000});

    // Its profile is removed
    assert.equal(existsSync(args.find((arg) => arg.startsWith('--user-data-dir=')).split('=')[1]), false);

    // Another build's library is its checkout's - and Chrome may end before its page does
    const checkout = join(root, 'checkout');
    mkdirSync(join(checkout, 'lib'), {'recursive': true});
    writeFileSync(join(checkout, 'lib/index.js'), 'the old library');
    lines.length = 0;
    await renderMain(['pub', checkout], {...folder, 'run': mockChrome(async (url, end) => {
        assert.equal(await (await fetch(new URL('/lib/index.js', url))).text(), 'the old library');
        end();
    }, calls)});
    assert.deepEqual(lines, ['Chrome ended']);

    // One that can't be run is an error
    await assert.rejects(renderMain(['new'], {...folder, 'run': () => (
        Object.assign(Promise.reject(new Error('no Chrome')), {'child': {'kill': () => null}})
    )}), new Error('no Chrome'));
});


// A page's window - its clock goes on by its waits, and by ten milliseconds for each block of a song - and what it posts
function mockWindow(songs, tasks) {
    let now = 0, observed = null;
    const posts = [];
    const window = {
        'location': {'href': 'http://127.0.0.1/page/render.html?build=new'},
        'performance': {'now': () => now},
        'setTimeout': (callback, milliseconds) => {
            now += milliseconds;
            queueMicrotask(callback);
        },
        'fetch': (path, options = null) => {
            if (options !== null) { posts.push([path, options.body]); }
            return Promise.resolve({'json': () => Promise.resolve(songs)});
        },
        'PerformanceObserver': function PerformanceObserver(callback) {
            observed = callback;
            this.observe = (options) => assert.deepEqual(options, {'type': 'longtask', 'buffered': true});
        }
    };
    const library = {
        'sampleRate': 10,
        'toWav': (channels, rate) => ({channels, rate}),
        async *stream(blocks) {
            for (const block of blocks) {
                now += 10;
                observed({'getEntries': () => tasks.map((duration) => ({duration}))});
                yield block.map((samples) => Float32Array.from(samples));
            }
        }
    };
    return {window, library, posts};
}


test('render/page/render', async () => {
    // Each song's WAV is its blocks, joined, and its times and its peak are said at the end
    const {window, library, posts} = mockWindow({
        'One': [[[0.1, 0.2], [0, 0]], [[0.3], [-0.5]]], 'Two': [[[0.25], [0.25]]]
    }, [60, 80]);
    await renderPage(library, window);
    assert.deepEqual(posts.map(([path]) => path), ['/save/carnation-new-One-stream.wav', '/save/carnation-new-Two-stream.wav', '/done']);
    assert.deepEqual(posts[0][1], {'channels': [[0.1, 0.2, 0.3], [0, 0, -0.5]].map((samples) => Float32Array.from(samples)), 'rate': 10});
    assert.deepEqual(posts[2][1].split('\n'), [
        'One                      first block 10 ms, streamed 20 ms, long tasks 4 worst 80 total 280 ms, 0.3 s, peak 0.50',
        'Two                      first block 10 ms, streamed 10 ms, long tasks 2 worst 80 total 140 ms, 0.1 s, peak 0.25'
    ]);
});


test('render/page/render, an error', async () => {
    // A song that can't be rendered is said, and the page ends
    const {window, posts} = mockWindow({'One': []}, []);
    await renderPage({'stream': () => { throw new Error('no song'); }}, window);
    assert.equal(posts.length, 1);
    assert.match(posts[0][1], /^ERROR Error: no song\n/);
});


//
// measure/partTimes.js
//


test('partTimes', async (context) => {
    // Another checkout, whose album is a short song
    const folder = measureFolder(context);
    const checkout = join(folder.root, 'checkout');
    mkdirSync(join(checkout, 'test/data'), {'recursive': true});
    symlinkSync(join(projectRoot, 'lib'), join(checkout, 'lib'));
    symlinkSync(join(projectRoot, 'test/audioMock.js'), join(checkout, 'test/audioMock.js'));
    writeFileSync(join(checkout, 'test/data/jukebox-originals.md'), originalsText);
    await partTimesMain([checkout], folder);
    const {songs} = parseSongMarkdown(originalsText).album;
    assert.deepEqual(folder.lines.slice(0, -1).map((line) => line.slice(0, 28).trim()), songs.map(({title}) => title));
    const times = folder.lines.slice(0, -1).map((line) => (
        line.match(/ first +(\d+) worst +(\d+) total +(\d+) ms {2}\w/).slice(1).map(Number)
    ));
    times.forEach(([first, worst, total]) => assert.ok(first <= worst && worst <= total));
    const [, worst, total] = folder.lines.at(-1).match(/^ALL worst (\d+) total (\d+) ms$/).map(Number);
    assert.equal(worst, Math.max(...times.map(([, songWorst]) => songWorst)));
    assertNear(total, times.reduce((sum, [, , songTotal]) => sum + songTotal, 0), songs.length);
});
