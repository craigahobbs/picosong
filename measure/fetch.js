// Download a folder's recordings into its dl/ - those that aren't there
//
// usage: node fetch.js <folder>
//
// A folder's recordings are its urls.txt's, each named as its URL is - and checked, if its URL is followed by its SHA-256. The pan
// flute's and the celesta's are Freesound's MP3 previews (the originals need a login), converted to WAVs (by afconvert.js) that are
// named for their notes - their uploads' names are wrong, or have only their letters. The bowed strings', the winds' (the
// saxophone's, too), and the brass's are those that their instrument's page, at the University of Iowa, links to.
import {basename, dirname} from 'node:path';
import {existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {runScript, scriptContext} from './script.js';
import {Buffer} from 'node:buffer';
import {convertFile} from './afconvert.js';
import {createHash} from 'node:crypto';


// The previews' notes, in their URLs' order, and their WAVs' names and format
const PREVIEWS = {
    'panFlute': {
        'notes': ['G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'],
        'nameOf': (note) => `PanPipe_${note}.wav`, 'format': 'LEF32'
    },
    'mallets/celesta': {
        'notes': ['C5', 'C#5', 'D5', 'D#5', 'E5', 'F5', 'F#5', 'G5', 'G#5', 'A4', 'A#4', 'B4'],
        'nameOf': (note) => `Celesta_${note}_.wav`, 'format': 'LEI16'
    }
};

// The University of Iowa's instruments' pages - the recordings that are used ("only" - all of them, if it isn't said), the one that
// isn't ("skip"), and those that the page's links are broken to ("unlinked")
const IOWA = 'https://theremin.music.uiowa.edu';
const PAGES = {
    'cello': {'page': 'MIScello', 'only': 'arco'}, 'viola': {'page': 'MISviola', 'only': 'arco'},
    'violin': {'page': 'MISviolin', 'only': 'arco'},
    'sax': {'page': 'MISaltosaxophone', 'only': 'NoVib'}, 'winds/flute': {'page': 'MISflute', 'only': 'nonvib'},
    'winds/trumpet': {'page': 'MISBbtrumpet', 'only': 'novib'},
    'winds/trombone': {
        'page': 'MIStenortrombone', 'unlinked': [' E2B2', 'C3B3', 'C4B4', 'C5'].map((run) => `TenorTrombone.ff.${run}.aiff`)
    },
    'winds/tuba': {'page': 'MIStuba'}, 'winds/horn': {'page': 'MISFrenchhorn'},
    'winds/clarinet': {'page': 'MISBbclarinet', 'skip': 'silence'},
    'winds/oboe': {'page': 'MISoboe'}, 'winds/bassoon': {'page': 'MISbassoon'}
};
export const IOWA_FOLDERS = Object.keys(PAGES);

// (Freesound refuses a client that has no name)
const HEADERS = {'User-Agent': 'Mozilla/5.0'};
// How many are fetched together - the Internet Archive refuses more than one
const TOGETHER = 8;
const ARCHIVE = 'https://web.archive.org/';


// The recordings that a page links to, and those that it doesn't, which are in the same folder - each URL, and its file's name,
// without its spaces
export function pageRecordings(html, {only = '', skip = null, unlinked = []}) {
    const paths = [...html.matchAll(/href="(sound files\/[^"]*\.aiff)"/g)].map(([, path]) => path);
    const linked = paths.filter((path) => path.includes(only) && (skip === null || !path.includes(skip)));
    return [...linked, ...unlinked.map((name) => `${dirname(paths[0])}/${name}`)].map((path) => (
        {'url': `${IOWA}/${encodeURI(path)}`, 'file': basename(path).replaceAll(' ', '')}
    ));
}


export async function main([folder], context) {
    const {root, log, run, fetch} = scriptContext(context);
    const get = async (url) => {
        const response = await fetch(url, {'headers': HEADERS});
        if (!response.ok) { throw new Error(`${response.status} ${url}`); }
        return Buffer.from(await response.arrayBuffer());
    };
    let recordings;
    if (folder in PAGES) {
        recordings = pageRecordings((await get(`${IOWA}/${PAGES[folder].page}.html`)).toString(), PAGES[folder]);
    } else {
        const lines = readFileSync(`${root}/${folder}/urls.txt`, 'utf-8').split('\n').filter((line) => line !== '');
        const {notes, nameOf} = PREVIEWS[folder] ?? {'notes': null};
        recordings = lines.map((line, ix) => {
            const [url, hash] = line.split(' ');
            return {url, hash, 'file': notes === null ? decodeURIComponent(basename(url)) : nameOf(notes[ix])};
        });
    }

    const together = recordings.some(({url}) => url.startsWith(ARCHIVE)) ? 1 : TOGETHER;
    const directory = `${root}/${folder}/dl`;
    mkdirSync(directory, {'recursive': true});
    const waiting = recordings.filter(({file}) => !existsSync(`${directory}/${file}`));
    await Promise.all(Array.from({'length': together}, async () => {
        while (waiting.length) {
            const {url, hash, file} = waiting.shift();
            const data = await get(url);
            if (hash && createHash('sha256').update(data).digest('hex') !== hash) { throw new Error(`${url} isn't the recording it was`); }
            if (folder in PREVIEWS) {
                const preview = `${directory}/${file}.mp3`;
                writeFileSync(preview, data);
                await convertFile(run, preview, `${directory}/${file}`, PREVIEWS[folder].format);
                rmSync(preview);
            } else {
                writeFileSync(`${directory}/${file}`, data);
            }
        }
    }));
    log(folder, readdirSync(directory).length);
}
await runScript(import.meta, main);
