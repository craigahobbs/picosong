// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {albumArtwork, artworkElements, artworkImage, artworkSVG, colorCSS, songArtwork} from '../../static/app/artwork.js';
import {testAlbum, testArtwork, testSong} from './util.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';
import {validateArtwork} from '../../lib/model.js';


test('albumArtwork', () => {
    // An album's artwork is its own
    const artwork = testArtwork();
    assert.equal(albumArtwork({...testAlbum('Album'), artwork}), artwork);

    // An album that has none has a record on a sleeve - its colors are from the album's title
    const record = albumArtwork(testAlbum('Album'));
    assert.deepEqual(validateArtwork(record), []);
    assert.equal(record.shapes.length, 7);
    assert.deepEqual(record.shapes[0], {'circle': {'color': {'red': 23, 'green': 25, 'blue': 30}, 'x': 50, 'y': 50, 'radius': 40}});
    assert.deepEqual(albumArtwork(testAlbum('Album')), record);
    const titles = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const backgrounds = new Set(titles.map((title) => JSON.stringify(albumArtwork(testAlbum(title)).background)));
    assert.equal(backgrounds.size, 6);
});


test('songArtwork', () => {
    // A song's artwork is its own, or its album's
    const artwork = testArtwork();
    const album = testAlbum('Album', 'One');
    assert.equal(songArtwork({...testSong('One'), artwork}, album), artwork);
    assert.deepEqual(songArtwork(album.songs[0], album), albumArtwork(album));
    assert.equal(songArtwork(album.songs[0], {...album, artwork}), artwork);
});


test('artworkElements', () => {
    assert.deepEqual(artworkElements(testArtwork(), 'artwork'), {
        'svg': 'svg',
        'attr': {'viewBox': '0 0 100 100', 'role': 'img', 'aria-label': 'Artwork', 'class': 'artwork'},
        'elem': [
            {'svg': 'rect', 'attr': {'x': '0', 'y': '0', 'width': '100', 'height': '100', 'fill': '#102040'}},
            {'svg': 'circle', 'attr': {'fill': '#ffcc00', 'fill-opacity': '1', 'cx': '50', 'cy': '40', 'r': '20'}},
            {'svg': 'rect', 'attr': {'fill': '#204060', 'fill-opacity': '0.5', 'x': '0', 'y': '60', 'width': '100', 'height': '40'}},
            {'svg': 'line', 'attr': {
                'x1': '0', 'y1': '60', 'x2': '100', 'y2': '60', 'stroke': '#ffffff', 'stroke-width': '2', 'stroke-linecap': 'round',
                'stroke-opacity': '1'
            }},
            {'svg': 'polygon', 'attr': {'fill': '#806040', 'fill-opacity': '1', 'points': '10 90 30 50 50 90'}}
        ]
    });
    assert.equal(artworkElements(testArtwork()).attr.class, null);
});


test('artworkSVG', () => {
    assert.equal(
        artworkSVG({'background': {'red': 0, 'green': 0, 'blue': 0}, 'shapes': [
            {'circle': {'color': {'red': 255, 'green': 255, 'blue': 255}, 'x': 50, 'y': 50, 'radius': 10}}
        ]}),
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512">' +
            '<rect x="0" y="0" width="100" height="100" fill="#000000"/>' +
            '<circle fill="#ffffff" fill-opacity="1" cx="50" cy="50" r="10"/></svg>'
    );
});


test('artworkImage', async () => {
    // A mock window - an image loads (or doesn't), and a canvas draws it
    const mockWindow = (canLoad, hasContext) => {
        const calls = [];
        const window = {
            calls,
            'Image': class {
                // eslint-disable-next-line accessor-pairs
                set src(value) {
                    calls.push(['src', value.slice(0, 60)]);
                    queueMicrotask(() => (canLoad ? this.onload() : this.onerror()));
                }
            },
            'document': {
                'createElement': (tagName) => ({
                    tagName,
                    'getContext': (type) => (
                        hasContext ? {'drawImage': (image, ...args) => calls.push(['drawImage', type, ...args])} : null
                    ),
                    toDataURL(type) {
                        calls.push(['toDataURL', this.width, this.height, type]);
                        return 'data:image/png;base64,AAAA';
                    }
                })
            }
        };
        return window;
    };

    // The artwork's image is a PNG
    const window = mockWindow(true, true);
    assert.equal(await artworkImage(window, testArtwork()), 'data:image/png;base64,AAAA');
    assert.deepEqual(window.calls, [
        ['src', 'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A'],
        ['drawImage', '2d', 0, 0, 512, 512],
        ['toDataURL', 512, 512, 'image/png']
    ]);

    // The image can't be made
    assert.equal(await artworkImage(mockWindow(false, true), testArtwork()), null);
    assert.equal(await artworkImage(mockWindow(true, false), testArtwork()), null);
});


test('colorCSS', () => {
    assert.equal(colorCSS({'red': 30, 'green': 144, 'blue': 255}), '#1e90ff');
    assert.equal(colorCSS({'red': 0, 'green': 5, 'blue': 255}), '#0005ff');
});
