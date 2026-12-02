// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {albumSkill, artworkStep, repairs, replyBalance, replyError, replyParse, songSkill} from '../static/app/skill.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


test('songSkill, albumSkill, artworkStep', () => {
    // The skills' steps - each has its name, its title, and its instructions
    assert.deepEqual(songSkill.map((step) => step.name), ['concept', 'instruments', 'construction', 'writing']);
    assert.deepEqual(songSkill.map((step) => step.title), ['Concept', 'Instruments', 'Rough construction', 'Writing']);
    assert.deepEqual(albumSkill.map((step) => [step.name, step.title]), [
        ['concept', 'Album concept'], ['construction', 'Album construction']
    ]);
    assert.equal(artworkStep.title, 'Artwork');
    for (const step of [...songSkill, ...albumSkill, artworkStep]) {
        assert.deepEqual(Object.keys(step), ['name', 'title', 'instructions'], step.name);
        assert.equal(step.instructions.every((line) => typeof line === 'string' && line.length <= 125), true, step.name);
    }
});



test('replyError', () => {
    // A bracket that closes what the other kind of bracket opened, and a bracket that closes nothing - the error says
    // where, and what's before it
    assert.equal(
        replyError('{"sections": {"verse": {"bars": [[["C4"]], "drums": {}}}}'),
        'The reply is not JSON - at character 55, "}" closes the array "bars", which "[" opened. It follows: ' +
            '{"sections": {"verse": {"bars": [[["C4"]], "drums": {}}'
    );
    assert.equal(
        replyError('{"a": {"b": [1, 2}}'),
        'The reply is not JSON - at character 18, "}" closes the array "b", which "[" opened. It follows: {"a": {"b": [1, 2}'
    );
    assert.equal(replyError('{"a": [1]]}'), 'The reply is not JSON - at character 10, "]" closes the object, which "{" opened. It ' +
        'follows: {"a": [1]]');
    assert.equal(replyError('{"a": 1}}'), 'The reply is not JSON - at character 9, "}" closes nothing. It follows: {"a": 1}}');
    assert.equal(
        replyError(`{"a": "${'b'.repeat(80)}"}]`),
        `The reply is not JSON - at character 90, "]" closes nothing. It follows: ${'b'.repeat(58)}"}]`
    );

    // A bracket within a string isn't the reply's structure
    assert.equal(replyError('{"a": "}]", "b": "\\"]"}}'), 'The reply is not JSON - at character 24, "}" closes nothing. It follows: ' +
        '{"a": "}]", "b": "\\"]"}}');

    // The objects and the arrays that are never closed
    assert.equal(replyError('{"a": [1, 2'), 'The reply is not JSON - these 2 are never closed: the object, the array "a". Close each ' +
        'where it ends.');
    assert.equal(replyError('{"a": 1'), 'The reply is not JSON - this is never closed: the object. Close each where it ends.');
    const sections = Array.from({'length': 9}, (unused, ixSection) => `"section${ixSection}": {"bars": 1`);
    assert.equal(
        replyError(`{"sections": {${sections.join(', ')}}}`),
        'The reply is not JSON - these 9 are never closed: the object, the object "sections", the object "section0", the object ' +
            '"section1", the object "section2", the object "section3", the object "section4", the object "section5", and 1 more. ' +
            'Close each where it ends.'
    );

    // What the JSON parser says - and a reply that is JSON, but not an object
    assert.equal(replyError('{"a": [1, 2,]}').startsWith('The reply is not JSON - '), true);
    assert.equal(replyError('I cannot do that.').startsWith('The reply is not JSON - '), true);
    assert.equal(replyError('[1, 2]'), 'The reply is not a JSON object');
    assert.equal(replyError('"text"'), 'The reply is not a JSON object');
});


