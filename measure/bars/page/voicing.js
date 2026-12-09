// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The voicing page - see voicing.html, its host. It was a hidden view of the Plunk application's (the application
// was this repository's): the "app" it's given is the host's, which has what the page used of the application.

import {SongPlayback, renderAudio} from '../../../lib/play.js';
import {Synth, synthLoad, synthTail} from '../../../lib/synth.js';
import {barsData, barsInstrumentControls} from '../voiced.mjs';
import {instrumentsByName, pitchNumbers} from '../../../lib/music.js';
import {buttonElements} from './elements.js';
import {instrumentSet} from '../../../lib/instruments/index.js';
import {songSteps} from '../../../lib/steps.js';
import {struckInstrument} from '../../../lib/instruments/hits.js';


/**
 * The voiced instruments - each one's name (an experimental instrument's - see lib/music.js), its structure's and its
 * voicing's files' name (measure/bars/data/), the measured instrument that it's beside, and its notes' seed
 *
 * @type {Object[]}
 */
export const voicingInstruments = [
    {'name': 'glockenspielModel', 'file': 'glockenspiel', 'measured': 'glockenspiel', 'seed': 10},
    {'name': 'celestaModel', 'file': 'celesta', 'measured': 'celesta', 'seed': 11}
];


/** The dynamics that notes are played at - each one's name, and its volume (lib/instruments/util.js's pp, mf, and ff) */
export const voicingDynamics = [['pp', 0.2], ['mf', 0.4], ['ff', 0.8]];


// The time between the notes of a scale or of a walk up the range, and how long a note is held, in seconds
const noteSeconds = 0.3;
const heldSeconds = 2;


// A slider's steps - a control's slider runs over a thousand steps (by its logarithm, for a "log" control)
const sliderSteps = 1000;


/**
 * Get a control's slider position from its value
 *
 * @param {Object} control - The control (see ../voiced.mjs's barsControls)
 * @param {number} value - The control's value
 * @returns {number}
 */
export function voicingSlider(control, value) {
    const {min, max} = control;
    const fraction = control.log ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min);
    return Math.round(Math.min(Math.max(fraction, 0), 1) * sliderSteps);
}


/**
 * Get a control's value from its slider's position - rounded to its step
 *
 * @param {Object} control - The control (see ../voiced.mjs's barsControls)
 * @param {number} position - The slider's position
 * @returns {number}
 */
export function voicingValue(control, position) {
    const {min, max, step} = control;
    const fraction = position / sliderSteps;
    const value = control.log ? min * (max / min) ** fraction : min + fraction * (max - min);
    return Number((Math.round(value / step) * step).toFixed(4));
}


/**
 * The voicing page - an experimental, voiced instrument's controls, heard as they're moved: its notes, and a song with
 * one of its voices played by it - beside the measured instrument it may some day replace. Not one of the application's
 * tabs, and not in the skill or the documentation.
 *
 * @property {Object} instrument - The voiced instrument (see voicingInstruments)
 * @property {?Object} structure - Its structure - null until it's fetched (or if it can't be)
 * @property {?Object} voicing - Its voicing - the controls' values
 * @property {Object[]} notes - Its notes' details (see ../voiced.mjs's barsData)
 * @property {string} side - "modeled" or "measured" - what's played
 * @property {boolean} blind - If true, the sides are "A" and "B", in an order that's hidden until it's revealed
 * @property {?number} ixSong - The index of the song that's chosen (see songs)
 * @property {?string} voiceName - The song's voice that the voiced instrument plays
 * @property {function} renderSong - The function that renders a song's audio (see lib/play.renderAudio)
 * @property {?Object} range - The number of the voice's notes that are outside the voiced instrument's range ("count"),
 *     and the range ("low" and "high")
 */
