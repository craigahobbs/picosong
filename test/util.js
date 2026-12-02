// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {promptLinkText, promptText, skillText} from '../static/app/prompt.js';
import {Genres} from '../static/app/genres.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';


/** The styles' data */
export const stylesData = JSON.parse(readFileSync(new URL('../static/data/styles.json', import.meta.url), 'utf-8'));


/**
 * Get the lengths and the hashes of the song-writing skill's texts - the published skill, and the prompts of a song's
 * and an album's request. They're recorded in "test/data/skill.json" (by "tools/skillTexts.js"), so that a text doesn't
 * change by accident.
 *
 * @returns {Object} Each text's "length" and "sha256", by the text's name
 */
export function skillTexts() {
    const genres = new Genres(stylesData);
    const texts = {
        'skill': skillText(genres),
        'prompt, a song': promptText(genres, 'song', 'A surf rock song for a summer drive'),
        'prompt, an album': promptText(genres, 'album', 'An album of sea songs - a waltz, a polka, and a slow blues'),
        'short prompt, a song': promptLinkText('song', 'A surf rock song for a summer drive'),
        'short prompt, an album': promptLinkText('album', 'An album of sea songs - a waltz, a polka, and a slow blues')
    };
    return Object.fromEntries(Object.entries(texts).map(
        ([name, text]) => [name, {'length': text.length, 'sha256': createHash('sha256').update(text).digest('hex')}]
    ));
}


/**
 * Create a valid song - a held note over a kick and a hi-hat, a bar of two one-second beats
 *
 * @param {string} title - The song's title
 * @returns {Object}
 */
export function testSong(title) {
    return {
        title,
        'genre': 'Test',
        'bpm': 60,
        'beatsPerBar': 2,
        'stepsPerBeat': 1,
        'voices': {'lead': {'instrument': 'piano', 'volume': 0.5}},
        'drums': {'drums': {'volume': 1}},
        'sections': {
            'verse': {
                'chords': [[{'root': 'C', 'quality': 'major'}]],
                'parts': {'lead': {'bars': [[[['C4']], [['-']]]]}},
                'drums': {'drums': {'bars': [[[['kick']], [['hihat']]]]}}
            }
        },
        'form': [{'section': 'verse'}, {'section': 'verse'}]
    };
}


/**
 * Create a valid album of valid songs
 *
 * @param {string} title - The album's title
 * @param {...string} songTitles - The songs' titles
 * @returns {Object}
 */
export function testAlbum(title, ...songTitles) {
    return {title, 'notes': `The notes of ${title}`, 'songs': songTitles.map((songTitle) => testSong(songTitle))};
}


/**
 * Create a valid artwork - a circle, a rect, a line, and a polygon
 *
 * @returns {Object}
 */
export function testArtwork() {
    return {
        'background': {'red': 16, 'green': 32, 'blue': 64},
        'shapes': [
            {'circle': {'color': {'red': 255, 'green': 204, 'blue': 0}, 'x': 50, 'y': 40, 'radius': 20}},
            {'rect': {'color': {'red': 32, 'green': 64, 'blue': 96}, 'opacity': 0.5, 'x': 0, 'y': 60, 'width': 100, 'height': 40}},
            {'line': {'color': {'red': 255, 'green': 255, 'blue': 255}, 'x1': 0, 'y1': 60, 'x2': 100, 'y2': 60, 'width': 2}},
            {'polygon': {
                'color': {'red': 128, 'green': 96, 'blue': 64},
                'points': [{'x': 10, 'y': 90}, {'x': 30, 'y': 50}, {'x': 50, 'y': 90}]
            }}
        ]
    };
}


/**
 * Create a storage (like the window's local storage) of items - it records the calls that set items
 *
 * @param {Object} [items = {}] - The stored items
 * @returns {Object} The storage - its "items", and its "calls"
 */
export function testStorage(items = {}) {
    const storage = {
        'items': {...items},
        'calls': [],
        'getItem': (key) => storage.items[key] ?? null,
        'setItem': (key, value) => {
            storage.items[key] = value;
            storage.calls.push(['setItem', key, value]);
        }
    };
    return storage;
}
