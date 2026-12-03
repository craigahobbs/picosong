// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/genres */

import {drums, instrumentsByName} from './music.js';
import {formatTime, typeError} from './model.js';
import {schemaParse} from 'bare-script/lib/include.js';


/**
 * The genre models, defined with Schema Markdown - a genre family ("Family"), and a style ("Style") - a genre or a
 * sub-genre. The styles' data ("static/data/styles.json") is validated with them.
 */
export const genreTypes = schemaParse(`\
# A genre family - what its styles share
struct Family

    # The family's ID
    string(len > 0) id

    # The family's title
    string(len > 0) title

    # The family's guide - how its music is made
    string(len > 0) guide

# A style - a genre or a sub-genre
struct Style

    # The style's ID - a "SongStyle" value
    string(len > 0) id

    # The ID of the style's family
    string(len > 0) family

    # The style's title
    string(len > 0) title

    # The style, in a phrase
    string(len > 0, len <= 125) summary

    # The slowest and the fastest tempos, in beats per minute
    int(>= 40, <= 240)[len == 2] bpm

    # The number of beats in a bar
    int(>= 2, <= 7) beats

    # The number of steps in a beat
    int(>= 1, <= 6) steps

    # The shortest and the longest typical lengths of a song, in seconds
    int(>= 30, <= 600)[len == 2] seconds

    # The typical voices' instruments - "drums" is a drum voice
    string(len > 0)[len > 0] voices

    # The instruments that are alternatives to the typical voices'
    string(len > 0)[] alternates

    # A bar of the drum voice - its "beats" beats, each of its "steps" steps, each the drum sounds that are hit at
    # the step (see the "Drum" enumeration) - null if the style has no drums
    StyleDrumBeat[nullable] drums

    # The style's keys, chords, and chord progressions
    string(len > 0) harmony

    # The style's form - its sections, their lengths in bars, and their order
    string(len > 0) form

    # The instruments' parts
    string(len > 0) parts

    # The groove - the rhythm, and what the drums play
    string(len > 0) groove

    # The alternatives that make a song stand out
    string(len > 0) twists

# A beat of a style's drum bar - its steps
typedef StyleDrumStep[] StyleDrumBeat

# A step of a style's drum bar - the drum sounds that are hit at the step
typedef string(len > 0)[] StyleDrumStep
`);


/**
 * Plunk's knowledge of music's genres - the styles (the genres and sub-genres) in which the song-writing skill writes a
 * song (see lib/skill.js). A song's concept names its style, and the style's guide - its family's guide, its harmony,
 * its form, its instruments and their parts, its groove, and its ways to stand out - is the knowledge of the steps that
 * follow. The styles are also the skill's "SongStyle" type.
 *
 * @property {Object[]} families - The genre families, in order - each family's "id", its "title", and its "guide" (what
 *     its styles share)
 * @property {Object[]} styles - The styles, by family - see the "Style" type of
 *     [genreTypes]{@link module:lib/genres.genreTypes}
 */
export class Genres {
    /**
     * Create the genres
     *
     * @param {Object} data - The styles' data ("static/data/styles.json") - its "families" and its "styles"
     */
    constructor(data) {
        this.families = data.families;
        this.styles = data.styles;
        this.familiesById = Object.fromEntries(this.families.map((family) => [family.id, family]));
        this.stylesById = Object.fromEntries(this.styles.map((style) => [style.id, style]));
    }

    /**
     * Get a style
     *
     * @param {string} styleId - The style's ID
     * @returns {?Object} The style - null if there's no such style
     */
    style(styleId) {
        return Object.hasOwn(this.stylesById, styleId) ? this.stylesById[styleId] : null;
    }

    /**
     * Get the Schema Markdown lines of the "SongStyle" enumeration - the styles' IDs
     *
     * @returns {string[]}
     */
    styleTypeLines() {
        return [
            "# A song's style - a genre or a sub-genre that the jukebox has a guide for",
            'enum SongStyle',
            ...this.styles.map((style) => `    ${style.id}`)
        ];
    }

    /**
     * Get the styles' index - a text line for each family, of its styles' IDs, each with its tempos (beats per minute)
     * and its bar (e.g. "4x2" is 4 beats of 2 steps)
     *
     * @returns {string[]}
     */
    index() {
        return this.families.map((family) => {
            const styleTexts = this.styles.filter((style) => style.family === family.id).map(
                (style) => `${style.id} (${style.bpm[0]}-${style.bpm[1]}, ${style.beats}x${style.steps}, ` +
                    `${formatTime(style.seconds[0])}-${formatTime(style.seconds[1])})`
            );
            return `- ${family.title}: ${styleTexts.join(', ')}`;
        });
    }