test('replyParse', () => {
    // A reply that's a JSON object
    assert.deepEqual(replyParse('{"a": {"b": "}"}}'), {'reply': {'a': {'b': '}'}}, 'text': '{"a": {"b": "}"}}', 'repairs': []});

    // A reply that has text around its JSON object
    assert.deepEqual(replyParse('```json\n{"a": 1}\n```'), {'reply': {'a': 1}, 'text': '{"a": 1}', 'repairs': ['text']});
    assert.deepEqual(replyParse('{"a": 1} Done.'), {'reply': {'a': 1}, 'text': '{"a": 1}', 'repairs': ['text']});
    assert.deepEqual(replyParse(' \n{"a": 1}\n'), {'reply': {'a': 1}, 'text': '{"a": 1}', 'repairs': []});

    // The closing braces that a reply left out - the braces of its strings aren't counted
    assert.deepEqual(replyParse('{"a": {"b": "{ \\" {"}'), {
        'reply': {'a': {'b': '{ " {'}}, 'text': '{"a": {"b": "{ \\" {"}', 'repairs': ['braces']
    });
    assert.deepEqual(replyParse('Here: {"a": {"b": {"c": 1}'), {
        'reply': {'a': {'b': {'c': 1}}}, 'text': '{"a": {"b": {"c": 1}', 'repairs': ['text', 'braces']
    });

    // A reply that has no JSON object, that isn't JSON, and that's cut off
    assert.deepEqual(replyParse('I cannot do that.'), {'reply': null, 'text': 'I cannot do that.', 'repairs': []});
    assert.deepEqual(replyParse('} {'), {'reply': null, 'text': '} {', 'repairs': []});
    assert.deepEqual(replyParse('The song: {title} - '), {'reply': null, 'text': '{title}', 'repairs': []});
    assert.deepEqual(replyParse('{"a": {"b": {"c": {"d": {"e": 1}'), {
        'reply': null, 'text': '{"a": {"b": {"c": {"d": {"e": 1}', 'repairs': []
    });

    // Brackets that don't match are balanced
    assert.deepEqual(replyParse('{"a": [[1, 2], "b": 3}'), {
        'reply': {'a': [[1, 2]], 'b': 3}, 'text': '{"a": [[1, 2], "b": 3}', 'repairs': ['brackets']
    });
    assert.deepEqual(replyParse('{"a": {"b": [1]], "c": {"d": 2}'), {
        'reply': {'a': {'b': [1], 'c': {'d': 2}}}, 'text': '{"a": {"b": [1]], "c": {"d": 2}', 'repairs': ['brackets', 'braces']
    });

    // Each repair has a title
    assert.deepEqual(Object.keys(repairs), ['text', 'brackets', 'braces']);
});


test('replyBalance', () => {
    // Brackets that match
    for (const text of ['{"a": [1, {"b": []}], "c": "]}"}', 'No brackets', '']) {
        assert.equal(replyBalance(text), text);
    }

    // "}" where arrays are open, in an object - the arrays are closed first: a key, the object's end, or the reply's end
    // follows
    assert.equal(replyBalance('{"a": {"b": [[1, 2], "c": 3}}'), '{"a": {"b": [[1, 2]], "c": 3}}');
    assert.equal(replyBalance('{"a": {"b": [[1, 2}}'), '{"a": {"b": [[1, 2]]}}');
    assert.equal(replyBalance('{"a": [[1, 2}'), '{"a": [[1, 2]]}');

    // "}" where an array is open, in an array - the "}" is left out: a value, or the array's end, follows
    assert.equal(replyBalance('{"a": [{"b": 1}}, {"b": 2}]}'), '{"a": [{"b": 1}, {"b": 2}]}');
    assert.equal(replyBalance('{"a": [{"b": 1}}, "c", "d"]}'), '{"a": [{"b": 1}, "c", "d"]}');
    assert.equal(replyBalance('{"a": [{"b": 1}}]}'), '{"a": [{"b": 1}]}');
    assert.equal(replyBalance('{"a": [{"b": 1}}, 2]}'), '{"a": [{"b": 1}, 2]}');

    // "]" where an object is open, in an object - the "]" is left out
    assert.equal(replyBalance('{"a": {"b": [1]], "c": 2}}'), '{"a": {"b": [1], "c": 2}}');
    assert.equal(replyBalance('{"a": {"b": [1]]}}'), '{"a": {"b": [1]}}');
    assert.equal(replyBalance('{"a": [{"b": [1]], "c": 2}]}'), '{"a": [{"b": [1], "c": 2}]}');

    // "]" where objects are open, in an array - the objects are closed first
    assert.equal(replyBalance('{"a": [[{"b": {"c": 1], [2]]}'), '{"a": [[{"b": {"c": 1}}], [2]]}');
    assert.equal(replyBalance('{"a": [[{"b": 1]]}'), '{"a": [[{"b": 1}]]}');

    // A closing bracket where nothing is open, or nothing that it closes, is left out
    assert.equal(replyBalance('{"a": 1}}'), '{"a": 1}');
    assert.equal(replyBalance('{"a": 1}]'), '{"a": 1}');
    assert.equal(replyBalance('{"a": 1], [2]}'), '{"a": 1, [2]}');
});

