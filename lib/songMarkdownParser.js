// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/songMarkdownParser */

import {chordQualities, drums, instruments, levels, pitchClasses, pitchNumbers} from './music.js';
import {songTypes, validateAlbum, validateSong} from './model.js';


//
// Song Markdown - a text form of the song and album models that people and AI models can write by hand. A song's
// bars are lines of step tokens (e.g. "root - . fifth"), its chords are a chord chart (e.g. "Am | F | C G | E7"), and
// its form is a line for each section played. It converts to and from the models' JSON, exactly.
//
//     # Song: Porch Light Hum
//     genre: Alternative rock
//     bpm: 112
//     beatsPerBar: 4
//     stepsPerBeat: 2
//
//     A slow-burning opener in A minor ...
//
//     ## Voices
//     acoustic: acousticGuitar 0.6
//
//     ## Drums
//     kit: 0.9
//
//     ## verse
//     chords: Am | F | C | G
//     acoustic @C3: chord -  .  chord  .  chord  chord -
//     kit:          kick+hihat hihat  snare+hihat hihat  kick+hihat hihat  snare+hihat hihat
//
//     ## Form
//     verse soft
//     verse loud rest acoustic
//


// The subsection headings that aren't a song's sections
export const headingVoices = 'Voices';
export const headingDrums = 'Drums';
export const headingArtwork = 'Artwork';
export const headingForm = 'Form';
export const headingsReserved = new Set([headingVoices, headingDrums, headingArtwork, headingForm]);


// The instruments' names - a song's (not the experimental instruments')
const instrumentNames = instruments.map((instrument) => instrument.name);


// The metadata keys of a song and of an album, in the order they're written (its prose's key is its text, if it can be),
// the keys whose values are integers, and the keys whose values are JSON text
export const songKeys = ['genre', 'bpm', 'beatsPerBar', 'stepsPerBeat', 'description', 'prompt', 'model'];
export const albumKeys = ['notes', 'prompt', 'model', 'url', 'unwritten'];
const keysInteger = new Set(['bpm', 'beatsPerBar', 'stepsPerBeat']);
export const keysJSON = new Set(['unwritten']);


// The notes of a chord that a part can play (besides pitches and "-") - the model's
const chordNotes = songTypes.Note.enum.values.map(({name}) => name).filter((name) => name !== '-');


// The chord qualities by symbol (e.g. "m7" is "minor7")
const qualitiesBySymbol = Object.fromEntries(
    Object.entries(chordQualities).map(([quality, {symbol}]) => [symbol, quality])
);


