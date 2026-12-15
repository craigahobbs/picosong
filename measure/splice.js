// Splice an instrument's generated data into its module (lib/instruments/<name>.js) - an instrument's module is written
// by hand (what it is, and its settings), but for its data: a function, between the markers "// <generated xData>" and
// "// </generated xData>", that returns its measurements. A pipeline writes the data as it's documented and exported -
// a documentation comment, and "export const xData = <value>;" - and this replaces the module's function with it.
import {readFileSync, writeFileSync} from 'node:fs';


/**
 * Splice generated data into an instrument's module
 *
 * @param {string} instrumentName - The instrument's module's name (e.g. "piano" - lib/instruments/piano.js)
 * @param {string} text - The generated JavaScript - it ends with the data's documentation comment and its
 *     "export const <name> = <value>;" (anything before them - a license, a module comment - is left out)
 * @returns {number} The module's length
 */
export function spliceData(instrumentName, text) {
    const match = text.match(/(\/\*\*\n(?: \*.*\n)*? \*\/\n)export const (\w+) = ([\s\S]*?);\s*$/);
    if (match === null) {
        throw new Error(`The "${instrumentName}" data has no documented "export const"`);
    }
    const [, doc, dataName, value] = match;
    const block = `// <generated ${dataName}>
/* simple-lint-disable max-len */
${doc.replace(/^ \* @type \{/m, ' * @returns {')}function ${dataName}() {
    return ${value.replace(/\n/g, '\n    ')};
}
/* simple-lint-enable max-len */
// </generated ${dataName}>`;

    const path = new URL(`../lib/instruments/${instrumentName}.js`, import.meta.url);
    const module = readFileSync(path, 'utf-8');
    const [start, end] = [`// <generated ${dataName}>`, `// </generated ${dataName}>`];
    const [ixStart, ixEnd] = [module.indexOf(start), module.indexOf(end)];
    if (ixStart === -1 || ixEnd === -1) {
        throw new Error(`${path.pathname} has no "${start}" and "${end}"`);
    }
    const spliced = module.slice(0, ixStart) + block + module.slice(ixEnd + end.length);
    writeFileSync(path, spliced);
    return spliced.length;
}
