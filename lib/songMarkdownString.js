// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/songMarkdownString */

import {
    albumKeys, headingArtwork, headingDrums, headingForm, headingVoices, headingsReserved, keysJSON, rHeading, rKey, rName, shapeMembers,
    songKeys
} from './songMarkdownParser.js';
import {chordQualities} from './music.js';


//
// Song Markdown text from a song or an album - it reads back (see lib/songMarkdownParser.js) as the same model
//


// A chord's symbol (e.g. "Am7", "D/F#")
function chordSymbol(chord) {
    return `${chord.root}${chordQualities[chord.quality].symbol}${'bass' in chord ? `/${chord.bass}` : ''}`;
}


// A step's token - "." (a rest), or its notes (or drum sounds) joined with "+"
function stepText(step) {
    return step.length ? step.join('+') : '.';
}


/**
 * Get a bar's Song Markdown text - its steps' tokens, with two spaces between its beats (e.g. "kick hihat  snare hihat")
 *
 * @param {string[][][]} bar - The bar - its beats, each its steps
 * @param {number[]} [widths = []] - The steps' column widths - a step's token is padded to its width, so that bars' steps
 *     line up
 * @returns {string}
 */
export function barMarkdownString(bar, widths = []) {
    let ixStep = 0;
    return bar.map((beat) => beat.map((step) => stepText(step).padEnd(widths[ixStep++] ?? 0)).join(' ')).join('  ').trimEnd();
}


/**
 * Get an artwork's Song Markdown text - its "background" line, and a line for each of its shapes
 *
 * @param {Object} artwork - The artwork model
 * @returns {string}
 */
export function artworkMarkdownString(artwork) {
    return artworkLines(artwork).join('\n');
}


// A metadata line - the value is JSON text if it wouldn't read back the same
function keyLine(key, value) {
    const isPlain = typeof value === 'string' && value !== '' && value === value.trim() && !value.includes('\n') && !value.startsWith('"');
    return `${key}: ${keysJSON.has(key) || (typeof value === 'string' && !isPlain) ? JSON.stringify(value) : value}`;
}


// The prose paragraphs of a text, wrapped - null if the text wouldn't read back the same as prose
function proseLines(text) {
    const paragraphs = text.split('\n\n');
    const isProse = text !== '' && paragraphs.every((paragraph) => (
        paragraph !== '' && paragraph === paragraph.trim() && !paragraph.includes('\n') &&
            !rHeading.test(paragraph) && !paragraph.startsWith('```')
    )) && !rKey.test(paragraphs[0]);
    return isProse ? paragraphs.flatMap((paragraph, ix) => (ix ? ['', ...wrapLines(paragraph)] : wrapLines(paragraph))) : null;
}


// The most characters of a wrapped line of prose
const proseWidth = 100;


// A paragraph's lines, wrapped - its lines are joined by a space when it's read, so a paragraph whose words aren't
// separated by one space, or whose wrapped line would read as something else (a heading, a code block), is one line
function wrapLines(paragraph) {
    const lines = [];
    for (const word of paragraph.split(' ')) {
        if (lines.length && lines[lines.length - 1].length + 1 + word.length <= proseWidth) {
            lines[lines.length - 1] += ` ${word}`;
        } else {
            lines.push(word);
        }
    }
    const isWrapped = lines.every((line, ix) => (
        line !== '' && line === line.trim() && (ix === 0 || (!rHeading.test(line) && !line.startsWith('```')))
    ));
    return isWrapped ? lines : [paragraph];
}


// Check that a name can be written in Song Markdown
function checkName(name, what, isName = rName.test(name)) {
    if (!isName) {
        throw new Error(`The ${what} name "${name}" can't be written in Song Markdown`);
    }
}


// Check that a title can be written in Song Markdown - it's a heading's text
function checkTitle(title) {
    if (title !== title.trim() || title.includes('\n')) {
        throw new Error(`The title ${JSON.stringify(title)} can't be written in Song Markdown`);
    }
}


/**
 * Get a song's Song Markdown text
 *
 * @param {Object} song - The song model
 * @returns {string}
 */
export function songMarkdownString(song) {
    return `${songLines(song).join('\n')}\n`;
}


/**
 * Get an album's Song Markdown text - the album, and then its songs
 *
 * @param {Object} album - The album model
 * @returns {string}
 */
export function albumMarkdownString(album) {
    checkTitle(album.title);
    const lines = [`# Album: ${album.title}`];
    const keyLines = [];
    for (const key of albumKeys.filter((albumKey) => albumKey !== 'notes')) {
        if (key in album) {
            keyLines.push(keyLine(key, album[key]));
        }
    }
    const notes = album.notes !== '' ? proseLines(album.notes) : [];
    if (notes === null) {
        keyLines.push(keyLine('notes', album.notes));
    }
    lines.push(...keyLines);
    if (notes !== null && notes.length) {
        lines.push('', ...notes);
    }
    if ('artwork' in album) {
        lines.push('', `## ${headingArtwork}`, ...artworkLines(album.artwork));
    }
    for (const song of album.songs) {
        lines.push('', '', ...songLines(song));
    }
    return `${lines.join('\n')}\n`;
}


