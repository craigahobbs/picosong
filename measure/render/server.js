// The render page's server (see render.js)
import {extname, join, normalize, sep} from 'node:path';
import {readFile, writeFile} from 'node:fs/promises';
import {Buffer} from 'node:buffer';
import {createServer} from 'node:http';

const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json'};


/**
 * Serve folders' files, on a port of its own - and what's posted to /save/<name> is saved
 *
 * @param {Object} folders - The folders' paths, by their names in a URL
 * @param {string} out - The folder that what's posted is saved in
 * @returns {Object} The "server", and a promise of what's posted to /done ("finished")
 */
export function renderServer(folders, out) {
    const {promise, resolve} = Promise.withResolvers();
    const server = createServer(async (request, response) => {
        const [, folder, ...names] = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname)).split(sep);
        if (request.method === 'POST') {
            const chunks = [];
            for await (const chunk of request) { chunks.push(chunk); }
            if (folder === 'save') { await writeFile(join(out, ...names), Buffer.concat(chunks)); }
            response.writeHead(200);
            response.end('ok');
            if (folder === 'done') { resolve(Buffer.concat(chunks).toString()); }
            return;
        }
        try {
            const data = await readFile(join(folders[folder], ...names));
            response.writeHead(200, {'Content-Type': TYPES[extname(names.at(-1))] ?? 'application/octet-stream'});
            response.end(data);
        } catch {
            response.writeHead(404);
            response.end('Not found');
        }
    });
    server.listen(0, '127.0.0.1');
    return {server, 'finished': promise};
}