// Regular expressions
export const rHeading = /^(#{1,6})\s+(.*?)\s*$/;
const rTopHeading = /^(Song|Album):\s*(.*)$/;
const rSongMarkdownStart = /^#\s+(?:Song|Album):/;
export const rKey = /^([A-Za-z][A-Za-z0-9]*):(?:\s+(.*?))?\s*$/;
export const rName = /^[^\s:|@.+#]+$/;
const rPart = /^([^\s:|@.+#]+)(?:\.(first|last))?\s*(?:@\s*(\S+))?\s*:(.*)$/;
const rColor = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/;
const rPoint = /^([^,]+),([^,]+)$/;
const rKeyValue = /^([A-Za-z][A-Za-z0-9]*)=(.*)$/;


// The artwork shapes' members, in the order they're written (color and opacity last)
export const shapeMembers = {
    'circle': ['x', 'y', 'radius'],
    'rect': ['x', 'y', 'width', 'height'],
    'line': ['x1', 'y1', 'x2', 'y2', 'width'],
    'polygon': []
};


/**
 * The result of parsing Song Markdown
 *
 * @typedef {Object} SongMarkdownResult
 * @property {?Object} song - The song (if the text is a song) - null if the text has errors
 * @property {?Object} album - The album (if the text is an album) - null if the text has errors
 * @property {string[]} errors - The error messages, each with its line number - empty if the text is valid
 */


/**
 * Parse Song Markdown text - a song ("# Song: ...") or an album ("# Album: ...", and then its songs). The result is
 * validated as a song model or an album model, too.
 *
 * @param {string} text - The Song Markdown text
 * @param {Object} [options = {}] - The options
 * @param {boolean} [options.validate = true] - If false, the result isn't validated as a model - for a text that's
 *     known to be valid (validating a song takes tens of milliseconds)
 * @returns {module:lib/songMarkdown~SongMarkdownResult}
 */
export function parseSongMarkdown(text, {validate = true} = {}) {
    const parser = new Parser(text);
    const result = parser.parse();
    const {errors} = parser;
    if (errors.length || !validate) {
        return errors.length ? {'song': null, 'album': null, 'errors': errors} : {...result, errors};
    }

    // Validate the model - the errors that name a section's part get the part's line
    const modelErrors = result.album !== null ? validateAlbum(result.album) : validateSong(result.song);
    if (modelErrors.length) {
        return {'song': null, 'album': null, 'errors': modelErrors.map((message) => parser.lineError(message))};
    }
    return {...result, errors};
}


/**
 * Find the Song Markdown of a text - a model's reply, or a file, may have text (or a code block's fence) around it. The
 * Song Markdown starts at its first "# Song:" or "# Album:" heading, and it ends at the end of the text, or at the end
 * of the code block that it's in. The lines before it are blank lines of the result, so that its errors' lines are the
 * text's lines.
 *
 * @param {string} text - The text
 * @returns {?string} The Song Markdown text - null if the text has none
 */
export function findSongMarkdown(text) {
    const lines = text.split(/\r?\n/);
    const ixStart = lines.findIndex((line) => rSongMarkdownStart.test(line));
    if (ixStart === -1) {
        return null;
    }
    const ixFence = lines.findIndex((line, ixLine) => ixLine > ixStart && line.trim().startsWith('```'));
    return lines.slice(0, ixFence === -1 ? lines.length : ixFence).map((line, ixLine) => (ixLine < ixStart ? '' : line)).join('\n');
}


// A line-oriented Song Markdown parser
class Parser {
    constructor(text) {
        this.lines = text.split(/\r?\n/);
        this.ixLine = 0;
        this.errors = [];
        this.songLines = [];
        this.song = null;
    }

    error(ixLine, message) {
        if (this.errors.length < 20) {
            this.errors.push(`Line ${ixLine + 1}: ${message}`);
        }
    }

    // Add a model error's line, if it names a part, a section, or a form entry (e.g. 'Section "verse" voice "bass" ...')
    lineError(message) {
        const matchSong = message.match(/^Song (\d+) /);
        const lines = this.songLines[matchSong !== null ? Number(matchSong[1]) - 1 : 0];
        let ixLine;
        if (lines !== undefined) {
            const matchPart = message.match(/Section "([^"]*)" (?:drum )?voice "([^"]*)"/);
            const matchSection = message.match(/Section "([^"]*)"/);
            const matchEntry = message.match(/The form's entry (\d+)/);
            const matchForm = message.match(/The form has the unknown section "([^"]*)"/);
            if (matchPart !== null) {
                ixLine = lines.parts.get(`${matchPart[1]}\n${matchPart[2]}`);
            } else if (matchSection !== null) {
                ixLine = lines.sections.get(matchSection[1]);
            } else if (matchEntry !== null) {
                ixLine = lines.form[Number(matchEntry[1]) - 1];
            } else if (matchForm !== null) {
                ixLine = lines.form[lines.formSections.indexOf(matchForm[1])];
            }
        }
        return ixLine !== undefined ? `Line ${ixLine + 1}: ${message}` : message;
    }

    // The next line that isn't blank - null at the end
    peek() {
        while (this.ixLine < this.lines.length && this.lines[this.ixLine].trim() === '') {
            this.ixLine++;
        }
        return this.ixLine < this.lines.length ? this.lines[this.ixLine] : null;
    }

    // The heading of a line - null if it isn't one
    static heading(line) {
        const match = line.match(rHeading);
        return match !== null ? {'level': match[1].length, 'text': match[2]} : null;
    }

    parse() {
        const line = this.peek();
        const heading = line !== null ? Parser.heading(line) : null;
        const top = heading !== null && heading.level === 1 ? heading.text.match(rTopHeading) : null;
        if (top === null) {
            const ixLine = Math.min(this.ixLine, this.lines.length - 1);
            this.error(ixLine, 'The text must start with a "# Song: <title>" or a "# Album: <title>" heading');
            return {'song': null, 'album': null};
        }
        if (top[1] === 'Album') {
            return {'song': null, 'album': this.parseAlbum()};
        }
        const song = this.parseSong();
        if (this.peek() !== null) {
            this.error(this.ixLine, 'A song has one "# Song:" heading - use an "# Album:" heading first for many songs');
        }
        return {song, 'album': null};
    }

    // Parse a top heading's title, its metadata, and its prose - the prose is the value of "proseKey"
    parseHeader(value, keys, proseKey) {
        [,, value.title] = this.lines[this.ixLine].match(rHeading)[2].match(rTopHeading);
        this.ixLine++;

        // The metadata - "key: value" lines
        for (let line = this.peek(); line !== null && Parser.heading(line) === null; line = this.peek()) {
            const match = line.match(rKey);
            if (match === null) {
                break;
            }
            const [, key, keyText = ''] = match;
            if (!keys.includes(key)) {
                this.error(this.ixLine, `Unknown key "${key}" - the keys are ${keys.map((name) => `"${name}"`).join(', ')}`);
            } else if (Object.hasOwn(value, key)) {
                this.error(this.ixLine, `The key "${key}" is repeated`);
            } else {
                value[key] = this.parseValue(key, keyText);
            }
            this.ixLine++;
        }

        // The prose - paragraphs, until the next heading
        const paragraphs = [];
        let paragraph = [];
        let ixProse = null;
        for (; this.ixLine < this.lines.length && Parser.heading(this.lines[this.ixLine]) === null; this.ixLine++) {
            const line = this.lines[this.ixLine].trim();
            if (line === '') {
                if (paragraph.length) {
                    paragraphs.push(paragraph.join(' '));
                    paragraph = [];
                }
            } else {
                ixProse ??= this.ixLine;
                paragraph.push(line);
            }
        }
        if (paragraph.length) {
            paragraphs.push(paragraph.join(' '));
        }
        if (paragraphs.length) {
            if (Object.hasOwn(value, proseKey)) {
                this.error(ixProse, `The "${proseKey}" is given twice - as a key and as text`);
            } else {
                value[proseKey] = paragraphs.join('\n\n');
            }
        }
    }

    // Parse a metadata value - a JSON string if it starts with a quote
    parseValue(key, text) {
        if (keysJSON.has(key) || text.startsWith('"')) {
            try {
                return JSON.parse(text);
            } catch {
                this.error(this.ixLine, `The value of "${key}" is not valid JSON`);
                return null;
            }
        }
        if (keysInteger.has(key)) {
            const number = Number(text);
            if (text === '' || !Number.isInteger(number)) {
                this.error(this.ixLine, `The value of "${key}" must be a whole number, not "${text}"`);
            }
            return number;
        }
        return text;
    }

    parseAlbum() {
        const album = {};
        this.parseHeader(album, albumKeys, 'notes');
        album.songs = [];
        for (let line = this.peek(); line !== null; line = this.peek()) {
            const heading = Parser.heading(line);
            if (heading.level === 2 && heading.text === headingArtwork) {
                this.ixLine++;
                if (Object.hasOwn(album, 'artwork')) {
                    this.error(this.ixLine - 1, 'The album has two "## Artwork" sections');
                }
                album.artwork = this.parseArtwork(this.ixLine - 1);
            } else if (heading.level === 1 && heading.text.startsWith('Song:')) {
                album.songs.push(this.parseSong());
            } else {
                this.error(this.ixLine, `Expected an album's "## Artwork" or a "# Song: <title>" heading, not "${line.trim()}"`);
                this.ixLine++;
                this.skipToHeading();
            }
        }
        if (!Object.hasOwn(album, 'notes')) {
            album.notes = '';
        }
        return album;
    }

    skipToHeading() {
        while (this.ixLine < this.lines.length && Parser.heading(this.lines[this.ixLine]) === null) {
            this.ixLine++;
        }
    }

    parseSong() {
        const song = {};
        const ixSong = this.ixLine;
        this.parseHeader(song, songKeys, 'description');
        for (const key of ['genre', 'bpm', 'beatsPerBar', 'stepsPerBeat']) {
            if (!Object.hasOwn(song, key)) {
                this.error(ixSong, `The song "${song.title}" has no "${key}" key`);
            }
        }
        song.voices = {};
        song.drums = {};
        song.sections = {};
        song.form = [];
        this.song = song;
        this.songLine = {'parts': new Map(), 'sections': new Map(), 'form': [], 'formSections': []};
        this.songLines.push(this.songLine);

        // The song's subsections, until the next song
        let hasForm = false;
        for (let line = this.peek(); line !== null; line = this.peek()) {
            const heading = Parser.heading(line);
            if (heading.level === 1) {
                break;
            }
            const ixHeading = this.ixLine;
            this.ixLine++;
            if (heading.level !== 2) {
                this.error(ixHeading, `A song's subsections are "##" headings - not "${line.trim()}"`);
                this.skipToHeading();
            } else if (heading.text === headingVoices) {
                this.parseVoices(song.voices, false);
            } else if (heading.text === headingDrums) {
                this.parseVoices(song.drums, true);
            } else if (heading.text === headingArtwork) {
                song.artwork = this.parseArtwork(ixHeading);
            } else if (heading.text === headingForm) {
                hasForm = true;
                this.parseForm(song);
            } else if (!rName.test(heading.text)) {
                this.error(ixHeading, `The section name "${heading.text}" can't have spaces or any of : | @ . + #`);
                this.skipToHeading();
            } else if (Object.hasOwn(song.sections, heading.text)) {
                this.error(ixHeading, `The section "${heading.text}" is written twice`);
                this.skipToHeading();
            } else {
                song.sections[heading.text] = this.parseSection(heading.text, ixHeading);
            }
        }
        if (!hasForm) {
            this.error(ixSong, `The song "${song.title}" has no "## ${headingForm}" - the sections to play, in order`);
        }
        return song;
    }

    // Parse the "## Voices" (name: instrument volume) or the "## Drums" (name: volume)
    parseVoices(voices, isDrums) {
        for (; this.ixLine < this.lines.length && Parser.heading(this.lines[this.ixLine]) === null; this.ixLine++) {
            const line = this.lines[this.ixLine].trim();
            if (line === '') {
                continue;
            }
            const match = line.match(/^(\S+?)\s*:\s*(.*)$/);
            const tokens = match !== null ? match[2].split(/\s+/).filter((token) => token !== '') : [];
            const usage = isDrums ? '"<name>: <volume>" (e.g. "kit: 0.9")' : '"<name>: <instrument> <volume>" (e.g. "bass: bass 0.8")';
            if (match === null || tokens.length !== (isDrums ? 1 : 2)) {
                this.error(this.ixLine, `A ${isDrums ? 'drum voice' : 'voice'} is ${usage}`);
                continue;
            }
            const [, name] = match;
            if (!rName.test(name)) {
                this.error(this.ixLine, `The voice name "${name}" can't have spaces or any of : | @ . + #`);
                continue;
            }
            if (name === 'chords') {
                this.error(this.ixLine, 'A voice can\'t be named "chords" - a section\'s "chords:" line is its chords');
                continue;
            }
            if (Object.hasOwn(this.song.voices, name) || Object.hasOwn(this.song.drums, name)) {
                this.error(this.ixLine, `The voice "${name}" is named twice`);
                continue;
            }
            const volume = Number(tokens[tokens.length - 1]);
            if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
                this.error(this.ixLine, `The volume of "${name}" must be a number from 0 to 1, not "${tokens[tokens.length - 1]}"`);
            }
            if (isDrums) {
                voices[name] = {volume};
            } else {
                const [instrument] = tokens;
                if (!instrumentNames.includes(instrument)) {
                    this.error(this.ixLine, `"${instrument}" is not an instrument${nearest(instrument, instrumentNames)}`);
                }
                voices[name] = {instrument, volume};
            }
        }
    }

    // Parse a section - its chords, and its parts
    parseSection(sectionName, ixHeading) {
        const section = {'chords': null, 'parts': {}, 'drums': {}};
        this.songLine.sections.set(sectionName, ixHeading);
        for (; this.ixLine < this.lines.length && Parser.heading(this.lines[this.ixLine]) === null; this.ixLine++) {
            const line = this.lines[this.ixLine].trim();
            if (line === '') {
                continue;
            }
            const ixPart = this.ixLine;
            const match = line.match(rPart);
            if (match === null) {
                this.error(ixPart, 'A section\'s lines are "chords: ..." and "<voice>: ..." (or "<voice> @<low>: ...", ' +
                    '"<voice>.first: ...", "<voice>.last: ...") - and lines that start with "|" to continue them');
                continue;
            }
            const [, name, barName = null, low = null] = match;
            const barsText = [match[4], ...this.continuation()].join(' | ');

            // The chords
            if (name === 'chords') {
                if (barName !== null || low !== null) {
                    this.error(ixPart, 'The chords line is just "chords: ..."');
                } else if (section.chords !== null) {
                    this.error(ixPart, `The section "${sectionName}" has two chords lines`);
                } else {
                    section.chords = this.parseChords(ixPart, barsText);
                }
                continue;
            }

            // The part's voice
            const isDrums = Object.hasOwn(this.song.drums, name);
            if (!isDrums && !Object.hasOwn(this.song.voices, name)) {
                const names = [...Object.keys(this.song.voices), ...Object.keys(this.song.drums)];
                this.error(ixPart, `"${name}" is not one of the song's voices (${names.join(', ') || 'it has none'}) - ` +
                    `the "## ${headingVoices}" and "## ${headingDrums}" come before the sections`);
                continue;
            }
            const parts = section[isDrums ? 'drums' : 'parts'];
            const partKey = `${sectionName}\n${name}`;
            if (!this.songLine.parts.has(partKey)) {
                this.songLine.parts.set(partKey, ixPart);
            }
            if (low !== null && (isDrums || barName !== null)) {
                this.error(ixPart, `Only a voice's main line has its low note ("${name} @${low}:")`);
            } else if (low !== null && !Object.hasOwn(pitchNumbers, low)) {
                this.error(ixPart, `"@${low}" is not a pitch (e.g. "@E1", "@C3")`);
            }
            const bars = this.parseBars(ixPart, `"${name}"${barName !== null ? `.${barName}` : ''}`, barsText, isDrums);
            if (barName === null) {
                if (Object.hasOwn(parts, name) && Object.hasOwn(parts[name], 'bars')) {
                    this.error(ixPart, `The section "${sectionName}" has two lines for "${name}" - put more bars on its line, ` +
                        'or on lines that start with "|"');
                    continue;
                }
                const part = parts[name] ?? {};
                parts[name] = {...(low !== null ? {low} : {}), bars, ...part};
            } else {
                if (bars.length !== 1) {
                    this.error(ixPart, `"${name}.${barName}" is one bar - it has ${bars.length}`);
                }
                parts[name] ??= {};
                if (Object.hasOwn(parts[name], barName)) {
                    this.error(ixPart, `The section "${sectionName}" has two lines for "${name}.${barName}"`);
                }
                [parts[name][barName]] = bars;
            }
        }
        if (section.chords === null) {
            this.error(ixHeading, `The section "${sectionName}" has no "chords:" line - its chords set how many bars it is`);
        }

        // Every part has bars
        for (const partKind of ['parts', 'drums']) {
            for (const [name, part] of Object.entries(section[partKind])) {
                if (!Object.hasOwn(part, 'bars')) {
                    this.error(ixHeading, `The section "${sectionName}" has "${name}.first" or "${name}.last" but no "${name}:" line`);
                }
            }
        }
        return section;
    }

    // The continuation lines of a part or of the chords - lines that start with "|"
    continuation() {
        const texts = [];
        while (this.ixLine + 1 < this.lines.length && this.lines[this.ixLine + 1].trim().startsWith('|')) {
            this.ixLine++;
            texts.push(this.lines[this.ixLine].trim().slice(1));
        }
        return texts;
    }

    // Split bars text by "|" - a "|" at the start or the end is ignored
    static splitBars(text) {
        const bars = text.split('|').map((barText) => barText.trim());
        if (bars.length > 1 && bars[0] === '') {
            bars.shift();
        }
        if (bars.length > 1 && bars[bars.length - 1] === '') {
            bars.pop();
        }
        return bars;
    }

    // Parse a chord chart (e.g. "Am | F | C G | .")
    parseChords(ixLine, text) {
        const chords = [];
        for (const [ixBar, barText] of Parser.splitBars(text).entries()) {
            const symbols = barText.split(/\s+/).filter((symbol) => symbol !== '');
            if (!symbols.length) {
                this.error(ixLine, `Chords bar ${ixBar + 1} is empty - a bar with no chords is "."`);
                continue;
            }
            if (symbols.length === 1 && symbols[0] === '.') {
                chords.push([]);
                continue;
            }
            const barChords = [];
            for (const symbol of symbols) {
                const chord = parseChord(symbol);
                if (chord === null) {
                    this.error(ixLine, `Chords bar ${ixBar + 1}: "${symbol}" is not a chord - a root, a quality ` +
                        `(${Object.values(chordQualities).map(({symbol: qualitySymbol}) => `"${qualitySymbol}"`).join(', ')}), ` +
                        'and maybe a bass note (e.g. "C", "Am7", "D/F#", "Bbmaj7")');
                } else {
                    barChords.push(chord);
                }
            }
            chords.push(barChords);
        }
        return chords;
    }

    // Parse a part's bars - each bar's steps are tokens: "." (a rest), or notes joined with "+" (e.g. "root+fifth")
    parseBars(ixLine, partTitle, text, isDrums) {
        const {beatsPerBar, stepsPerBeat} = this.song;
        const barSteps = beatsPerBar * stepsPerBeat;

        // A bar's steps are its beats' only if a beat is some steps, and a bar some beats - if not, the song's model
        // says what's wrong
        const isBeats = Number.isInteger(beatsPerBar) && beatsPerBar >= 1 && Number.isInteger(stepsPerBeat) && stepsPerBeat >= 1;
        const bars = [];
        for (const [ixBar, barText] of Parser.splitBars(text).entries()) {
            const tokens = barText.split(/\s+/).filter((token) => token !== '');
            if (isBeats && tokens.length !== barSteps) {
                this.error(ixLine, `${partTitle} bar ${ixBar + 1} has ${tokens.length} steps - a bar is ${barSteps} ` +
                    `(${beatsPerBar} beats of ${stepsPerBeat} steps)`);
                continue;
            }
            const steps = [];
            for (const [ixToken, token] of tokens.entries()) {
                const step = token === '.' ? [] : token.split('+');
                for (const note of step) {
                    const isNote = isDrums
                        ? Object.hasOwn(drums, note)
                        : (note === '-' || chordNotes.includes(note) || Object.hasOwn(pitchNumbers, note));
                    if (!isNote) {
                        const where = `${partTitle} bar ${ixBar + 1} beat ${Math.floor(ixToken / stepsPerBeat) + 1}`;
                        const what = isDrums
                            ? `a drum sound${nearest(note, Object.keys(drums))}`
                            : `a note - a pitch (e.g. "C4", "F#3"), a chord note (${chordNotes.join(', ')}), or "-" (hold)`;
                        this.error(ixLine, `${where}: "${note}" is not ${what}`);
                    }
                }
                steps.push(step);
            }
            const beats = [];
            if (isBeats) {
                for (let ixStep = 0; ixStep < steps.length; ixStep += stepsPerBeat) {
                    beats.push(steps.slice(ixStep, ixStep + stepsPerBeat));
                }
            }
            bars.push(beats);
        }
        return bars;
    }

    // Parse the form - a line for each section played: "<section> [soft|medium|loud] [rest <voice> ...]"
    parseForm(song) {
        for (; this.ixLine < this.lines.length && Parser.heading(this.lines[this.ixLine]) === null; this.ixLine++) {
            const tokens = this.lines[this.ixLine].trim().split(/\s+/).filter((token) => token !== '');
            if (!tokens.length) {
                continue;
            }
            const entry = {'section': tokens[0]};
            let ixToken = 1;
            if (ixToken < tokens.length && Object.hasOwn(levels, tokens[ixToken])) {
                entry.level = tokens[ixToken++];
            }
            if (ixToken < tokens.length && tokens[ixToken] === 'rest') {
                entry.rest = tokens.slice(ixToken + 1);
                ixToken = tokens.length;
            }
            if (ixToken < tokens.length) {
                this.error(this.ixLine, `A form line is "<section> [soft|medium|loud] [rest <voice> ...]" - ` +
                    `"${tokens[ixToken]}" is unexpected`);
                continue;
            }
            song.form.push(entry);
            this.songLine.form.push(this.ixLine);
            this.songLine.formSections.push(entry.section);
        }
    }

    // Parse artwork - a "background" line, and a line for each shape
    parseArtwork(ixHeading) {
        const artwork = {'background': null, 'shapes': []};
        let hasBackground = false;
        for (; this.ixLine < this.lines.length && Parser.heading(this.lines[this.ixLine]) === null; this.ixLine++) {
            const tokens = this.lines[this.ixLine].trim().split(/\s+/).filter((token) => token !== '');
            if (!tokens.length) {
                continue;
            }
            const [kind, ...args] = tokens;
            if (kind === 'background') {
                hasBackground = true;
                artwork.background = args.length === 1 ? this.parseColor(args[0]) : null;
                if (args.length !== 1) {
                    this.error(this.ixLine, 'The background is "background #rrggbb"');
                }
                continue;
            }
            if (!Object.hasOwn(shapeMembers, kind)) {
                this.error(this.ixLine, `An artwork line is "background", "circle", "rect", "line", or "polygon" - not "${kind}"`);
                continue;
            }
            const shape = {};
            const points = [];
            for (const arg of args) {
                const matchPoint = kind === 'polygon' ? arg.match(rPoint) : null;
                const point = matchPoint !== null ? {'x': Number(matchPoint[1]), 'y': Number(matchPoint[2])} : null;
                const matchValue = arg.match(rKeyValue);
                if (point !== null && Number.isFinite(point.x) && Number.isFinite(point.y)) {
                    points.push(point);
                } else if (matchValue !== null && matchValue[1] === 'color') {
                    shape.color = this.parseColor(matchValue[2]);
                } else if (matchValue !== null && (matchValue[1] === 'opacity' || shapeMembers[kind].includes(matchValue[1]))) {
                    shape[matchValue[1]] = Number(matchValue[2]);
                } else {
                    const members = [...shapeMembers[kind], 'color', 'opacity'].map((member) => `${member}=`).join(', ');
                    this.error(this.ixLine, `"${arg}" is not one of the ${kind}'s values (${members}` +
                        `${kind === 'polygon' ? ', and its points "x,y"' : ''})`);
                }
            }
            if (kind === 'polygon') {
                shape.points = points;
            }
            for (const member of ['color', ...shapeMembers[kind]]) {
                if (!Object.hasOwn(shape, member)) {
                    this.error(this.ixLine, `The ${kind} has no "${member}="`);
                }
            }
            artwork.shapes.push({[kind]: shape});
        }
        if (!hasBackground) {
            this.error(ixHeading, 'The artwork has no "background #rrggbb" line');
        }
        return artwork;
    }

    parseColor(text) {
        const match = text.match(rColor);
        if (match === null) {
            this.error(this.ixLine, `"${text}" is not a color - a color is "#rrggbb" (e.g. "#f5c45a")`);
            return null;
        }
        return {'red': parseInt(match[1], 16), 'green': parseInt(match[2], 16), 'blue': parseInt(match[3], 16)};
    }
}


/**
 * Parse a chord symbol (e.g. "Am7", "D/F#", "Bbmaj7") - null if it isn't one
 *
 * @param {string} symbol - The chord symbol
 * @returns {?Object}
 */
export function parseChord(symbol) {
    // Try the root with its accidental, then without it (e.g. "Bb" is a root, but "b" isn't a quality)
    for (const rootLength of [2, 1]) {
        const root = symbol.slice(0, rootLength);
        if (!pitchClasses.includes(root)) {
            continue;
        }
        const match = symbol.slice(rootLength).match(/^(.*?)(?:\/([A-G][#b]?))?$/);
        if (match !== null && Object.hasOwn(qualitiesBySymbol, match[1]) && (match[2] === undefined || pitchClasses.includes(match[2]))) {
            return {root, 'quality': qualitiesBySymbol[match[1]], ...(match[2] !== undefined ? {'bass': match[2]} : {})};
        }
    }
    return null;
}


// The nearest name to a misspelled one, as a suggestion (e.g. ' - did you mean "overdriveGuitar"?')
function nearest(name, names) {
    const lower = name.toLowerCase();
    let best = null;
    let bestDistance = Infinity;
    for (const candidate of names) {
        const distance = editDistance(lower, candidate.toLowerCase());
        if (distance < bestDistance) {
            best = candidate;
            bestDistance = distance;
        }
    }
    return bestDistance <= Math.max(2, Math.floor(name.length / 3)) ? ` - did you mean "${best}"?` : '';
}


function editDistance(textA, textB) {
    let row = Array.from({'length': textB.length + 1}, (unused, ix) => ix);
    for (let ixA = 1; ixA <= textA.length; ixA++) {
        const next = [ixA];
        for (let ixB = 1; ixB <= textB.length; ixB++) {
            next.push(Math.min(row[ixB] + 1, next[ixB - 1] + 1, row[ixB - 1] + (textA[ixA - 1] === textB[ixB - 1] ? 0 : 1)));
        }
        row = next;
    }
    return row[textB.length];
}
