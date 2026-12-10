// A static server for the render page - /new/ and /old/ are the two builds, /page/ the page; POST /save/<name> saves the
// body in out/, and POST /done exits
import {createServer} from 'node:http';
import {readFile, writeFile} from 'node:fs/promises';
import {extname, join, normalize} from 'node:path';
const dir = new URL('.', import.meta.url).pathname;
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css'};
const server = createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    if (request.method === 'POST') {
        const chunks = [];
        for await (const chunk of request) { chunks.push(chunk); }
        if (path.startsWith('/save/')) { await writeFile(join(dir, 'out', path.slice(6)), Buffer.concat(chunks)); }
        response.writeHead(200); response.end('ok');
        if (path === '/done') { console.log(Buffer.concat(chunks).toString()); server.close(); process.exit(0); }
        return;
    }
    try {
        const data = await readFile(join(dir, path));
        response.writeHead(200, {'Content-Type': types[extname(path)] ?? 'application/octet-stream'});
        response.end(data);
    } catch {
        response.writeHead(404); response.end('Not found');
    }
}).listen(8768);
setTimeout(() => { console.log('timeout'); process.exit(1); }, 280000);
