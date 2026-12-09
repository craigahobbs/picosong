// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/genres */

import {barMarkdownString} from 'picosong/lib/songMarkdownString.js';
import {formatTime} from 'picosong/lib/model.js';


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

        // A genre's family is its style's - the longest style name that it has - or the family that it names (see
        // "family")
        this.familyNames = [
            ...this.styles.map((style) => [genreWords(style.title), style.family]).
                sort(([nameA], [nameB]) => nameB.length - nameA.length),
            ...this.families.flatMap(
                (family) => family.title.split(/,\s*(?:and\s+)?|\s+and\s+/).map((name) => [genreWords(name), family.id])
            )
        ];
        this.familyCache = new Map();
    }

    /**
     * Get a song's genre's family - a song's genre is its own text, but it names its style (e.g. "Swing Jazz" is the
     * Swing style's, which is a Jazz style) or its family (e.g. "Jazz")
     *
     * @param {string} genre - The song's genre
     * @returns {?string} The family's ID - null if the genre names none of the styles or the families
     */
    family(genre) {
        let familyId = this.familyCache.get(genre);
        if (familyId === undefined) {
            const words = genreWords(genre);
            familyId = this.familyNames.find(([name]) => words.includes(name))?.[1] ?? null;
            this.familyCache.set(genre, familyId);
        }
        return familyId;
    }

    /**
     * Get an album's genres - its songs' genres by family, its most songs' family first (its primary genre). The
     * genres that are no family's are last, with a null family.
     *
     * @param {Object} album - The album model
     * @returns {Object[]} Each family's "family" (its ID, or null), its "title", and its songs' "genres", in order
     */
    albumGenres(album) {
        const groups = new Map();
        for (const {genre} of album.songs) {
            const familyId = this.family(genre);
            if (!groups.has(familyId)) {
                const title = familyId !== null ? this.familiesById[familyId].title : null;
                groups.set(familyId, {'family': familyId, title, 'genres': [], 'count': 0});
            }
            const group = groups.get(familyId);
            group.count += 1;
            if (!group.genres.includes(genre)) {
                group.genres.push(genre);
            }
        }
        // The genres that are no family's are last - so a family's order is only ever a family's
        const familyOrder = (familyId) => this.families.indexOf(this.familiesById[familyId]);
        return [...groups.values()].
            sort((groupA, groupB) => (groupA.family === null) - (groupB.family === null) || groupB.count - groupA.count ||
                familyOrder(groupA.family) - familyOrder(groupB.family)).
            map(({family, title, genres}) => ({family, title, genres}));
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
     * Get a style's guide - the Markdown text lines of what a song-writer needs to know to write a song in the style (its
     * drum bar is Song Markdown)
     *
     * @param {string} styleId - The style's ID
     * @returns {string[]}
     */
    guide(styleId) {
        const style = this.stylesById[styleId];
        const family = this.familiesById[style.family];
        const meter = `${style.beats} beats of ${style.steps} steps`;
        return [
            `## ${style.title}`,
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
            `- Groove: ${style.groove}${style.drums !== null ? ` A drum bar of ${meter}: \`${barMarkdownString(style.drums)}\`` : ''}`,
            `- To stand out: ${style.twists}`
        ];
    }
}


// A genre's words, lowercase, each with a space before and after it (e.g. " swing jazz ") - so that a genre "has" a
// style's name only as whole words
function genreWords(text) {
    return ` ${text.toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim()} `;
}
