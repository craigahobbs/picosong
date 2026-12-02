// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/skill */


//
// The song-writing and album-writing skills - the defined processes by which an AI model writes a song or an album.
// A skill is its steps, in order. Each step has a "name", a "title", and its "instructions" - a step decides one
// thing, and what it decides is settled for the steps that follow. The steps are the song-writing skill's text (see
// lib/prompt.js), which a model follows to write a song file or an album file in one reply - and the reply is parsed
// here (see replyParse).
//
// A song is written in a style - its concept names the one of Plunk's styles (see lib/genres.js) that is closest to
// it, and the steps that follow are written from the style's guide.
//


/**
 * A step of a skill
 *
 * @typedef {Object} SkillStep
 * @property {string} name - The step's name (e.g. "concept")
 * @property {string} title - The step's title (e.g. "Concept")
 * @property {string[]} instructions - The step's instructions' text lines
 */


/**
 * The song-writing skill - its steps, in order
 *
 * @type {module:lib/skill~SkillStep[]}
 */
export const songSkill = [
    {
        'name': 'concept',
        'title': 'Concept',
        'instructions': [
            'Decide what the song is. Give it a title and a genre, and describe its concept in a few sentences - its mood,',
            'the idea or the image behind it, how it starts, where it builds, and how it ends. The title is new - never the',
            'title of an existing song, even if the song is a version of one, or is modeled on one.',
            '',
            "Choose the song's style - the one of the styles below that is closest to the song. The steps that follow are",
            "written from the style's guide - its harmony, its form, its instruments, and its groove.",
            '',
            "Choose the key (its tonic and its mode), the tempo, and the meter. Use one of the style's tempos, and the",
            "style's bar, unless the song's description asks for something else:",
            '',
            '- "beatsPerBar" is 4 for most songs, 3 for a waltz, and 2 for a march, a polka, a samba, or a jig',
            '- "stepsPerBeat" is 2 for straight eighth notes, 3 for the triplets of swing, shuffle, and 6/8 or 12/8 time,',
            "  and 4 for sixteenth notes. The steps are the song's shortest notes - no part can play faster than them.",
            '',
            'Choose the song\'s length, in seconds ("seconds") - one of the style\'s typical lengths, unless the song\'s',
            'description asks for another: a short piece is short, a long one is long, and a length that it names is the',
            "song's length. The song's form is written to be that long."
        ]
    },
    {
        'name': 'instruments',
        'title': 'Instruments',
        'instructions': [
            "Choose the song's band - its voices - from the style's typical voices, with one of its alternatives where the concept",
            'asks for it. Most songs have 3 to 6 voices - a bass voice, a drum voice (its instrument is "drums"), a voice for the',
            'chords, and a voice for the melody - but follow the style: a solo piano style has two piano voices (the left',
            'hand and the right hand), and a style with no drums has no drum voice. Two voices may play the same instrument.',
            'Name each voice ("bass", "drums", "leadGuitar" ...).',
            '',
            'The song has no singer, so an instrument plays the tune - what a singer would sing. Choose a voice that leads with',
            'the melody, and, for contrast, a second voice that can take the tune over in a bridge or a solo.',
            '',
            "Describe how each voice is used, from the style's instrument parts:",
            '',
            '- its role - the melody, the chords, the bass line, or the rhythm',
            '- its part, and its rhythm',
            "- its register, within its instrument's range (see the instruments below) - a bass plays in octaves 1 to 3, chords in",
            '  octaves 3 and 4, and a melody in octaves 4 and 5',
            '- long, held notes for an instrument that sustains, and moving or repeated notes for an instrument that fades',
            '',
            'Set the volumes - the instruments are as loud as each other at the same volume. The voice that leads is the',
            'loudest (0.8 to 1), the drums next (0.7 to 0.9), the bass under them (0.5 to 0.7), and the chords and pads',
            'the quietest (0.3 to 0.6) - a chord is louder than a single note.'
        ]
    },
    {
        'name': 'construction',
        'title': 'Rough construction',
        'instructions': [
            'Lay the song out before any of its notes are written. Name each section ("intro", "verse", "chorus", "bridge",',
            '"solo" ...), and give it its purpose (its energy, and what changes from the section before it) and its chords, bar',
            'by bar - a section of 8 bars has 8 bars of chords (4, 8, 12, or 16 bars - 1 or 2 bars for a break or an ending).',
            'A bar is the list of its chords: one chord for most bars, and two (or one for each beat) where the harmony moves',
            "faster - a bar's chords split it evenly. A bar that keeps the chord of the bar before has that chord again, and",
            'every bar has a chord - a drum break, in which no voice plays a chord, has the chord that is held through it.',
            '',
            "- Start from the style's form - its sections, their lengths, and their order - and from its harmony, with the",
            "  chords in the concept's key",
            "- Use one of the style's ways to stand out, and say where, in a section's purpose",
            '- Define each section once - to play it again, another way, name it again in the form: a chorus that is played',
            '  three times is one section, "chorus", three times in the form - not "chorus1", "chorus2", and "chorus3". Add',
            '  another section (e.g. "verse2") only if its chords or its tune differ. Most songs need 4 to 7 sections.',
            '',
            "Then write the form - the song's arrangement. It is the order in which the sections are played - name a section",
            'again to play it again - each with how loud it is played ("level") and the voices that rest in it ("rest"):',
            '',
            '- Start with an intro, contrast the sections, and finish with an ending',
            "- Shape the song's energy with the levels - e.g. a soft intro, medium verses, loud choruses, a soft breakdown, and",
            '  a last chorus that is loud. A song that is loud all the way through has nowhere to go.',
            '- Add and remove voices - a song in which every voice always plays is dull. Rest the melody voice in the intro,',
            '  rest the drums in a breakdown, play the first verse without a voice and the second verse with it, and bring',
            '  every voice in for the last chorus. Rest no voices ("rest" is empty) where the whole band plays.',
            '- Every verse and every chorus keeps the voice that plays its melody',
            '- Make the song as long as its concept says ("seconds") - its length in seconds is',
            '  60 * beatsPerBar * (the bars of the form) / bpm, and a section\'s bars count each time the form plays it. Add',
            "  up the form's bars before you reply. A style's form is often one time through its sections - to make the song",
            '  its length, play the sections again, another way: another verse and chorus, a solo over the verse\'s chords, a',
            '  breakdown, a double last chorus. Make the form longer, not the sections.'
        ]
    },
    {
        'name': 'writing',
        'title': 'Writing',
        'instructions': [
            "Write the song's notes, from its concept, its instruments, and its rough construction - a part for every voice",
            'that plays in each section. A part is its bars, and what repeats is written once - a part that has fewer bars',
            'than its section repeats to fill it:',
            '',
            '- For a voice that accompanies - a bass line, strummed or held chords, an arpeggio - write a bar or two in notes',
            '  of the chord ("root", "fifth", "chord" ...). The bars repeat for the whole section, and they follow the section\'s',
            '  chords by themselves - so they are always in harmony.',
            "- For a riff - a short figure that repeats as it is - write its bar or two in pitches, where the section's chords",
            '  repeat with it (e.g. a section of one chord). Where the chords change, write notes of the chord instead.',
            "- For the voice that plays the melody, and for a solo, write a bar for each of the section's bars, in pitches. A",
            '  melody is never a bar that repeats.',
            '',
            "Write the style's groove, as the style's guide describes it:",
            '',
            '- The drums keep time - the kick on the strong beats, the snare (or the clap, or the rim) on the backbeats, the',
            "  hi-hat (or the ride, or the shaker) between them. Write a bar or two, starting from the style's drum bar. Give",
            '  the part a "last" bar that is a fill, and a "first" bar that starts with a crash where a section should start',
            '  with a bang.',
            '- The bass locks with the kick - the chord\'s "root" on the strong beats, and its "fifth" or "octave" between them',
            '  ("root", "third", "fifth", "sixth" for a boogie line). Its "low" is "E1" - a lower one is too deep to hear well.',
            '- The chords are the style\'s strum, comp, or held chords - "chord" at each strum. Their "low" is "C3" or "E3".',
            '- Vary the parts from section to section - the chorus is busier than the verse, and a breakdown is sparse',
            '',
            'Write the melody:',
            '',
            '- Every verse and every chorus has a melody - the song has no singer, so a lead voice plays the tune',
            '- Give the melody a shape - repeat and vary a short motif, let it rise and fall, and let it rest',
            "- The melody follows the section's chords - it plays chord tones on the strong beats",
            '- Keep each voice\'s notes within its instrument\'s range. Hold the notes ("-") of an instrument that sustains.',
            '- A beat cannot hold more than its steps - simplify a roll, a triplet, or a fast run to the steps',
            '- The last section ends on a held note or chord'
        ]
    }
];


