// Download, convert, find, and survey the notes of the bowed strings, the winds, and the brass, whose recordings are runs of notes ->
// <folder>/notes.json (then cello/cdata.js, viola/cdata.js, violin/cdata.js, sax/sdata.js, and winds/wdata.js write their data). The
// folders are downloaded in turn, and then they're converted and measured together.
//
// usage: node heldRuns.js [<folder - cello, or winds/tuba> ...]
import {IOWA_FOLDERS, main as fetchMain} from './fetch.js';
import {runMeasure, runScript, scriptContext} from './script.js';
import {main as convertMain} from './afconvert.js';
import {readdirSync} from 'node:fs';


export async function main(folders, context) {
    const {root, log, ...rest} = scriptContext(context);
    const measured = folders.length ? folders : IOWA_FOLDERS;
    for (const folder of measured) { await fetchMain([folder], context); }
    await Promise.all(measured.map(async (folder) => {
        await convertMain([folder], context);
        const paths = readdirSync(`${root}/${folder}/ref`).sort().map((name) => `${root}/${folder}/ref/${name}`);
        const printed = await Promise.all([['runs.js', folder, 'pitches'], ['heldSurvey.js', folder]].map(
            ([script, ...args]) => runMeasure({root, ...rest}, script, ...args, ...paths)
        ));
        printed.forEach(({stdout}) => log(stdout.trimEnd()));
    }));
}
await runScript(import.meta, main);
