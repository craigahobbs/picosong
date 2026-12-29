// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {execPath} from 'node:process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';


const projectRoot = fileURLToPath(new URL('../..', import.meta.url));


/**
 * Get a project's file's text
 *
 * @param {string} path - The file's path, in the project
 * @returns {string}
 */
export const projectText = (path) => readFileSync(join(projectRoot, path), 'utf-8');


/**
 * Create a temporary directory that's removed after a test
 *
 * @param {Object} context - The test's context
 * @returns {string} The directory's path
 */
export function testDirectory(context) {
    const directory = mkdtempSync(join(tmpdir(), 'picosong-tools-'));
    context.after(() => rmSync(directory, {'recursive': true}));
    return directory;
}


/**
 * Run a tool's command line
 *
 * @param {string} name - The tool's file's name
 * @param {...string} args - Its arguments
 * @returns {Object} Its "status", and what it printed - "stdout" and "stderr"
 */
export function runTool(name, ...args) {
    const {status, stdout, stderr} = spawnSync(execPath, [join(projectRoot, 'tools', name), ...args], {'encoding': 'utf-8'});
    return {status, stdout, stderr};
}