/**
 * The artwork step - a song's artwork, and an album's, is drawn after it's written
 *
 * @type {module:lib/skill~SkillStep}
 */
export const artworkStep = {
    'name': 'artwork',
    'title': 'Artwork',
    'instructions': [
        'You are the cover artist of a digital music jukebox. You draw the cover artwork of a song or an album - a square',
        'picture made of a few simple, flat-colored shapes, like a classic record sleeve or a minimalist poster - and you',
        'reply with one JSON object.',
        '',
        "- Choose one strong, simple image that suits the music's title, mood, and genre - a sun over hills, a moon on",
        '  water, a road to the horizon, a city skyline, rings, stripes, or an abstract pattern',
        '- Choose a palette of 3 to 5 colors that suits the mood - the background, and colors that stand out from it. Be',
        '  bold: even a dark, moody picture has a bright color in it.',
        '- Draw 5 to 20 shapes. Draw the large shapes first - the sky, the ground, the sun - and the small details last.',
        '- Fill the whole square - large shapes that reach its edges, with the subject big in its middle. Leave no half',
        '  of the square empty.',
        '- Do not draw letters or words'
    ]
};


/**
 * The album-writing skill - its steps, in order. Each of the album's songs is written with the song-writing skill.
 *
 * @type {module:lib/skill~SkillStep[]}
 */