export class Voicing {
    /**
     * Create the voicing page
     *
     * @param {Object} app - The page's host (see voicing.html)
     */
    constructor(app) {
        this.app = app;
        [this.instrument] = voicingInstruments;
        this.structure = null;
        this.voicing = null;
        this.fileVoicing = null;
        this.notes = [];
        this.dynamic = 1;
        this.side = 'modeled';
        this.blind = false;
        this.blindModeledA = true;
        this.revealed = false;
        this.ixSong = null;
        this.voiceName = null;
        this.range = null;
        this.audios = {'measured': null, 'modeled': null};
        this.playback = null;
        this.pending = null;
        this.synth = null;
        this.playCount = 0;
        this.renderSong = (song) => renderAudio(song, {'window': app.window});
    }

    /**
     * Open a voiced instrument - fetch its structure and its voicing, and set it
     *
     * @async
     * @param {string} name - The voiced instrument's name
     */
    async open(name) {
        this.stop();
        this.instrument = voicingInstruments.find((instrument) => instrument.name === name);
        const url = (file) => new URL(`../data/${file}`, import.meta.url).href;
        const [structure, voicing] = await Promise.all([
            this.app.fetchJSON(url(`${this.instrument.file}.json`)),
            this.app.fetchJSON(url(`${this.instrument.file}-voicing.json`))
        ]);
        this.structure = structure !== null && voicing !== null ? structure : null;
        this.voicing = this.structure !== null ? voicing : null;
        this.fileVoicing = this.voicing;
        if (this.ixSong !== null) {
            this.chooseSong(this.ixSong);
        }
        if (this.structure !== null) {
            this.apply();
        }
    }

    // Compute the voiced instrument's notes, and set it - the notes that are played next are its new ones
    apply() {
        const {data, notes} = barsData(this.structure, this.voicing);
        instrumentSet(this.instrument.name, struckInstrument({'seed': this.instrument.seed}, data));
        this.notes = notes;
        this.modeledChanged();
    }

    /**
     * Set a control's value
     *
     * @param {string} name - The control's name
     * @param {number} value - Its value
     */
    setControl(name, value) {
        this.voicing = {...this.voicing, [name]: value};
        this.apply();
    }

    /**
     * Set the voicing back to its file's
     */
    reset() {
        this.voicing = this.fileVoicing;
        this.apply();
    }

    /**
     * Export the voicing - download its file (measure/bars/data/<instrument>-voicing.json)
     */
    exportVoicing() {
        const text = `${JSON.stringify(this.voicing, null, 4)}\n`;
        this.app.download(`${this.instrument.file}-voicing.json`, new this.app.window.Blob([text], {'type': 'application/json'}));
    }

    // The name of the instrument that a side plays
    sideInstrument(side) {
        return side === 'modeled' ? this.instrument.name : this.instrument.measured;
    }

    /**
     * Play notes - "note" (one note), "scale" (C major's, up from the middle of the range), "chord" (C major and its
     * octave), or "walk" (up the range, every other note) - with the side's instrument, at the dynamic
     *
     * @async
     * @param {string} kind - What to play
     * @param {number} [note = 0] - The note's number (a "note")
     */
    async playNotes(kind, note = 0) {
        const {output} = this.app;
        const {low, high} = instrumentsByName[this.instrument.name];
        const [lowNote, highNote] = [pitchNumbers[low], pitchNumbers[high]];
        // the scale and the chord are C major's, from the C at or below the middle of the range
        const root = this.structure.middle - this.structure.middle % 12;
        let notes;
        if (kind === 'note') {
            notes = [[0, note, heldSeconds]];
        } else if (kind === 'scale') {
            notes = [0, 2, 4, 5, 7, 9, 11, 12].map((semitones, ix) => [ix * noteSeconds, root + semitones, noteSeconds]);
        } else if (kind === 'chord') {
            notes = [0, 4, 7, 12].map((semitones) => [0, root + semitones, heldSeconds]);
        } else {
            notes = [];
            for (let walkNote = lowNote; walkNote <= highNote; walkNote += 2) {
                notes.push([notes.length * noteSeconds, walkNote, noteSeconds]);
            }
        }
        const seconds = Math.max(...notes.map(([start, , held]) => start + held));
        const instrumentName = this.sideInstrument(this.side);
        this.stopNotes();
        output.hold('voicing-notes');
        this.playCount += 1;
        const {playCount} = this;
        let isLoaded = true;
        try {
            await synthLoad([instrumentName], []);
        } catch {
            isLoaded = false;
        }
        if (!isLoaded && this.playCount === playCount) {
            output.release('voicing-notes');
        } else if (this.playCount === playCount) {
            this.app.window.setTimeout(() => {
                if (this.playCount === playCount) {
                    output.release('voicing-notes');
                }
            }, 1000 * (seconds + synthTail));
            this.synth = new Synth(output.context, output.main);
            const startTime = output.context.currentTime + 0.05;
            const [, volume] = voicingDynamics[this.dynamic];
            for (const [start, noteNumber, held] of notes) {
                this.synth.playNote(noteNumber, instrumentName, startTime + start, held, volume);
            }
        }
    }

