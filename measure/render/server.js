// A static server for the render page - /new/ and /old/ are the two builds, /page/ the page; POST /save/<name> saves the
// body in out/, and POST /done prints it and exits
// usage: node server.js [<port - 8768>]
import {extname, join, normalize} from 'node:path';
import {readFile, writeFile} from 'node:fs/promises';
import {runScript, scriptContext} from '../script.js';
import {createServer} from 'node:http';

const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css'};
const TIMEOUT = 280000;


export function main([port = '8768'], context) {
    const {root, log, exit} = scriptContext(context);
    const folder = `${root}/render`;
    const timeout = setTimeout(() => { log('timeout'); server.close(); exit(1); }, TIMEOUT);
    const server = createServer(async (request, response) => {
        const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
        if (request.method === 'POST') {
            const chunks = [];
            for await (const chunk of request) { chunks.push(chunk); }
            if (path.startsWith('/save/')) { await writeFile(join(folder, 'out', path.slice(6)), Buffer.concat(chunks)); }
            response.writeHead(200);
            response.end('ok');
            if (path === '/done') { log(Buffer.concat(chunks).toString()); clearTimeout(timeout); server.close(); exit(0); }
            return;
        }
        try {
            const data = await readFile(join(folder, path));
            response.writeHead(200, {'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream'});
            response.end(data);
        } catch {
            response.writeHead(404);
            response.end('Not found');
        }
    });
    return server.listen(Number(port));
}
runScript(import.meta, main);