export const albumSkill = [
    {
        'name': 'concept',
        'title': 'Album concept',
        'instructions': [
            'Decide what the album is. Give it a title, and describe its concept in a few sentences - its theme or its story,',
            'its mood, and its sound (the genres and the instruments that its songs share). Decide how many songs it has - 3',
            'to 5 songs, unless the request asks for another number. An album that the request models on another album',
            '("a version of ...", "an album like ...") has about as many songs as that album has - 16 songs at most. Give',
            'it a new title of its own - never the title of the album that it is modeled on.'
        ]
    },
    {
        'name': 'construction',
        'title': 'Album construction',
        'instructions': [
            "Plan the album's songs, in order - the album's flow:",
            '',
            "- The opener sets the album's sound, and the closer resolves it",
            "- Neighboring songs contrast - in tempo, mood, meter, and instruments - so that the songs don't blur together",
            "- The album's energy has an arc, with its peak past the middle",
            '- The songs belong together - they share a palette of instruments, related keys, or a motif',
            '',
            'Give every new song a title of its own ("title") - never the title of an existing song, even if the album is',
            'modeled on another album. Describe each new song in a few sentences ("description") - its place in the',
            "album's flow, its genre, mood, tempo, and key, and its instruments. The description doesn't have the title.",
            "The songs are instrumental. Write the album's notes - what the album is about, and a sentence about each",
            'song.',
            '',
            "The notes are the album's own sleeve notes, written from inside its world - as if this album is the only one",
            'there is. They never mention the request, and never name or allude to an album, a song, or an artist that the',
            "album is modeled on or is a version of. An album of another universe doesn't know of ours - its notes don't",
            'say "alternate", "version", "reimagined", or "inspired by".'
        ]
    }
];


//
// A model's reply
//


/**
 * The repairs that are made to a model's reply, by name - each repair's title. A repair is simple and reliable, and it
 * saves a model a correction.
 */
