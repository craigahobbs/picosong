// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/prompt */

import {albumSkill, artworkLines, songSkill} from './skill.js';
import {docsFormat, docsReference} from './docs.js';
import {instrumentsSingle} from '../plunk/lib/music.js';
import {siteURL} from './site.js';


/** The name of the song-writing skill's file - it's published with the application */
export const skillFile = 'SKILL.md';


// The most styles of a request whose guides its prompt has
const stylesMax = 8;


/** The artwork that's the skill's example - a sun over the sea */
export const artworkExample = '{"background": {"red": 250, "green": 190, "blue": 110}, "shapes": [' +
    '{"circle": {"color": {"red": 255, "green": 240, "blue": 200}, "x": 50, "y": 46, "radius": 20}}, ' +
    '{"rect": {"color": {"red": 30, "green": 70, "blue": 120}, "x": 0, "y": 58, "width": 100, "height": 42}}, ' +
    '{"line": {"color": {"red": 255, "green": 240, "blue": 200}, "x1": 38, "y1": 68, "x2": 62, "y2": 68, "width": 2}}, ' +
    '{"polygon": {"color": {"red": 20, "green": 30, "blue": 60}, "points": [{"x": 0, "y": 100}, {"x": 22, "y": 74}, ' +
    '{"x": 44, "y": 100}]}}]}';


/**
 * Unwrap Markdown text - each paragraph, and each list item, is one line. A copied prompt is unwrapped: it's wrapped
 * where it's pasted, and lines that were wrapped before look ragged there. Code blocks, headings, and tables are as
 * they are.
 *
 * @param {string} text - The Markdown text
 * @returns {string}
 */
