// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The voicing page's host (see voicing.html) - what the page used of the Plunk application: the window, the fetching and the
// downloading of a file, the audio output (its context is created at the first sound - a click), the songs to choose from
// (the tests' album, "Jukebox Originals"), and the rendering of the page
import {Voicing} from './voicing.js';
import {parseSongMarkdown} from '../../../lib/songMarkdownParser.js';
import {renderElements} from './elements.js';

const SONGS = new URL('../../../test/data/jukebox-originals.md', import.meta.url).href;


// The page's audio output - its context plays while anything holds it
function pageOutput(window) {
    const holds = new Set();
    const output = {
        'context': null, 'main': null, 'music': null,
        hold(name) {
            if (output.context === null) {
                // At the audio's sample rate, so that a song's blocks join exactly
                output.context = new window.AudioContext({'sampleRate': 44100});
                output.main = output.context.destination;
                output.music = output.context.destination;
            }
            holds.add(name);
            output.context.resume();
        },
        release(name) {
            holds.delete(name);
            if (!holds.size && output.context !== null) { output.context.suspend(); }
        }
    };
    return output;
}


// The page's host, but for its rendering
export function hostApp(window, songs) {
    return {
        window, songs, 'output': pageOutput(window),
        async fetchJSON(url) {
            try {
                const response = await window.fetch(url);
                return response.ok ? await response.json() : null;
            } catch {
                return null;
            }
        },
        download(name, blob) {
            const url = window.URL.createObjectURL(blob);
            const link = window.document.createElement('a');
            link.href = url;
            link.download = name;
            link.click();
            window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
        }
    };
}


// Open the voicing page in a window
export async function voicingHost(window) {
    const songs = await (await window.fetch(SONGS)).text();
    const app = hostApp(window, parseSongMarkdown(songs, {'validate': false}).album.songs);
    const voicing = new Voicing(app);
    app.render = () => renderElements(window.document.getElementById('page'), voicing.elements());
    await voicing.open(voicing.instrument.name);
    app.render();
}