function songLines(song) {
    checkTitle(song.title);
    const lines = [`# Song: ${song.title}`];
    for (const key of songKeys.filter((songKey) => songKey !== 'description')) {
        if (key in song) {
            lines.push(keyLine(key, song[key]));
        }
    }
    const description = 'description' in song ? proseLines(song.description) : [];
    if (description === null) {
        lines.push(keyLine('description', song.description));
    } else if (description.length) {
        lines.push('', ...description);
    }

    // The voices
    const nameWidth = Math.max(0, ...[...Object.keys(song.voices), ...Object.keys(song.drums)].map((name) => name.length));
    if (Object.keys(song.voices).length) {
        lines.push('', `## ${headingVoices}`);
        for (const [name, voice] of Object.entries(song.voices)) {
            checkName(name, 'voice', rName.test(name) && name !== 'chords');
            lines.push(`${`${name}:`.padEnd(nameWidth + 2)}${voice.instrument} ${voice.volume}`);
        }
    }
    if (Object.keys(song.drums).length) {
        lines.push('', `## ${headingDrums}`);
        for (const [name, voice] of Object.entries(song.drums)) {
            checkName(name, 'drum voice', rName.test(name) && name !== 'chords' && !Object.hasOwn(song.voices, name));
            lines.push(`${`${name}:`.padEnd(nameWidth + 2)}${voice.volume}`);
        }
    }

    // The sections
    for (const [sectionName, section] of Object.entries(song.sections)) {
        checkName(sectionName, 'section', rName.test(sectionName) && !headingsReserved.has(sectionName));
        lines.push('', `## ${sectionName}`, ...sectionLines(section));
    }

    // The form
    lines.push('', `## ${headingForm}`);
    const sectionWidth = Math.max(...song.form.map((entry) => entry.section.length));
    for (const entry of song.form) {
        let line = entry.section;
        if ('level' in entry || 'rest' in entry) {
            line = line.padEnd(sectionWidth);
        }
        if ('level' in entry) {
            line += ` ${entry.level.padEnd(6)}`;
        }
        if ('rest' in entry) {
            line += `${'level' in entry ? '' : ' '.repeat(7)} rest${entry.rest.map((name) => ` ${name}`).join('')}`;
        }
        lines.push(line.trimEnd());
    }

    // The artwork
    if ('artwork' in song) {
        lines.push('', `## ${headingArtwork}`, ...artworkLines(song.artwork));
    }
    return lines;
}


// The most bars of a section's chords that are written on one line, and the bars of each line of a longer chord chart
const chordsLineMax = 8;
const chordsLineBars = 4;


// A section's lines - its chords, and its parts' bars, as a grid: a bar on each line, its steps in aligned columns
function sectionLines(section) {
    const chordBars = section.chords.map((barChords) => (barChords.length ? barChords.map(chordSymbol).join(' ') : '.'));
    const rows = [];
    for (const partKind of ['parts', 'drums']) {
        for (const [name, part] of Object.entries(section[partKind])) {
            const group = [{'label': `${name}${'low' in part ? ` @${part.low}` : ''}:`, 'bars': part.bars}];
            for (const barName of ['first', 'last']) {
                if (barName in part) {
                    group.push({'label': `${name}.${barName}:`, 'bars': [part[barName]]});
                }
            }

            // The steps' column widths - for a part's steps to line up across its bars
            const widths = [];
            for (const row of group) {
                for (const bar of row.bars) {
                    for (const [ixStep, step] of bar.flat().entries()) {
                        widths[ixStep] = Math.max(widths[ixStep] ?? 0, stepText(step).length);
                    }
                }
            }
            for (const row of group) {
                rows.push({...row, widths});
            }
        }
    }

    // The lines - a long chord chart is a lead sheet's, four bars to a line, in columns
    const labelWidth = Math.max('chords:'.length, ...rows.map((row) => row.label.length)) + 1;
    const lines = [];
    if (chordBars.length <= chordsLineMax) {
        lines.push(`${'chords:'.padEnd(labelWidth)}${chordBars.join(' | ')}`);
    } else {
        const chordWidths = [];
        for (const [ixBar, chordBar] of chordBars.entries()) {
            chordWidths[ixBar % chordsLineBars] = Math.max(chordWidths[ixBar % chordsLineBars] ?? 0, chordBar.length);
        }
        for (let ixBar = 0; ixBar < chordBars.length; ixBar += chordsLineBars) {
            const prefix = ixBar === 0 ? 'chords:'.padEnd(labelWidth) : `${' '.repeat(labelWidth - 2)}| `;
            const barTexts = chordBars.slice(ixBar, ixBar + chordsLineBars).map((chordBar, ix) => chordBar.padEnd(chordWidths[ix]));
            lines.push(`${prefix}${barTexts.join(' | ')}`.trimEnd());
        }
    }
    for (const row of rows) {
        for (const [ixBar, bar] of row.bars.entries()) {
            const prefix = ixBar === 0 ? row.label.padEnd(labelWidth) : `${' '.repeat(labelWidth - 2)}| `;
            lines.push(`${prefix}${barMarkdownString(bar, row.widths)}`);
        }
    }
    return lines;
}


// An artwork's lines
function artworkLines(artwork) {
    const hex = (color) => `#${[color.red, color.green, color.blue].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
    const lines = [`background ${hex(artwork.background)}`];
    for (const shape of artwork.shapes) {
        const [kind] = Object.keys(shape);
        const value = shape[kind];
        const args = shapeMembers[kind].map((member) => `${member}=${value[member]}`);
        args.push(`color=${hex(value.color)}`);
        if ('opacity' in value) {
            args.push(`opacity=${value.opacity}`);
        }
        if (kind === 'polygon') {
            args.push(...value.points.map((point) => `${point.x},${point.y}`));
        }
        lines.push(`${kind} ${args.join(' ')}`);
    }
    return lines;
}
