// The measuring scripts' command lines, and where their files are. A script's work is its "main" function, which is given
// its arguments and its context - so that a test runs it as its command line does, in a folder of its own - and its last
// line runs it, if it's the script that node was given: runScript(import.meta, main);

import {argv, env, execPath} from 'node:process';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';


/** The measuring folders, and the library's instruments' modules */
export const measureRoot = new URL('.', import.meta.url).pathname.replace(/\/$/, '');
export const instrumentsRoot = new URL('../lib/instruments', import.meta.url).pathname;

const run = promisify(execFile);

/**
 * A script's context
 *
 * @param {Object} context - What's not the command line's:
 *     - "root" - the measuring folders' directory (MEASURE_ROOT, if it's set - see runMeasure)
 *     - "lib" - the instruments' modules' directory
 *     - "env" - the environment
 *     - "log" - the function that prints a line
 *     - "run" - the function that runs a program, given its path, its arguments, and its options (execFile's) - a promise of what
 *       it prints ("stdout"), which has its process ("child")
 *     - "fetch" - the function that gets a URL
 * @returns {Object}
 */
export const scriptContext = (context = {}) => (
    {'root': env.MEASURE_ROOT ?? measureRoot, 'lib': instrumentsRoot, env, 'log': console.log, run, 'fetch': globalThis.fetch, ...context}
);

/**
 * Run a measuring script in a process of its own, in a context's measuring folders - so that several are run together
 *
 * @param {Object} context - The script's context
 * @param {string} path - The script's path, in measure/
 * @param {string[]} args - The script's arguments
 * @returns {Promise<Object>} What it prints ("stdout")
 */
export const runMeasure = ({root, env: variables, run: runProgram}, path, ...args) => (
    runProgram(execPath, [`${measureRoot}/${path}`, ...args], {'env': {...variables, 'MEASURE_ROOT': root}})
);

/** Run a script's main function with its command line's arguments, if the script is the one that node was given */
export const runScript = (meta, main) => (meta.main ? main(argv.slice(2)) : null);
