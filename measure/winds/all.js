// Download, convert, find, and survey the winds' notes -> <folder>/notes.json (then wdata.js writes their data)
//
// usage: node all.js [<folder - winds/tuba> ...]
import {WINDS, main as fetchMain} from '../fetch.js';
import {runScript, scriptContext} from '../script.js';
import {main as convertMain} from '../afconvert.js';
import {readdirSync} from 'node:fs';
import {main as runsMain} from '../runs.js';
import {main as surveyMain} from '../heldSurvey.js';


export async function main(folders, context) {
    const {root} = scriptContext(context);
    for (const folder of folders.length ? folders : WINDS) {
        await fetchMain([folder], context);
        await convertMain([folder], context);
        const paths = readdirSync(`${root}/${folder}/ref`).sort().map((name) => `${root}/${folder}/ref/${name}`);
        runsMain([folder, 'pitches', ...paths], context);
        surveyMain([folder, ...paths], context);
    }
}
await runScript(import.meta, main);