    /**
     * Stop the notes that are playing
     */
    stopNotes() {
        if (this.synth !== null) {
            this.synth.output.gain.setTargetAtTime(0, this.app.output.context.currentTime, 0.01);
            this.synth = null;
        }
    }

    /**
     * The songs that a voice can be chosen from - the host's library's songs, and its originals' (those that have voices -
     * not only drums)
     *
     * @type {Object[]}
     */
    get songs() {
        const {library, originals} = this.app;
        return [
            ...library.songs.map(({song, album}) => ({song, 'label': `${song.title} - ${album.title}`})),
            ...originals.flatMap(({album}) => album.songs.map(
                (song) => ({song, 'label': `${song.title} - ${album.title} (Jukebox Originals)`})
            ))
        ].filter(({song}) => Object.keys(song.voices).length > 0);
    }

    /**
     * Choose a song, and its voice that the voiced instrument plays - its first voice that plays the measured instrument,
     * or its first voice
     *
     * @param {number} ixSong - The song's index (see songs)
     * @param {?string} [voiceName = null] - The voice's name - null for the song's first that plays the measured
     *     instrument, or its first
     */
    chooseSong(ixSong, voiceName = null) {
        this.stop();
        this.ixSong = ixSong;
        const {voices} = this.songs[ixSong].song;
        const names = Object.keys(voices);
        this.voiceName = voiceName ?? names.find((name) => voices[name].instrument === this.instrument.measured) ?? names[0];
        this.audios = {'measured': null, 'modeled': null};
        this.range = this.songRange();
    }

    // The song as a side plays it - the modeled side's copy has its voice's instrument renamed
    sideSong(side) {
        const {song} = this.songs[this.ixSong];
        if (side === 'measured') {
            return song;
        }
        const voice = song.voices[this.voiceName];
        return {...song, 'voices': {...song.voices, [this.voiceName]: {...voice, 'instrument': this.instrument.name}}};
    }

    // The number of the chosen voice's notes that are outside the voiced instrument's range - and the range
    songRange() {
        const {name} = this.instrument;
        const {low, high} = instrumentsByName[name];
        let count = 0;
        for (const step of songSteps(this.sideSong('modeled'))) {
            for (const event of step) {
                const note = pitchNumbers[event.sound];
                if (event.instrument === name && (note < pitchNumbers[low] || note > pitchNumbers[high])) {
                    count += 1;
                }
            }
        }
        return {count, low, high};
    }

    // A side's audio - rendered when it's first played
    sideAudio(side) {
        this.audios[side] ??= this.renderSong(this.sideSong(side));
        return this.audios[side];
    }

    /**
     * The time of the song that's playing, in seconds - null if none is
     *
     * @type {?number}
     */
    get time() {
        return this.playback !== null ? this.playback.time : null;
    }

    /**
     * Play the chosen song, from its start, on the side that's chosen
     */
    play() {
        this.stop();
        this.app.player.pause();
        this.app.output.hold('voicing');
        this.startPlayback(this.side, 0);
    }

    // Play a side's audio from a time
    startPlayback(side, offset) {
        const {output} = this.app;
        const audio = this.sideAudio(side);
        this.playback = new SongPlayback(audio, {
            'context': output.context, 'destination': output.music, offset,
            'onEnded': () => {
                this.stop();
                this.app.render();
            }
        });
    }