export const repairs = {
    'text': 'text around the JSON',
    'brackets': 'brackets that do not match',
    'braces': 'missing closing braces'
};


// The regular expression of a JSON string, and the most closing braces that complete a reply
const rString = /"(?:[^"\\]|\\.)*"/g;
const replyBraces = 3;


// The tokens of a reply's JSON structure - its strings, and its punctuation
const rToken = /"(?:[^"\\]|\\.)*"|[{}[\]:]/g;


// The most of a reply's objects that aren't closed that an error names
const replyNamesMax = 8;


// The characters of a reply before an error that the error shows
const replyNear = 60;


/**
 * Get the error of a reply that isn't a JSON object - what's wrong with its text, and where, so that a model can
 * correct it: the bracket that doesn't match, the objects and the arrays that are never closed, or what the JSON
 * parser says. A model that's told only that its reply isn't JSON writes the same reply again.
 *
 * @param {string} text - The reply's text (see [replyParse]{@link module:lib/skill.replyParse})
 * @returns {string} The error message
 */
export function replyError(text) {
    // The reply's objects and arrays, as they're opened and closed - each with the key that it's the value of
    const opened = [];
    const openName = (open) => `the ${open.token === '{' ? 'object' : 'array'}${open.key !== null ? ` ${open.key}` : ''}`;
    let lastString = null;
    let key = null;
    for (const match of text.matchAll(rToken)) {
        const [token] = match;
        if (token === '{' || token === '[') {
            opened.push({token, key});
            key = null;
        } else if (token === '}' || token === ']') {
            // A bracket that closes nothing, or that closes what the other kind of bracket opened
            const open = opened.pop() ?? null;
            if (open === null || (open.token === '{') !== (token === '}')) {
                const closes = open !== null ? `closes ${openName(open)}, which "${open.token}" opened` : 'closes nothing';
                const near = text.slice(Math.max(0, match.index - replyNear), match.index + 1);
                return `The reply is not JSON - at character ${match.index + 1}, "${token}" ${closes}. It follows: ${near}`;
            }
            key = null;
        } else if (token === ':') {
            key = lastString;
            lastString = null;
        } else {
            lastString = token;
        }
    }

    // The objects and the arrays that are never closed
    if (opened.length) {
        const names = opened.slice(0, replyNamesMax).map((open) => openName(open));
        const more = opened.length > replyNamesMax ? `, and ${opened.length - replyNamesMax} more` : '';
        return `The reply is not JSON - ${opened.length === 1 ? 'this is' : `these ${opened.length} are`} never closed: ` +
            `${names.join(', ')}${more}. Close each where it ends.`;
    }

    // What the JSON parser says
    try {
        JSON.parse(text);
    } catch ({message}) {
        return `The reply is not JSON - ${message}`;
    }
    return 'The reply is not a JSON object';
}


// Is a value an object?
function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}


// The tokens of a reply's JSON structure, with its commas - its strings, and its punctuation
const rTokenComma = /"(?:[^"\\]|\\.)*"|[{}[\]:,]/g;


/**
 * Balance the brackets of a reply's JSON text - a model that isn't held to a schema writes a song's thousands of
 * brackets by hand, and miscounts them where its arrays end: it closes an object with its arrays still open, or closes
 * an array once more than it opened. A closing bracket that doesn't match what's open is one or the other - what
 * follows it says which: a key (or the object's end) follows what's in an object, and a value follows what's in an
 * array.
 *
 * - "}" where an array is open: in an object, the open arrays are closed first - in an array, the "}" is left out
 * - "]" where an object is open: in an object, the "]" is left out - in an array, the open objects are closed first
 * - a closing bracket where nothing is open is left out
 * - a key where an array is open: the open arrays are closed first - an array has no keys
 *
 * @param {string} text - The reply's JSON text
 * @returns {string} The text, with brackets that match - the same text, if they do already
 */
