// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {originals, originalsText, testAlbum, testSong} from './util.js';
import {main as skillMain, skillModule} from '../tools/skill.js';
import {strict as assert} from 'node:assert';
import {execPath} from 'node:process';
import {fileURLToPath} from 'node:url';
import {guideText} from '../tools/site.js';
import {join} from 'node:path';
import {songMarkdownString} from '../lib/songMarkdownString.js';
import {songTypes} from '../lib/model.js';
import {main as songmdMain} from '../tools/songmd.js';
import {spawnSync} from 'node:child_process';
import test from 'node:test';
import {tmpdir} from 'node:os';


const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const projectText = (path) => readFileSync(join(projectRoot, path), 'utf-8');


// Create a temporary directory that's removed after a test
function testDirectory(context) {
    const directory = mkdtempSync(join(tmpdir(), 'picosong-tools-'));
    context.after(() => rmSync(directory, {'recursive': true}));
    return directory;
}


// Run a tool's command line
function runTool(name, ...args) {
    const {status, stdout, stderr} = spawnSync(execPath, [join(projectRoot, 'tools', name), ...args], {'encoding': 'utf-8'});
    return {status, stdout, stderr};
}


// Run the converter's main function
function convert(...args) {
    const output = {'stdout': '', 'stderr': ''};
    const stream = (name) => ({'write': (text) => {
        output[name] += text;
    }});
    const status = songmdMain(args, {'stdout': stream('stdout'), 'stderr': stream('stderr')});
    return {status, ...output};
}


//
// tools/site.js
//


test('site', (context) => {
    const directory = testDirectory(context);
    assert.deepEqual(runTool('site.js', join(directory, 'site')), {'status': 0, 'stdout': '', 'stderr': ''});
    assert.deepEqual(JSON.parse(readFileSync(join(directory, 'site/model/model.json'), 'utf-8')), songTypes);

    // The guide is the skill's sections, in the guide's order
    const guide = readFileSync(join(directory, 'site/song-markdown/README.md'), 'utf-8');
    assert.equal(guide, guideText(projectText('SKILL.md')));
    assert.deepEqual(guide.replace(/^```.*\n[^]*?^```$/gm, '').match(/^#{1,2} .*$/gm), [
        '# Song Markdown', '## The song file', '## How a song plays', '## An example song', '## An album', '## The artwork',
        '## The instruments', '## The drums', '## The models'
    ]);
    assert.ok(guide.endsWith('\n- [All of the models\' types](../model/)\n'));
});


test('site, no directory', () => {
    const {status, stdout, stderr} = runTool('site.js');
    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.match(stderr, /Error: usage: node tools\/site\.js <directory>/);
});


test('guideText', () => {
    const skillText = `# The song file

The introduction

\`\`\`
# A song in a code block
\`\`\`

## How a song plays

It plays

### In detail

Its detail

## An example song

\`\`\` json
{}
\`\`\`

## An album

## The artwork
## The instruments
## The drums

The drums

# Another chapter

Not the guide's
`;

    // A section is up to the next heading of its level (but not one in a code block), and a code block with no language
    // is Markdown
    const text = guideText(skillText);
    assert.equal(text.slice(text.indexOf('## The song file'), text.indexOf('## The models')), `## The song file

The introduction

\`\`\` markdown
# A song in a code block
\`\`\`

## How a song plays

It plays

### In detail

Its detail

## An example song

\`\`\` json
{}
\`\`\`

## An album

## The artwork

## The instruments

## The drums

The drums

`);
    assert.throws(() => guideText('# The song file\n'), new Error('SKILL.md has no section "## How a song plays"'));
});


//
// tools/skill.js
//


test('skill', (context) => {
    // The project's module is its skill's file's - the command line, with a copy that has another text
    const directory = testDirectory(context);
    mkdirSync(join(directory, 'lib'));
    const [skillPath, modulePath] = [join(directory, 'SKILL.md'), join(directory, 'lib/skill.js')];
    writeFileSync(skillPath, projectText('SKILL.md'));
    const [before, after] = projectText('lib/skill.js').split(/(?<=\/\/ <generated skillLines>\n)[^]*(?=\/\/ <\/generated)/);
    writeFileSync(modulePath, before + after);
    assert.deepEqual(runTool('skill.js', directory), {'status': 0, 'stdout': '', 'stderr': ''});
    assert.equal(readFileSync(modulePath, 'utf-8'), projectText('lib/skill.js'));

    // It's written again when the skill changes
    writeFileSync(skillPath, `${projectText('SKILL.md')}\nAnother line\n`);
    skillMain([directory]);
    assert.ok(readFileSync(modulePath, 'utf-8').includes(',\n        \'Another line\'\n    ];\n'));
});