    /**
     * Get a style's guide - the text lines of what a song-writer needs to know to write a song in the style
     *
     * @param {string} styleId - The style's ID
     * @param {function} [barText = JSON.stringify] - The function that gets the text of the style's drum bar
     * @returns {string[]}
     */
    guide(styleId, barText = JSON.stringify) {
        const style = this.stylesById[styleId];
        const family = this.familiesById[style.family];
        const meter = `${style.beats} beats of ${style.steps} steps`;
        return [
            `# The style: ${style.title}`,
            '',
            family.guide,
            '',
            `${style.title}: ${style.summary}. Its tempo is ${style.bpm[0]} to ${style.bpm[1]} beats per minute, and a bar is ${meter}. ` +
                `A song is typically ${formatTime(style.seconds[0])} to ${formatTime(style.seconds[1])} long.`,
            '',
            `- Harmony: ${style.harmony}`,
            `- Form (the sections' bars are in parentheses): ${style.form}`,
            `- Instruments: ${style.parts}`,
            `- Typical voices: ${style.voices.join(', ')}. Alternatives: ${style.alternates.join(', ')}.`,
            `- Groove: ${style.groove}${style.drums !== null ? ` A drum bar of ${meter}: ${barText(style.drums)}` : ''}`,
            `- To stand out: ${style.twists}`
        ];
    }
}


/**
 * Validate the styles' data. It's valid if its families are "Family" models, each with an ID of its own and a style,
 * and its styles are "Style" models, each with an ID of its own - a style is one of a family's, its tempos are in
 * order, its voices are instruments (or the drums), and its drum bar (it has one if it has drums) is a bar of its meter,
 * of drum sounds.
 *
 * @param {*} data - The styles' data - its "families" and its "styles"
 * @returns {string[]} The data's error messages - empty if the data is valid
 */
export function validateGenres(data) {
    if (data === null || typeof data !== 'object' || !Array.isArray(data.families) || !Array.isArray(data.styles)) {
        return ['The styles are not an object of "families" and "styles"'];
    }
    const errors = [];

    // The families
    const familyStyles = {};
    for (const family of data.families) {
        const familyError = typeError(genreTypes, 'Family', family);
        if (familyError !== null) {
            errors.push(`A family is not valid: ${familyError}`);
        } else if (Object.hasOwn(familyStyles, family.id)) {
            errors.push(`The family "${family.id}" is not the only one of its ID`);
        } else {
            familyStyles[family.id] = 0;
        }
    }

    // The styles
    const styleIds = new Set();
    for (const style of data.styles) {
        const styleError = typeError(genreTypes, 'Style', style);
        if (styleError !== null) {
            errors.push(`A style is not valid: ${styleError}`);
            continue;
        }
        const title = `The style "${style.id}"`;
        if (styleIds.has(style.id)) {
            errors.push(`${title} is not the only one of its ID`);
        }
        styleIds.add(style.id);
        if (!Object.hasOwn(familyStyles, style.family)) {
            errors.push(`${title} has the unknown family "${style.family}"`);
        } else {
            familyStyles[style.family] += 1;
        }
        if (style.bpm[0] >= style.bpm[1]) {
            errors.push(`${title} has tempos that are not in order`);
        }
        if (style.seconds[0] >= style.seconds[1]) {
            errors.push(`${title} has lengths that are not in order`);
        }

        // The voices are instruments, or the drums
        const voices = [...style.voices, ...style.alternates];
        for (const voice of voices) {
            if (voice !== 'drums' && !Object.hasOwn(instrumentsByName, voice)) {
                errors.push(`${title} has the unknown instrument "${voice}"`);
            }
        }

        // The drum bar is a bar of the style's meter, of drum sounds - a style has one if it has drums
        if ((style.drums !== null) !== voices.includes('drums')) {
            errors.push(`${title} has ${style.drums !== null ? 'a drum bar but no drums' : 'drums but no drum bar'}`);
        }
        if (style.drums !== null) {
            if (style.drums.length !== style.beats || style.drums.some((beat) => beat.length !== style.steps)) {
                errors.push(`${title} has a drum bar that is not ${style.beats} beats of ${style.steps} steps`);
            }
            for (const drumName of new Set(style.drums.flat(2))) {
                if (!Object.hasOwn(drums, drumName)) {
                    errors.push(`${title} has the unknown drum sound "${drumName}"`);
                }
            }
        }
    }

    // Every family has a style
    for (const [familyId, styleCount] of Object.entries(familyStyles)) {
        if (!styleCount) {
            errors.push(`The family "${familyId}" has no styles`);
        }
    }
    return errors;
}
