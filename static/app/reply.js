// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/reply */


//
// A model's reply - a song file or an album file, which may have text around its JSON (a code fence), and whose
// brackets a model may have miscounted. A reply is parsed leniently (see replyParse) and validated strictly - and a
// reply that still isn't JSON has an error that says what's wrong, and where (see replyError).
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
 * @param {string} text - The reply's text (see [replyParse]{@link module:app/reply.replyParse})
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
 * @property {string} text - The reply's text from its JSON object's start - the text of its JSON object, if it has
 *     one
 * @property {string[]} repairs - The names of the repairs that were made (see
 *     [repairs]{@link module:app/reply.repairs})
 */


/**
 * Parse a model's reply - its JSON object. The repairs that are made:
 *
 * - "text" - the reply has text around its JSON object (e.g. a code fence) - the JSON object is the text from the first
 *   "{" through the last "}"
 * - "brackets" - the JSON object's brackets don't match - they're balanced (see
 *   [replyBalance]{@link module:app/reply.replyBalance})
 * - "braces" - the last closing braces of the reply's JSON object are missing - they're added (the braces of the JSON
 *   object's strings aren't counted)
 *
 * @param {string} text - The reply's text
 * @returns {module:app/reply~ParsedReply}
 */
export function replyParse(text) {
    const replyRepairs = [];
    const ixStart = text.indexOf('{');
    const ixEnd = text.lastIndexOf('}');
    if (ixStart === -1 || ixEnd <= ixStart) {
        return {'reply': null, 'text': ixStart === -1 ? text : text.slice(ixStart), 'repairs': replyRepairs};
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
