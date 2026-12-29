// The plucked instruments' data, from their recordings (each folder's ref/ - see README.md) - measured, modeled, their knocks
// fitted, and written into their modules. The folders' long steps are run together.
//
// usage: node plucked.js           - every step
//        node plucked.js knocks    - from the knocks' fit (the models are kept)
//        node plucked.js write     - only the modules (no recording is read)
import {measureRoot, runScript, scriptContext} from './script.js';
import {main as banjoMain} from './banjo/blib.js';
import {main as bassMain} from './bass/glib.js';
import {main as dynamicsMain} from './dynamics.js';
import {main as electricGuitarMain} from './eguitar/glib2.js';
import {execPath} from 'node:process';
import {main as filterMain} from './pizz/filter.js';
import {main as guitarMain} from './guitar/glib.js';
import {main as modelMain} from './gmodel.js';
import {main as pianoMain} from './piano/glib.js';
import {main as pizzicatoMain} from './pizz/pdata.js';
import {main as pluckedModelMain} from './pluckedModel.js';
import {rmSync} from 'node:fs';
import {main as sitarMain} from './sitar/sdata.js';

const PIZZICATO = ['cello', 'viola', 'violin'];
export const FOLDERS = [
    'piano', 'guitar', 'bass', 'eguitar', 'ebass', 'harp', 'harpsi', 'banjo', ...PIZZICATO.map((name) => `pizz/${name}`)
];

// The steps, in order
const STEPS = {
    'measure': async ({root, quiet, script}) => {
        for (const name of PIZZICATO) { rmSync(`${root}/pizz/${name}/raw.all.json`, {'force': true}); }
        await Promise.all(FOLDERS.map((folder) => (folder === 'piano' ? script('piano/measure.js') : script('pluckedAnalyze.js', folder))));
        filterMain(PIZZICATO, quiet);
        for (const folder of ['banjo', 'harp', 'harpsi']) { dynamicsMain([folder], quiet); }
        for (const folder of FOLDERS) { modelMain([folder], quiet); }
    },
    'knocks': async ({script}) => {
        // (the other folders' knocks may be moved by the electric guitar's)
        await script('knocks.js', 'eguitar');
        await Promise.all(FOLDERS.filter((folder) => folder !== 'eguitar').map((folder) => script('knocks.js', folder)));
    },
    'write': ({quiet}) => {
        // (the sitar's knocks are the banjo's)
        for (const writer of [pianoMain, guitarMain, bassMain, electricGuitarMain, banjoMain, pizzicatoMain, sitarMain]) {
            writer([], quiet);
        }
        for (const folder of ['ebass', 'harp', 'harpsi']) { pluckedModelMain([folder], quiet); }
    }
};


export async function main([first = 'measure'], context) {
    const {root, lib, log, run} = scriptContext(context);
    const names = Object.keys(STEPS);
    for (const name of names.slice(names.indexOf(first))) {
        await STEPS[name]({
            root, 'quiet': {root, lib, 'log': () => null}, 'script': (path, ...args) => run(execPath, [`${measureRoot}/${path}`, ...args])
        });
        log(name, 'done');
    }
}
await runScript(import.meta, main);
