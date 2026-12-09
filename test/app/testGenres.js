// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Genres} from '../../static/app/genres.js';
import {strict as assert} from 'node:assert';
import {stylesData} from './util.js';
import test from 'node:test';


test('Genres', () => {
    // The genres are the styles' data's (picosong's - its test validates it)
    const genres = new Genres(stylesData);
    assert.equal(genres.families, stylesData.families);
    assert.equal(genres.styles, stylesData.styles);
    assert.equal(genres.familiesById.jazz.title, 'Jazz');
});


test('Genres.family', () => {
    const genres = new Genres(stylesData);

    // A genre is its style's family - the longest style name that it has, as whole words - or the family that it names
    assert.equal(genres.family('Swing'), 'jazz');
    assert.equal(genres.family('Swing Jazz'), 'jazz');
    assert.equal(genres.family('Western Swing'), 'country');
    assert.equal(genres.family('Folk Rock'), 'rock');
    assert.equal(genres.family('Acoustic Grunge'), 'rock');
    assert.equal(genres.family('Lofi hip-hop'), 'hipHop');
    assert.equal(genres.family('R&B'), 'soul');
    assert.equal(genres.family('Jazz'), 'jazz');
    assert.equal(genres.family('Space Opera'), null);
    assert.equal(genres.family('Jazzy'), null);

    // A genre's family is found once
    assert.equal(genres.family('Space Opera'), null);
    assert.equal(genres.familyCache.size, 10);
});


test('Genres.albumGenres', () => {
    const genres = new Genres(stylesData);
    const songs = ['Space Opera', 'Swing', 'Hard Bop Blues', 'Jazz Waltz', 'Swing', 'Folk', 'Bebop'].map((genre) => ({genre}));
    assert.deepEqual(genres.albumGenres({songs}), [
        {'family': 'jazz', 'title': 'Jazz', 'genres': ['Swing', 'Jazz Waltz', 'Bebop']},
        {'family': 'blues', 'title': 'Blues', 'genres': ['Hard Bop Blues']},
        {'family': 'country', 'title': 'Country and Folk', 'genres': ['Folk']},
        {'family': null, 'title': null, 'genres': ['Space Opera']}
    ]);
    assert.deepEqual(genres.albumGenres({'songs': []}), []);
});