    /**
     * Stop the song that's playing
     */
    stop() {
        this.stopNotes();
        this.unlisten();
        if (this.playback !== null) {
            this.endPlayback();
            this.playback = null;
            this.app.output.release('voicing');
        }
    }

    // Stop the playback - and its audio, if it's a voicing's that's been changed since
    endPlayback() {
        this.playback.stop();
        if (!Object.values(this.audios).includes(this.playback.audio)) {
            this.playback.audio.stop();
        }
    }

    /**
     * Choose the side that's played - a song that's playing goes on from its time with the side's audio, when it's
     * rendered that far (the other side plays on until then)
     *
     * @param {string} side - "modeled" or "measured"
     */
    setSide(side) {
        this.side = side;
        this.switchWhenRendered();
    }

    // Stop waiting for a side's audio to be rendered
    unlisten() {
        if (this.pending !== null) {
            this.pending();
            this.pending = null;
        }
    }

    // Switch the song that's playing to the side that's chosen, when the side's audio is rendered past the time that's
    // playing (and a second more) - at once, if it is
    switchWhenRendered() {
        this.unlisten();
        if (this.playback === null) {
            return;
        }
        const audio = this.sideAudio(this.side);
        const trySwitch = () => {
            const {time} = this.playback;
            if (audio.done || audio.error !== null || audio.frames >= (time + 1) * audio.sampleRate) {
                this.unlisten();
                if (this.playback.audio !== audio) {
                    this.endPlayback();
                    this.startPlayback(this.side, time);
                }
                return true;
            }
            return false;
        };
        if (!trySwitch()) {
            this.pending = audio.listen(trySwitch);
        }
    }

    // The voiced instrument changed - its side's audio is rendered again (a song that's playing it plays on until its
    // new audio is rendered - then the old audio is stopped)
    modeledChanged() {
        this.unlisten();
        const {modeled} = this.audios;
        this.audios.modeled = null;
        if (modeled !== null && this.playback?.audio !== modeled) {
            modeled.stop();
        }
        if (this.side === 'modeled') {
            this.switchWhenRendered();
        }
    }

    /**
     * Turn the blind comparison on or off - the sides are "A" and "B", in an order that's chosen at random
     *
     * @param {boolean} blind - If true, the comparison is blind
     */
    setBlind(blind) {
        this.blind = blind;
        this.blindModeledA = Math.random() < 0.5;
        this.revealed = false;
    }

    // A side's label - its name, or in a blind comparison, its letter
    sideLabel(side) {
        if (!this.blind) {
            return side === 'modeled' ? 'Modeled' : 'Measured';
        }
        const letter = (side === 'modeled') === this.blindModeledA ? 'A' : 'B';
        return this.revealed ? `${letter} (${side})` : letter;
    }

    // The page's events - each changes the page, and renders it
    async onInstrument(name) {
        await this.open(name);
        this.app.render();
    }

    onSlide(control, value) {
        // a slider that's moving shows its value - its control is set when it's let go
        this.app.window.document.getElementById(`plunk-voicing-${control.name}-value`).textContent = `${value} ${control.unit}`;
    }

    onControl(name, value) {
        this.setControl(name, value);
        this.app.render();
    }

    onReset() {
        this.reset();
        this.app.render();
    }

    onSide(side) {
        this.setSide(side);
        this.app.render();
    }

    onBlind(blind) {
        this.setBlind(blind);
        this.app.render();
    }

    onReveal() {
        this.revealed = true;
        this.app.render();
    }

    onDynamic(dynamic) {
        this.dynamic = dynamic;
        this.app.render();
    }

    onSong(ixSong) {
        if (ixSong === null) {
            this.stop();
            this.ixSong = null;
        } else {
            this.chooseSong(ixSong);
        }
        this.app.render();
    }

    onVoice(voiceName) {
        this.chooseSong(this.ixSong, voiceName);
        this.app.render();
    }

    onPlay() {
        this.play();
        this.app.render();
    }