test('skill, its lines\' strings', () => {
    const module = 'before\n// <generated skillLines>\nold\n// </generated skillLines>\nafter\n';
    const file = '---\nname: x\n---\n\nPlain\nIt\'s\nIt\'s "quoted"\nA \\ backslash\n';
    assert.equal(skillModule(file, module), `before
// <generated skillLines>
/* simple-lint-disable max-len */
function skillLines() {
    return [
        'Plain',
        "It's",
        'It\\'s "quoted"',
        'A \\\\ backslash'
    ];
}
/* simple-lint-enable max-len */
// </generated skillLines>
after
`);
});


test('skill, errors', () => {
    const module = '// <generated skillLines>\n// </generated skillLines>\n';
    for (const file of ['Text\n', '---\nname: x\n', '---\nname: x\n---\nText\n']) {
        assert.throws(() => skillModule(file, module), new Error('SKILL.md has no front matter'));
    }
    const markers = new Error('lib/skill.js has no "// <generated skillLines>" and "// </generated skillLines>"');
    assert.throws(() => skillModule('---\n---\n\nText\n', '// <generated skillLines>\n'), markers);
    assert.throws(() => skillModule('---\n---\n\nText\n', '// </generated skillLines>\n'), markers);
});


//
// tools/songmd.js
//


test('songmd', (context) => {
    const directory = testDirectory(context);
    const [songPath, albumPath, markdownPath] = ['song.json', 'album.json', 'song.md'].map((name) => join(directory, name));

    // A song, from JSON to Song Markdown, and back
    const song = testSong('The Song');
    writeFileSync(songPath, JSON.stringify(song));
    assert.deepEqual(convert(songPath), {'status': 0, 'stdout': songMarkdownString(song), 'stderr': ''});
    assert.deepEqual(convert(songPath, markdownPath), {'status': 0, 'stdout': '', 'stderr': ''});
    assert.equal(readFileSync(markdownPath, 'utf-8'), songMarkdownString(song));
    const {status, stdout, stderr} = runTool('songmd.js', markdownPath);
    assert.deepEqual({status, stderr}, {'status': 0, 'stderr': ''});
    assert.deepEqual(JSON.parse(stdout), song);

    // An album
    writeFileSync(albumPath, JSON.stringify(testAlbum('The Album', 'One', 'Two')));
    writeFileSync(markdownPath, convert(albumPath).stdout);
    assert.deepEqual(JSON.parse(convert(markdownPath).stdout), testAlbum('The Album', 'One', 'Two'));
    writeFileSync(markdownPath, originalsText);
    assert.deepEqual(JSON.parse(convert(markdownPath).stdout), originals);

    // A song in a chat's answer - in its code block
    writeFileSync(markdownPath, `Here's the song:\n\n\`\`\`\n${songMarkdownString(song)}\`\`\`\n\nEnjoy!\n`);
    assert.deepEqual(JSON.parse(convert(markdownPath).stdout), song);
});


test('songmd, errors', (context) => {
    const directory = testDirectory(context);
    assert.deepEqual(convert(), {'status': 2, 'stdout': '', 'stderr': 'usage: node tools/songmd.js <song.md|song.json> [<out>]\n'});
    assert.equal(runTool('songmd.js').status, 2);

    // A song with errors prints them, each with its line, and writes nothing
    const [songPath, outPath] = ['song.md', 'song.json'].map((name) => join(directory, name));
    writeFileSync(songPath, songMarkdownString(testSong('The Song')).replace('electricPiano', 'kazoo'));
    const {status, stdout, stderr} = convert(songPath, outPath);
    assert.deepEqual({status, stdout}, {'status': 1, 'stdout': ''});
    assert.match(stderr, /^Line \d+: .*kazoo.*\n$/);
    assert.throws(() => readFileSync(outPath), {'code': 'ENOENT'});

    // A text that has no song
    writeFileSync(songPath, 'There is no song here\n');
    assert.equal(convert(songPath).status, 1);
    assert.match(convert(songPath).stderr, /^Line 1: /);
});
