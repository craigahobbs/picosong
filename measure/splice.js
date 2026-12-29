// Splice an instrument's generated data into its module (lib/instruments/<name>.js) - an instrument's module is written
// by hand (what it is, and its settings), but for its data: a function, between the markers "// <generated xData>" and
// "// </generated xData>", that returns its measurements. A pipeline has the data's documentation and its value, as
// JavaScript text, and this replaces the module's function with theirs.
import {readFileSync, writeFileSync} from 'node:fs';
import {instrumentsRoot} from './script.js';


/** A value's JavaScript text, on one line */
export const valueText = (value) => JSON.stringify(value).replace(/"/g, "'");

/** An array's JavaScript text - each of its values' texts on a line of its own */
export const linesText = (texts, indent = '') => `[\n${texts.map((text) => `${indent}    ${text}`).join(',\n')}\n${indent}]`;

/** An object's JavaScript text - each of its keys, and its value's text, on a line of its own */
export const objectText = (texts) => `{\n${Object.entries(texts).map(([key, text]) => `    '${key}': ${text}`).join(',\n')}\n}`;

/** Wrap a text's words into lines */
export function wrapText(text, width) {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
        if (line && line.length + 1 + word.length > width) {
            lines.push(line);
            line = word;
        } else { line = line ? `${line} ${word}` : word; }
    }
    lines.push(line);
    return lines.join('\n');
}


/**
 * Splice generated data into an instrument's module
 *
 * @param {string} instrumentName - The instrument's module's name (e.g. "piano" - lib/instruments/piano.js)
 * @param {Object} data - The data:
 *     - "name" - its function's name (e.g. "pianoData")
 *     - "doc" - its documentation - the comment's text
 *     - "type" - its type
 *     - "text" - its value's JavaScript text
 * @param {string} [lib] - The instruments' modules' directory
 * @returns {number} The module's length
 */
export function spliceData(instrumentName, {name, doc, type, text}, lib = instrumentsRoot) {
    const [start, end] = [`// <generated ${name}>`, `// </generated ${name}>`];
    const block = `${start}
/* simple-lint-disable max-len */
/**
${`${doc}\n\n@returns {${type}}`.split('\n').map((line) => (line ? ` * ${line}` : ' *')).join('\n')}
 */
function ${name}() {
    return ${text.replace(/\n/g, '\n    ')};
}
/* simple-lint-enable max-len */
${end}`;

    const path = `${lib}/${instrumentName}.js`;
    const module = readFileSync(path, 'utf-8');
    const [ixStart, ixEnd] = [module.indexOf(start), module.indexOf(end)];
    if (ixStart === -1 || ixEnd === -1) {
        throw new Error(`${path} has no "${start}" and "${end}"`);
    }
    const spliced = module.slice(0, ixStart) + block + module.slice(ixEnd + end.length);
    writeFileSync(path, spliced);
    return spliced.length;
}