    onStop() {
        this.stop();
        this.app.render();
    }

    /**
     * Create the voicing page's element model
     *
     * @returns {Object[]}
     */
    elements() {
        const heading = [
            {'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': 'Voicing'}},
            {'html': 'p', 'attr': {'class': 'text'}, 'elem': {'text':
                'An experiment - an instrument built from its physics and voiced from published measurements of its sound. ' +
                'Move its controls and hear it; play a song with one of its voices played by it, beside the measured ' +
                'instrument; and export the voicing.'
            }},
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                {'html': 'label', 'attr': {'for': 'plunk-voicing-instrument'}, 'elem': {'text': 'Instrument'}},
                {
                    'html': 'select', 'attr': {'id': 'plunk-voicing-instrument', 'class': 'input'},
                    'elem': voicingInstruments.map(({name, measured}) => ({
                        'html': 'option', 'attr': {'value': name, 'selected': name === this.instrument.name ? '' : null},
                        'elem': {'text': `${name} - beside the ${measured}`}
                    })),
                    'on': {'change': (event) => this.onInstrument(event.target.value)}
                }
            ]}
        ];
        if (this.structure === null) {
            return [...heading, {'html': 'p', 'attr': {'class': 'notice'}, 'elem': {
                'text': `The ${this.instrument.name}'s structure and voicing (data/bars/${this.instrument.file}.json and ` +
                    `${this.instrument.file}-voicing.json) can't be fetched.`
            }}];
        }
        const {low, high} = instrumentsByName[this.instrument.name];
        const rangeNotes = [];
        for (let note = pitchNumbers[low]; note <= pitchNumbers[high]; note++) {
            rangeNotes.push(note);
        }
        const pitchName = Object.fromEntries(Object.entries(pitchNumbers).map(([name, number]) => [number, name]));
        const ring = (note) => this.notes.find((noteDetails) => noteDetails.note === note);
        const sideButtons = this.blind && !this.blindModeledA ? ['measured', 'modeled'] : ['modeled', 'measured'];
        return [
            ...heading,

            // The controls
            {'html': 'h3', 'attr': {'class': 'heading'}, 'elem': {'text': 'Controls'}},
            barsInstrumentControls(this.structure).map((control) => {
                const value = this.voicing[control.name];
                const id = `plunk-voicing-${control.name}`;
                return {'html': 'div', 'attr': {'class': 'voicing-control'}, 'elem': [
                    {'html': 'label', 'attr': {'for': id, 'class': 'voicing-label'}, 'elem': {'text': control.label}},
                    {'html': 'input', 'attr': {
                        id, 'class': 'voicing-slider', 'type': 'range', 'min': '0', 'max': String(sliderSteps), 'step': '1',
                        'value': String(voicingSlider(control, value))
                    }, 'on': {
                        'input': (event) => this.onSlide(control, voicingValue(control, Number(event.target.value))),
                        'change': (event) => this.onControl(control.name, voicingValue(control, Number(event.target.value)))
                    }},
                    {'html': 'span', 'attr': {'id': `${id}-value`, 'class': 'voicing-value'}, 'elem': {'text': `${value} ${control.unit}`}},
                    {'html': 'span', 'attr': {'class': 'sounds-about voicing-about'}, 'elem': {'text': control.about}}
                ]};
            }),
            {'html': 'p', 'attr': {'class': 'sounds-about'}, 'elem': {'text':
                `The fundamental rings ${[rangeNotes[0], this.structure.middle, rangeNotes.at(-1)].map(
                    (note) => `${ring(note).ring.toFixed(1)} s at ${pitchName[note]}`
                ).join(', ')} (at mf, as it's heard). The contact at mf is ${ring(this.structure.middle).contact.toFixed(2)} ms at ` +
                `${pitchName[this.structure.middle]}.`
            }},
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                buttonElements('Export voicing', 'button button-small', () => this.exportVoicing()),
                buttonElements('Reset to the file', 'button button-small', () => this.onReset())
            ]},

            // The side, and the blind comparison
            {'html': 'h3', 'attr': {'class': 'heading'}, 'elem': {'text': 'Listen'}},
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                ...sideButtons.map((side) => buttonElements(
                    this.sideLabel(side), `button button-small${side === this.side ? ' button-primary' : ''}`, () => this.onSide(side)
                )),
                {'html': 'label', 'attr': {'class': 'voicing-check'}, 'elem': [
                    {'html': 'input', 'attr': {'id': 'plunk-voicing-blind', 'type': 'checkbox', 'checked': this.blind ? '' : null},
                        'on': {'change': (event) => this.onBlind(event.target.checked)}},
                    {'text': ' Blind'}
                ]},
                this.blind && !this.revealed ? buttonElements('Reveal', 'button button-small', () => this.onReveal()) : null
            ]},

            // The notes
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                {'html': 'label', 'attr': {'for': 'plunk-voicing-dynamic'}, 'elem': {'text': 'Dynamic'}},
                {'html': 'select', 'attr': {'id': 'plunk-voicing-dynamic', 'class': 'input'}, 'elem': voicingDynamics.map(([name], ix) => ({
                    'html': 'option', 'attr': {'value': String(ix), 'selected': ix === this.dynamic ? '' : null}, 'elem': {'text': name}
                })), 'on': {'change': (event) => this.onDynamic(Number(event.target.value))}},
                buttonElements('Walk the range', 'button button-small', () => this.playNotes('walk')),
                buttonElements('Scale', 'button button-small', () => this.playNotes('scale')),
                buttonElements('Chord', 'button button-small', () => this.playNotes('chord'))
            ]},
            {'html': 'div', 'attr': {'class': 'row voicing-notes'}, 'elem': rangeNotes.map((note) => buttonElements(
                pitchName[note], 'button button-small voicing-note', () => this.playNotes('note', note)
            ))},

            // The song
            this.songElements()
        ];
    }

    // The song's elements - its choice, its voice's, and its playing
    songElements() {
        const {songs} = this;
        const song = this.ixSong !== null ? songs[this.ixSong].song : null;
        const {range} = this;
        return [
            {'html': 'h3', 'attr': {'class': 'heading'}, 'elem': {'text': 'In a song'}},
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                {'html': 'label', 'attr': {'for': 'plunk-voicing-song'}, 'elem': {'text': 'Song'}},
                {'html': 'select', 'attr': {'id': 'plunk-voicing-song', 'class': 'input input-grow'}, 'elem': [
                    {'html': 'option', 'attr': {'value': '', 'selected': song === null ? '' : null}, 'elem': {'text': 'Choose a song'}},
                    ...songs.map(({label}, ix) => ({
                        'html': 'option', 'attr': {'value': String(ix), 'selected': ix === this.ixSong ? '' : null}, 'elem': {'text': label}
                    }))
                ], 'on': {'change': (event) => this.onSong(event.target.value === '' ? null : Number(event.target.value))}}
            ]},
            song === null ? null : [
                {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
                    {'html': 'label', 'attr': {'for': 'plunk-voicing-voice'}, 'elem': {'text': 'Voice'}},
                    {
                        'html': 'select', 'attr': {'id': 'plunk-voicing-voice', 'class': 'input'},
                        'elem': Object.entries(song.voices).map(([name, voice]) => ({
                            'html': 'option', 'attr': {'value': name, 'selected': name === this.voiceName ? '' : null},
                            'elem': {'text': `${name} - ${voice.instrument}`}
                        })),
                        'on': {'change': (event) => this.onVoice(event.target.value)}
                    },
                    this.playback === null ?
                        buttonElements('Play', 'button button-small button-primary', () => this.onPlay()) :
                        buttonElements('Stop', 'button button-small', () => this.onStop())
                ]},
                range.count === 0 ? null : {'html': 'p', 'attr': {'class': 'notice'}, 'elem': {'text':
                    `${range.count} of the voice's notes are outside the ${this.instrument.name}'s range ` +
                    `(${range.low} to ${range.high}) - ` +
                    'they play, transposed from its nearest notes.'
                }}
            ]
        ];
    }
}
