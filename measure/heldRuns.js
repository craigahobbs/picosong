// Download, convert, find, and survey the notes of the bowed strings, the winds, and the brass, whose recordings are runs of notes ->
// <folder>/notes.json (then cello/cdata.js, viola/cdata.js, violin/cdata.js, sax/sdata.js, and winds/wdata.js write their data)
//
// usage: node heldRuns.js [<folder - cello, or winds/tuba> ...]
import {IOWA_FOLDERS, main as fetchMain} from './fetch.js';
import {runScript, scriptContext} from './script.js';
import {main as convertMain} from './afconvert.js';
import {readdirSync} from 'node:fs';
import {main as runsMain} from './runs.js';
import {main as surveyMain} from './heldSurvey.js';


export async function main(folders, context) {
    const {root} = scriptContext(context);
    for (const folder of folders.length ? folders : IOWA_FOLDERS) {
        await fetchMain([folder], context);
        await convertMain([folder], context);
        const paths = readdirSync(`${root}/${folder}/ref`).sort().map((name) => `${root}/${folder}/ref/${name}`);
        runsMain([folder, 'pitches', ...paths], context);
        surveyMain([folder, ...paths], context);
    }
}
await runScript(import.meta, main);
