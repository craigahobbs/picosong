// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/genres */

import {formatTime} from '../plunk/lib/model.js';


/**
 * Plunk's knowledge of music's genres - the styles (the genres and sub-genres) in which the song-writing skill writes a
 * song (see app/skill.js). A song's concept names its style, and the style's guide - its family's guide, its harmony,
 * its form, its instruments and their parts, its groove, and its ways to stand out - is the knowledge of the steps that
 * follow.
 *
 * @property {Object[]} families - The genre families, in order - each family's "id", its "title", and its "guide" (what
 *     its styles share)
 * @property {Object[]} styles - The styles, by family - each style's "id", its "title", its "family", and its guide's
 *     parts (the styles' data is validated by its unit test, test/app/testGenres.js)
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