export function unwrapMarkdown(text) {
    const lines = [];
    let isCode = false;
    let isJoinable = false;
    for (const line of text.split('\n')) {
        const isFence = /^\s*(```|~~~)/.test(line);
        isCode = isCode !== isFence;
        if (isJoinable && !isCode && !isFence && line.trim() !== '' && !/^\s*([-*+] |\d+\. |#|\||>)/.test(line)) {
            // A wrapped line - it's joined to its paragraph's line, or its list item's
            lines[lines.length - 1] += ` ${line.trim()}`;
        } else {
            // A paragraph or a list item starts a line that the lines after it join - other lines are as they are
            lines.push(line);
            isJoinable = !isCode && !isFence && line.trim() !== '' && !/^\s*(#|\|)/.test(line);
        }
    }
    return lines.join('\n');
}


// Normalize text for matching - its lower-case words
function words(text) {
    return ` ${text.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
}


/**
 * Get the styles that a request names - the styles whose title (or ID) is in its description, the longest title first
 *
 * @param {module:app/genres.Genres} genres - The genres
 * @param {string} description - The request's description (e.g. "A mid-60's surf-rock album")
 * @returns {Object[]} The styles - 8 at most
 */
export function promptStyles(genres, description) {
    const text = words(description);
    return genres.styles.filter((style) => text.includes(words(style.title)) || text.includes(words(style.id))).
        toSorted((style1, style2) => style2.title.length - style1.title.length).slice(0, stylesMax);
}


// Get the models' reference - the song model's documentation, and the album model's (unless only a song is written) -
// with the pitches said, not listed
function referenceLines(isAlbum) {
    const reference = [];
    let heading = '';
    for (const line of docsReference(isAlbum)) {
        const isRow = line.startsWith('|');
        if (line.startsWith('#')) {
            heading = line.replace(/^#+ /, '');
        }

        // A pitch is said, not listed - there are 189 of them
        if (heading === 'enum Pitch' && isRow) {
            if (line.startsWith('| Value')) {
                reference.push('Every pitch class (see "PitchClass") in every octave from 0 to 8 - "C0", "C#0", "Db0" ... "B8".');
            }
        } else if (heading !== 'enum Note' || !isRow || !(/^\| \S+ +\| +\|$/).test(line)) {
            // A table's cells aren't padded
            reference.push(isRow ? line.replace(/ {2,}/g, ' ').replace(/-{4,}/g, '---') : line);
        }
    }
    return reference;
}


// Get the lines of a skill's step - its title, and its instructions
function stepLines(step, number) {
    return [`### ${number}. ${step.title}`, '', ...step.instructions, ''];
}


/**
 * Get the song-writing skill's Markdown text lines - all that a model needs to know to write a song or an album for
 * Plunk in one reply: what to reply, how to write a song (the song-writing skill's steps), the styles, how to write an
 * album and to draw artwork, and the song file. It's the published skill ("SKILL.md"), and most of a request's prompt.
 *
 * @param {module:app/genres.Genres} genres - The genres
 * @param {?string} [kind = null] - What's written - "song" or "album". The skill of a song leaves out how an album
 *     is written and the album's reference - the skill of neither has all.
 * @returns {string[]}
 */
export function skillMarkdown(genres, kind = null) {
    const isAlbum = kind !== 'song';
    const single = [...instrumentsSingle].map((group) => group.toLowerCase()).join(', ');
    return [
        '# Writing songs and albums for Plunk',
        '',
        `Plunk (${siteURL}) is a jukebox that plays instrumental songs that are written as JSON - a song is its chords, the`,
        'parts that its instruments and its drums play, and its arrangement, and Plunk plays it with its own synthesizer.',
        'You are the composer. You write a song as one JSON object - a song file - or an album as one JSON object that has',
        "its songs - an album file. Plunk's library loads the file.",
        '',
        '## Your reply',
        '',
        '- What you write is one JSON object - a "Song" model, or an "Album" model, as they are described below. If you can',
        '  create a file or an artifact that can be downloaded or copied, write the JSON object to one - a ".json" file,',
        '  named for the title (e.g. "sea-songs.json") - and say nothing else but that it is done. If you cannot create a',
        '  file, reply with only the JSON object, in one code block, with nothing before it and nothing after it.',
        '- If you can run code, check that the file parses as JSON before you say that it is done. Write the notes',
        '  yourself, as a composer does - never with a program that generates them.',
        '- The JSON is complete and valid - every bracket is closed. Write it compactly, as the example song is written: a',
        '  bar on one line.',
        '- A song has its "description" - its concept, in a few sentences - and its "artwork". An album has its "notes" and',
        '  its "artwork", and its songs have their descriptions, and no artwork of their own.',
        '- A song (or an album) has its "prompt" - the request that it is written from, word for word - and its "model" -',
        '  your name, as a model (e.g. "claude-opus"). The songs of an album have neither.',
        '- The file has the members of its model, and no others - what a step decides that the model has no member for',
        '  ("seconds", "style", "key", "use", "purpose") is not in the file',
        '- Plunk checks a file as it loads it. If you are told its errors, correct them, and write the complete, corrected',
        '  JSON object again - to a file, or as your reply, as before.',
        '',
        '## How to write a song',
        '',
        'Work as a songwriter does - chords, parts that repeat, a melody, and an arrangement - in these steps, in order.',
        'Decide each step before you go on to the next, and write the song file last. The steps name what they decide',
        '("seconds", "purpose" ...) - what the song file has no member for, you keep in mind: the song\'s style and key,',
        "its length, each voice's use, and each section's purpose. Where a step is stricter than the song file's guide (a",
        'step gives every bar a chord - a song file may have a bar of none), follow the step.',
        '',
        ...songSkill.flatMap((step, ixStep) => stepLines(step, ixStep + 1)),
        `### ${songSkill.length + 1}. Review, and revise`,
        '',
        'Review the song as a listener and as an arranger would, against its concept and its style - and write again',
        'what the review finds, before you reply:',
        '',
        '- Does it sound like its style - the groove, the bass line, the chords, and the instruments\' parts?',
        '- Does each section do its job, and do the sections contrast?',
        '- Does every verse and chorus have a melody that a listener could hum? Does it have a motif, and does it rest?',
        "- Does the melody agree with the sections' chords - and does each bass note, and each chord that is written in",
        '  pitches?',
        '- Is any part too busy, too empty, or too repetitive? Does every voice play in some section?',
        '- Does the ending resolve?',
        '',
        '### Check the song file',
        '',
        '- A section has a bar of chords for each of its bars, and a bar\'s chords split it evenly - 1 chord, 2 chords, or a',
        '  chord for each beat',
        '- A bar of a part is "beatsPerBar" beats, a beat is "stepsPerBeat" steps, and a step is an array - count them. A',
        '  step never has notes that sound one after the other. A bar of 4 beats of 2 steps is',
        '  `[[["C4"], ["-"]], [["E4"], []], [["G4"], ["-"]], [[], []]]`, a bar of 3 beats of 2 steps is',
        '  `[[["C4"], ["-"]], [["E4"], []], [["G4"], ["-"]]]`, and a bar of 4 beats of 3 steps is',
        '  `[[["C4"], ["-"], ["E4"]], [["G4"], ["-"], []], [["E4"], ["-"], ["-"]], [[], [], []]]`.',
        '- A part has no more bars than its section. A melody has a bar for each of its section\'s bars, and a part that',
        '  accompanies has 1, 2, or 4 bars that repeat.',
        '- A part of pitches repeats only where the section\'s chords repeat with it - pitches that repeat while the chords',
        '  change are out of harmony. Notes of the chord ("root", "chord" ...) follow the chords by themselves.',
        '- A part that has notes of the chord has its "low"',
        "- A voice's notes are within its instrument's range (see the instruments), and a voice whose instrument plays one",
        `  note at a time (the ${single}) has one note at a step`,
        '- A section\'s "parts" are instrument voices of the song\'s "voices", and its "drums" are drum voices of the song\'s',
        '  "drums". The form names sections of "sections", and its entries\' "rest" names voices.',
        '- The song is as long as its concept says ("seconds"): 60 * beatsPerBar * (the bars of the form) / bpm seconds',
        '',
        '## The styles',
        '',
        'The styles, by family - each with its tempos, in beats per minute, its bar ("4x2" is a bar of 4 beats of 2 steps),',
        'and its typical lengths, in minutes and seconds:',
        '',
        ...genres.index(),
        '',
        "A style has a guide - its harmony, its form, its instruments' parts, its groove (with a bar of its drums), and its",
        `ways to stand out. The guides are published at ${siteURL}data/styles.json - its "styles", by "id" - so read the`,
        "song's style's guide there, if you can. Otherwise, write from its family's guide, and from what you know of the",
        'style:',
        '',
        ...genres.families.flatMap((family) => [`### ${family.title}`, '', family.guide, '']),
        ...(isAlbum ? [
            '## How to write an album',
            '',
            "An album is written as its songs are, one at a time, from a plan. The album file's songs are in the order that",
            'flows best, and its notes are its final notes.',
            '',
            ...albumSkill.flatMap((step, ixStep) => stepLines(step, ixStep + 1)),
            `### ${albumSkill.length + 1}. The songs`,
            '',
            'Write each song as a song is written (see "How to write a song"), from its description in the plan.',
            ''
        ] : []),
        '## The artwork',
        '',
        'A song\'s artwork, and an album\'s, is a square picture made of a few simple, flat-colored shapes, like a classic',
        'record sleeve or a minimalist poster - an "Artwork" model:',
        '',
        ...artworkLines,
        '',
        'For example - a sun over the sea:',
        '',
        '``` json',
        artworkExample,
        '```',
        '',
        '# The song file',
        '',
        ...docsFormat().map((line) => line.replace(/^~~~/, '```')),
        '',
        '## Reference',
        '',
        ...referenceLines(isAlbum)
    ];
}


/**
 * Get the song-writing skill's file text - the skill, with its front matter
 *
 * @param {module:app/genres.Genres} genres - The genres
 * @returns {string}
 */
export function skillText(genres) {
    return [
        '---',
        'name: plunk-songwriting',
        'description: Write an instrumental song or an album for Plunk, the jukebox that writes its own songs, as a JSON',
        '  file that Plunk loads. Use it when asked to write, compose, arrange, or change a Plunk song or album.',
        '---',
        '',
        ...skillMarkdown(genres),
        ''
    ].join('\n');
}


// Get the lines of a request - what's to be written
function requestLines(kind, description) {
    return [
        `Write ${kind === 'album' ? 'an album' : 'a song'} for Plunk, from this request:`,
        '',
        description.trim(),
        ''
    ];
}


// Get the line of how a request is replied to - with a file, if the model can create one. It's a request's last word,
// so it says what the skill says - a model does what it's told last.
function replyLine(kind) {
    return `Write the ${kind} file as a file or an artifact that I can download or copy, if you can create one. ` +
        'Otherwise, reply with only its JSON object, in one code block.';
}


/**
 * Get a request's prompt - all that a model needs to write the song or the album: the request, the guides of the
 * styles that it names, and the song-writing skill. It's to be pasted into a chat with a model, so it's unwrapped
 * (the request's description is as it was typed).
 *
 * @param {module:app/genres.Genres} genres - The genres
 * @param {string} kind - "song" or "album"
 * @param {string} description - The request's description
 * @returns {string}
 */
export function promptText(genres, kind, description) {
    const styles = promptStyles(genres, description);
    return [
        ...requestLines(kind, description),
        unwrapMarkdown([
            replyLine(kind),
            'Everything that you need to know follows.',
            '',
            ...(styles.length ? [
                "# The guides of the request's styles",
                '',
                'The guides of the styles that the request names - you need not read them from where they are published:',
                ''
            ] : []),
            ...styles.flatMap((style) => [...genres.guide(style.id).map((line) => line.replace(/^# The style: /, '## ')), '']),
            ...skillMarkdown(genres, kind),
            ''
        ].join('\n'))
    ].join('\n');
}


/**
 * Get a request's short prompt - the request, and where the song-writing skill is published. It's for a model that can
 * read a web page.
 *
 * @param {string} kind - "song" or "album"
 * @param {string} description - The request's description
 * @returns {string}
 */
export function promptLinkText(kind, description) {
    return [
        `Read Plunk's song-writing skill at ${siteURL}${skillFile} - all of it - and follow it.`,
        '',
        ...requestLines(kind, description),
        replyLine(kind),
        ''
    ].join('\n');
}