export function replyBalance(text) {
    const tokens = [...text.matchAll(rTokenComma)];
    const isString = (token) => token !== null && token.startsWith('"');
    const tokenAt = (ixToken) => (ixToken < tokens.length ? tokens[ixToken][0] : null);

    // Is what follows a token an object's - its end, or a key?
    const isKey = (ixToken) => isString(tokenAt(ixToken)) && tokenAt(ixToken + 1) === ':';
    const inObject = (ixToken) => {
        const next = tokenAt(ixToken + 1);
        return next === null || next === '}' || (next === ',' && isKey(ixToken + 2));
    };
    const opened = [];
    const texts = [];
    let ixText = 0;
    for (const [ixToken, match] of tokens.entries()) {
        const [token] = match;
        let tokenText = token;
        if (token === '{' || token === '[') {
            opened.push(token);
        } else if (token === ',' && opened.at(-1) === '[' && isKey(ixToken + 1) && opened.includes('{')) {
            // A key follows - the arrays that are open are closed first
            tokenText = '';
            while (opened.at(-1) === '[') {
                opened.pop();
                tokenText += ']';
            }
            tokenText += token;
        } else if (token === '}' || token === ']') {
            const open = token === '}' ? '{' : '[';
            const close = token === '}' ? ']' : '}';
            if (opened.at(-1) === open) {
                opened.pop();
            } else if (opened.includes(open) && inObject(ixToken) === (token === '}')) {
                // What's open within what the bracket closes is closed first
                tokenText = '';
                while (opened.pop() !== open) {
                    tokenText += close;
                }
                tokenText += token;
            } else {
                // The bracket closes nothing
                tokenText = '';
            }
        }
        texts.push(text.slice(ixText, match.index), tokenText);
        ixText = match.index + token.length;
    }
    texts.push(text.slice(ixText));
    return texts.join('');
}


/**
 * A model's parsed reply
 *
 * @typedef {Object} ParsedReply
 * @property {?Object} reply - The reply's JSON object - null if it has none
 * @property {string} text - The reply's text - the text of its JSON object, if it has one
 * @property {string[]} repairs - The names of the repairs that were made (see
 *     [repairs]{@link module:lib/skill.repairs})
 */


/**
 * Parse a model's reply - its JSON object. The repairs that are made:
 *
 * - "text" - the reply has text around its JSON object (e.g. a code fence) - the JSON object is the text from the first
 *   "{" through the last "}"
 * - "brackets" - the JSON object's brackets don't match - they're balanced (see
 *   [replyBalance]{@link module:lib/skill.replyBalance})
 * - "braces" - the last closing braces of the reply's JSON object are missing - they're added (the braces of the JSON
 *   object's strings aren't counted)
 *
 * @param {string} text - The reply's text
 * @returns {module:lib/skill~ParsedReply}
 */
export function replyParse(text) {
    const replyRepairs = [];
    const ixStart = text.indexOf('{');
    const ixEnd = text.lastIndexOf('}');
    if (ixStart === -1 || ixEnd <= ixStart) {
        return {'reply': null, text, 'repairs': replyRepairs};
    }
    const replyText = text.slice(ixStart, ixEnd + 1);
    if (text.slice(0, ixStart).trim() !== '' || text.slice(ixEnd + 1).trim() !== '') {
        replyRepairs.push('text');
    }
    const balancedText = replyBalance(replyText);
    if (balancedText !== replyText) {
        replyRepairs.push('brackets');
    }
    const structure = balancedText.replace(rString, '');
    const opens = structure.length - structure.replaceAll('{', '').length;
    const closes = structure.length - structure.replaceAll('}', '').length;
    let completeText = balancedText;
    if (opens > closes && opens - closes <= replyBraces) {
        completeText = `${balancedText}${'}'.repeat(opens - closes)}`;
        replyRepairs.push('braces');
    }
    let reply = null;
    try {
        reply = JSON.parse(completeText);
    } catch {
        // The reply isn't JSON
    }
    const isReply = isObject(reply);
    return {'reply': isReply ? reply : null, 'text': replyText, 'repairs': isReply ? replyRepairs : []};
}
