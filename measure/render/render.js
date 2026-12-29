// Render page/carnation.json's songs (see calSongs.js) in headless Chrome, with a build of the library -> out/carnation-<build>-<song>-
// stream.wav - and print each one's times (its first block's, its stream's, and the page's long tasks'), its length, and its peak
//
// usage: node render.js <build> [<the build's checkout - this one>]
//
// The builds that aweight.js compares are "pub" (the published library - a checkout of its release) and "new".
import {mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {runScript, scriptContext} from '../script.js';
import {join} from 'node:path';
import {once} from 'node:events';
import {renderServer} from './server.js';
import {tmpdir} from 'node:os';

const PROJECT = new URL('../..', import.meta.url).pathname;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TIMEOUT = 280000;


export async function main([build, checkout = PROJECT], context) {
    const {root, log, run} = scriptContext(context);
    const out = join(root, 'render/out');
    mkdirSync(out, {'recursive': true});
    const {server, finished} = renderServer({
        'page': join(root, 'render/page'), 'lib': join(checkout, 'lib'), 'node_modules': join(PROJECT, 'node_modules')
    }, out);
    await once(server, 'listening');

    const profile = mkdtempSync(join(tmpdir(), 'picosong-chrome-'));
    const url = `http://127.0.0.1:${server.address().port}/page/render.html?build=${build}`;
    const chrome = run(CHROME, ['--headless=new', `--user-data-dir=${profile}`, url], {'timeout': TIMEOUT});
    try {
        log(await Promise.race([finished, chrome.then(() => 'Chrome ended')]));
    } finally {
        chrome.child.kill();
        await chrome.catch(() => null);
        rmSync(profile, {'recursive': true, 'force': true, 'maxRetries': 5});
        server.closeAllConnections();
        server.close();
    }
}
await runScript(import.meta, main);
