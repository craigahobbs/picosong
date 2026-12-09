// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/site */

import {songTypes, typeJSON} from 'picosong/lib/model.js';


/** The URL of the Plunk application - an album's website plays the album with the application's files */
export const siteURL = 'https://craigahobbs.github.io/plunk/';


// The characters of a file name that aren't letters or digits
const rFileName = /[^a-z0-9]+/g;


// A file name's most characters - so that an album website's file names fit a tar header's (a hundred bytes)
const fileNameMax = 64;


/**
 * Get the file name of a song or an album - its title's letters and digits, in lower case, without their accents (e.g.
 * "sea-songs"), and at most 64 characters
 *
 * @param {string} title - The title
 * @param {string} [fallback = 'album'] - The file name of a title that has no letters or digits
 * @returns {string}
 */
export function fileName(title, fallback = 'album') {
    const letters = title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(rFileName, '-');
    return letters.slice(0, fileNameMax).replace(/^-+|-+$/g, '') || fallback;
}


// Escape text for HTML
function escapeHTML(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}


/**
 * Get the files of an album's website - a page that plays just the album, wherever it's hosted. The page is the album
 * (a JSON file) and a small HTML file that loads the Plunk application's files from where it's published.
 *
 * @param {Object} album - The album model
 * @returns {Object[]} The files - each file's "name" and its "text"
 */
export function siteFiles(album) {
    // The website's album is the album as it is - what it has yet to have isn't the website's
    const siteAlbum = {...album};
    delete siteAlbum.unwritten;
    const directory = fileName(album.title);
    const title = escapeHTML(album.title);
    const description = escapeHTML(album.notes.split('\n')[0]);
    const indexLines = [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '    <head>',
        `        <title>${title}</title>`,
        '        <meta charset="utf-8">',
        ...(description !== '' ? [`        <meta name="description" content="${description}">`] : []),
        '        <meta name="viewport" content="width=device-width, initial-scale=1">',
        `        <link rel="stylesheet" href="${siteURL}app.css">`,
        `        <link rel="modulepreload" href="${siteURL}app/app.js">`,
        '    </head>',
        '    <body>',
        '        <script type="module">',
        // The import's quotes are double quotes - the application's build rewrites its files' package imports, which
        // have single quotes, and this isn't one
        `            import {Plunk} from "${siteURL}app/app.js";`,
        "            const app = new Plunk(window, {'albumURL': 'album.json'});",
        '            window.plunk = app;',
        '            app.run();',
        '        </script>',
        '    </body>',
        '</html>',
        ''
    ];
    const readmeLines = [
        album.title,
        '',
        `This is the website of the album "${album.title}", made with Plunk (${siteURL}).`,
        '',
        'To publish it, copy these files to any web server that serves static files - GitHub Pages, for example. The',
        'page plays the album in "album.json" with the Plunk application\'s files, which it loads from where Plunk is',
        'published. To look at it on this computer, serve this directory (e.g. "python3 -m http.server") and open',
        'the server\'s address in a browser - a browser doesn\'t load the page from a file.',
        ''
    ];
    return [
        {'name': `${directory}/README.txt`, 'text': readmeLines.join('\n')},
        {'name': `${directory}/album.json`, 'text': `${typeJSON(songTypes, 'Album', siteAlbum)}\n`},
        {'name': `${directory}/index.html`, 'text': indexLines.join('\n')}
    ];
}


// Write text to a tar header's field
function tarField(header, offset, text) {
    header.set(new TextEncoder().encode(text), offset);
}


/**
 * Create a tar archive of text files
 *
 * @param {Object[]} files - The files - each file's "name" and its "text"
 * @param {number} [mtime = 0] - The files' modification time, in seconds since 1970
 * @returns {Uint8Array} The tar archive's bytes
 */
export function tarFiles(files, mtime = 0) {
    const blocks = [];
    for (const file of files) {
        const data = new TextEncoder().encode(file.text);

        // The file's header - its name, its mode, its size, and its time, and the header's checksum
        const header = new Uint8Array(512);
        tarField(header, 0, file.name);
        tarField(header, 100, '0000644\0');
        tarField(header, 108, '0000000\0');
        tarField(header, 116, '0000000\0');
        tarField(header, 124, `${data.length.toString(8).padStart(11, '0')}\0`);
        tarField(header, 136, `${Math.floor(mtime).toString(8).padStart(11, '0')}\0`);
        tarField(header, 148, '        ');
        tarField(header, 156, '0');
        tarField(header, 257, 'ustar\x0000');
        const checksum = header.reduce((sum, byte) => sum + byte, 0);
        tarField(header, 148, `${checksum.toString(8).padStart(6, '0')}\0 `);
        blocks.push(header);

        // The file's data, in whole blocks
        const dataBlocks = new Uint8Array(Math.ceil(data.length / 512) * 512);
        dataBlocks.set(data);
        blocks.push(dataBlocks);
    }

    // The archive ends with two empty blocks
    blocks.push(new Uint8Array(1024));
    const tar = new Uint8Array(blocks.reduce((sum, block) => sum + block.length, 0));
    let offset = 0;
    for (const block of blocks) {
        tar.set(block, offset);
        offset += block.length;
    }
    return tar;
}


/**
 * Compress bytes with gzip
 *
 * @async
 * @param {Window} window - The window - its Blob, CompressionStream, and Response classes
 * @param {Uint8Array} bytes - The bytes
 * @returns {Blob} The gzip file
 */
export async function gzipBytes(window, bytes) {
    const stream = new window.Blob([bytes]).stream().pipeThrough(new window.CompressionStream('gzip'));
    const buffer = await new window.Response(stream).arrayBuffer();
    return new window.Blob([buffer], {'type': 'application/gzip'});
}


/**
 * Create the tarball of an album's website
 *
 * @param {Window} window - The window - its Blob, CompressionStream, and Response classes
 * @param {Object} album - The album model
 * @param {number} [mtime = 0] - The files' modification time, in seconds since 1970
 * @returns {Promise<Blob>} The promise of the tarball - a gzip-compressed tar archive
 */
export function siteTarball(window, album, mtime = 0) {
    return gzipBytes(window, tarFiles(siteFiles(album), mtime));
}
