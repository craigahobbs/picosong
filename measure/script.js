// The measuring scripts' command lines, and where their files are. A script's work is its "main" function, which is given
// its arguments and its context - so that a test runs it as its command line does, in a folder of its own - and its last
// line runs it, if it's the script that node was given: runScript(import.meta, main);

/** The measuring folders, and the library's instruments' modules */
export const measureRoot = new URL('.', import.meta.url).pathname.replace(/\/$/, '');
export const instrumentsRoot = new URL('../lib/instruments', import.meta.url).pathname;

/**
 * A script's context
 *
 * @param {Object} context - What's not the command line's:
 *     - "root" - the measuring folders' directory
 *     - "lib" - the instruments' modules' directory
 *     - "env" - the environment
 *     - "log" - the function that prints a line
 *     - "exit" - the function that ends the process, given its exit code
 * @returns {Object}
 */
export const scriptContext = (context = {}) => (
    {'root': measureRoot, 'lib': instrumentsRoot, 'env': process.env, 'log': console.log, 'exit': process.exit, ...context}
);

/** Run a script's main function with its command line's arguments, if the script is the one that node was given */
export const runScript = (meta, main) => (meta.main ? main(process.argv.slice(2)) : null);
