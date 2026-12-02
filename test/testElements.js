// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {buttonElements, elementsText, findElements, linkElements, renderElements} from '../static/app/elements.js';
import {JSDOM} from 'jsdom/lib/api.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


test('renderElements', () => {
    const {window} = new JSDOM('<!DOCTYPE html><html><body><p>Old</p></body></html>');
    const {document} = window;
    const clicks = [];
    renderElements(document.body, [
        {'html': 'h1', 'attr': {'class': 'title', 'hidden': null}, 'elem': {'text': 'Title'}},
        null,
        [
            {'html': 'p', 'elem': [{'text': 'One '}, {'html': 'b', 'elem': {'text': 'two'}}, null]},
            {'svg': 'svg', 'attr': {'viewBox': '0 0 1 1'}, 'elem': {'svg': 'path', 'attr': {'d': 'M0,0'}}}
        ],
        {'html': 'button', 'attr': {'id': 'button'}, 'on': {'click': (event) => clicks.push(event.type)}}
    ]);
    assert.equal(
        document.body.innerHTML,
        '<h1 class="title">Title</h1><p>One <b>two</b></p><svg viewBox="0 0 1 1"><path d="M0,0"></path></svg><button id="button"></button>'
    );
    assert.equal(document.querySelector('svg').namespaceURI, 'http://www.w3.org/2000/svg');
    assert.equal(document.querySelector('path').namespaceURI, 'http://www.w3.org/2000/svg');
    document.getElementById('button').click();
    assert.deepEqual(clicks, ['click']);

    // The element models replace the element's children - null renders nothing
    renderElements(document.body, null);
    assert.equal(document.body.innerHTML, '');
});


test('buttonElements', () => {
    const onClick = () => null;
    assert.equal(onClick(), null);
    assert.deepEqual(buttonElements('Play', 'button', onClick), {
        'html': 'button', 'attr': {'type': 'button', 'class': 'button'}, 'elem': {'text': 'Play'}, 'on': {'click': onClick}
    });
    assert.deepEqual(buttonElements('Play', 'button', onClick, {'id': 'play'}).attr, {'type': 'button', 'class': 'button', 'id': 'play'});
    assert.deepEqual(linkElements('More', 'button', '#view=album'), {
        'html': 'a', 'attr': {'class': 'button', 'href': '#view=album'}, 'elem': {'text': 'More'}
    });
    assert.deepEqual(linkElements('More', 'button', '#', {'target': '_blank'}).attr, {'class': 'button', 'href': '#', 'target': '_blank'});
});


test('findElements', () => {
    const elements = [
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
            {'html': 'p', 'attr': {'class': 'text'}, 'elem': {'text': 'One'}},
            null,
            {'html': 'p', 'elem': [{'text': 'Two'}, {'html': 'b', 'attr': {'class': 'text'}, 'elem': {'text': ' three'}}]}
        ]},
        {'html': 'p', 'attr': {'class': 'text'}}
    ];
    assert.deepEqual(findElements(elements, 'class', 'text').map((element) => element.html), ['p', 'b', 'p']);
    assert.deepEqual(findElements(elements, 'class', 'row').length, 1);
    assert.deepEqual(findElements(elements, 'id', 'none'), []);
    assert.deepEqual(findElements(null, 'class', 'text'), []);
    assert.equal(elementsText(elements), 'OneTwo three');
    assert.equal(elementsText(null), '');
});
