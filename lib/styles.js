// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/styles */

import {barMarkdownString} from './songMarkdownString.js';
import {formatTime} from './model.js';


//
// The styles - the song-writing skill's knowledge of music's genres. The styles' data ("styles.json" - a file of the
// package, published with the skill's file) is its "families" (each family's "id", its "title", and its "guide" - what
// its styles share) and its "styles" (each style's "id", its "title", its "family", its tempos, its bar, its typical
// lengths, and its guide's parts). A song's concept names its style, and the style's guide is the knowledge of the
// steps that follow (see lib/skill.js).
//


// The most styles of a text whose guides its prompt has
const stylesMax = 8;


// Normalize text for matching - its lower-case words
function words(text) {
    return ` ${text.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
}


/**
 * Get the styles that a text names - the styles whose title (or ID) is in it, the longest title first
 *
 * @param {Object} styles - The styles' data
 * @param {string} text - The text (e.g. "A mid-60's surf-rock album")
 * @returns {Object[]} The styles - 8 at most
 */
export function stylesNamed(styles, text) {
    const textWords = words(text);
    return styles.styles.filter((style) => textWords.includes(words(style.title)) || textWords.includes(words(style.id))).
        toSorted((style1, style2) => style2.title.length - style1.title.length).slice(0, stylesMax);
}


/**
 * Get a style's guide - the Markdown text lines of what a song-writer needs to know to write a song in the style (its
 * drum bar is Song Markdown)
 *
 * @param {Object} styles - The styles' data
 * @param {Object} style - The style (one of the data's styles)
 * @returns {string[]}
 */
export function styleGuide(styles, style) {
    const family = styles.families.find(({id}) => id === style.family);
    return [`## ${style.title}`, '', family.guide, '', ...styleLines(style)];
}


/**
 * Get a family's guide - the Markdown text lines of what its styles share, and of each of its styles' guides
 *
 * @param {Object} styles - The styles' data
 * @param {Object} family - The family (one of the data's families)
 * @returns {string[]}
 */
export function familyGuide(styles, family) {
    return [
        `# ${family.title}`,
        '',
        family.guide,
        ...styles.styles.filter((style) => style.family === family.id).flatMap(
            (style) => ['', `## ${style.title} (${style.id})`, '', ...styleLines(style)]
        )
    ];
}


// Get the lines of a style's guide that are its own
function styleLines(style) {
    const meter = `${style.beats} beats of ${style.steps} steps`;
    return [
        `${style.title}: ${style.summary}. Its tempo is ${style.bpm[0]} to ${style.bpm[1]} beats per minute, and a bar is ${meter}. ` +
            `A song is typically ${formatTime(style.seconds[0])} to ${formatTime(style.seconds[1])} long.`,
        '',
        `- Harmony: ${style.harmony}`,
        `- Form (the sections' bars are in parentheses): ${style.form}`,
        `- Instruments: ${style.parts}`,
        `- Typical voices: ${style.voices.join(', ')}. Alternatives: ${style.alternates.join(', ')}.`,
        `- Groove: ${style.groove}${style.drums !== null ? ` A drum bar of ${meter}: \`${barMarkdownString(style.drums)}\`` : ''}`,
        `- To stand out: ${style.twists}`
    ];
}
