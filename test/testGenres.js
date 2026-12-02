// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Genres, genreTypes, validateGenres} from '../static/app/genres.js';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import test from 'node:test';


// The styles' data
const stylesData = JSON.parse(readFileSync(new URL('../static/data/styles.json', import.meta.url), 'utf-8'));


// Create valid styles' data - a family of two styles, one with drums and one without
function testStyles() {
    const style = {
        'id': 'march',
        'family': 'band',
        'title': 'March',
        'summary': 'A march',
        'bpm': [100, 120],
        'beats': 2,
        'steps': 2,
        'seconds': [150, 195],
        'voices': ['tuba', 'drums'],
        'alternates': ['trumpet'],
        'drums': [[['kick'], []], [['snare'], ['snare']]],
        'harmony': 'The harmony',
        'form': 'The form',
        'parts': 'The parts',
        'groove': 'The groove.',
        'twists': 'The twists'
    };
    return {
        'families': [{'id': 'band', 'title': 'Band', 'guide': 'Bands march.'}],
        'styles': [style, {...style, 'id': 'hymn', 'title': 'Hymn', 'voices': ['pipeOrgan'], 'alternates': [], 'drums': null}]
    };
}


test('genreTypes', () => {
    assert.deepEqual(Object.keys(genreTypes), ['Family', 'Style', 'StyleDrumBeat', 'StyleDrumStep']);
});


test('validateGenres, the styles', () => {
    // The styles' data is valid
    assert.deepEqual(validateGenres(stylesData), []);
    assert.equal(stylesData.families.length, 14);
    assert.equal(stylesData.styles.length, 128);

    // The styles, by ID
    const genres = new Genres(stylesData);
    assert.equal(genres.families, stylesData.families);
    assert.equal(genres.styles, stylesData.styles);
    for (const style of stylesData.styles) {
        assert.equal(genres.style(style.id), style);
    }

    // There's no such style
    assert.equal(genres.style('unknown'), null);
    assert.equal(genres.style('toString'), null);
});


test('validateGenres', () => {
    assert.deepEqual(validateGenres(testStyles()), []);

    // What isn't the styles' data
    const notStyles = ['The styles are not an object of "families" and "styles"'];
    assert.deepEqual(validateGenres(null), notStyles);
    assert.deepEqual(validateGenres('styles'), notStyles);
    assert.deepEqual(validateGenres({'families': []}), notStyles);
    assert.deepEqual(validateGenres({'families': {}, 'styles': []}), notStyles);

    // Families that aren't valid - a family that isn't one, a family that isn't the only one of its ID, and a family
    // that has no styles
    let data = testStyles();
    data.families.push(
        {'id': 'band', 'title': 'Band', 'guide': 'Again.'},
        {'id': 'solo'},
        {'id': 'choir', 'title': 'Choir', 'guide': 'Sing.'}
    );
    assert.deepEqual(validateGenres(data), [
        'The family "band" is not the only one of its ID',
        'A family is not valid: Required member "title" missing',
        'The family "choir" has no styles'
    ]);

    // Styles that aren't valid
    data = testStyles();
    const [march, hymn] = data.styles;
    data.styles.push(
        {'id': 'waltz'},
        {...march},
        {...hymn, 'id': 'chant', 'family': 'choir', 'bpm': [80, 80], 'seconds': [180, 120], 'voices': ['choir', 'kazoo']},
        {...march, 'id': 'polka', 'voices': ['tuba']},
        {...hymn, 'id': 'anthem', 'alternates': ['drums']},
        {...march, 'id': 'jig', 'drums': [[['kick'], []]]},
        {...march, 'id': 'reel', 'drums': [[['kick'], []], [['gong', 'snare', 'gong']]]}
    );
    assert.deepEqual(validateGenres(data), [
        'A style is not valid: Required member "family" missing',
        'The style "march" is not the only one of its ID',
        'The style "chant" has the unknown family "choir"',
        'The style "chant" has tempos that are not in order',
        'The style "chant" has lengths that are not in order',
        'The style "chant" has the unknown instrument "kazoo"',
        'The style "polka" has a drum bar but no drums',
        'The style "anthem" has drums but no drum bar',
        'The style "jig" has a drum bar that is not 2 beats of 2 steps',
        'The style "reel" has a drum bar that is not 2 beats of 2 steps',
        'The style "reel" has the unknown drum sound "gong"'
    ]);
});


test('Genres.styleTypeLines', () => {
    // The styles are the "SongStyle" type's values, in order
    const lines = new Genres(stylesData).styleTypeLines();
    assert.deepEqual(lines.slice(0, 4), [
        "# A song's style - a genre or a sub-genre that the jukebox has a guide for",
        'enum SongStyle',
        '    rockAndRoll',
        '    classicRock'
    ]);
    assert.deepEqual(lines.slice(2), stylesData.styles.map((style) => `    ${style.id}`));
    assert.deepEqual(new Genres(testStyles()).styleTypeLines().slice(2), ['    march', '    hymn']);
});


test('Genres.index', () => {
    // The styles' index - a line for each family
    const index = new Genres(stylesData).index();
    assert.equal(index.length, 14);
    assert.equal(index[0].startsWith('- Rock: rockAndRoll (140-184, 4x3, 2:00-2:30), classicRock (96-140, 4x2, 3:00-4:00), '), true);
    assert.equal(
        index[1],
        '- Metal: heavyMetal (110-170, 4x4, 3:15-4:30), thrashMetal (160-220, 4x4, 3:00-4:15), doomMetal (44-76, 4x2, 3:30-5:00), ' +
            'powerMetal (140-200, 4x4, 3:15-4:30)'
    );
    assert.equal(
        index[13],
        '- Other Styles: newAge (56-92, 4x2, 3:30-4:30), holiday (88-150, 4x2, 2:15-3:00), childrens (96-140, 4x2, 1:15-2:00)'
    );
    assert.deepEqual(
        new Genres(testStyles()).index(), ['- Band: march (100-120, 2x2, 2:30-3:15), hymn (100-120, 2x2, 2:30-3:15)']
    );
});


test('Genres.guide', () => {
    // A style's guide - its family's guide, what it is, its harmony, form, instruments, and groove, and its alternatives
    const genres = new Genres(stylesData);
    let guide = genres.guide('folkRock');
    assert.equal(guide.length, 12);
    assert.equal(guide[0], '# The style: Folk Rock');
    assert.equal(guide[1], '');
    assert.equal(guide[2].startsWith('Rock is guitars, bass, and drums, played loud, simple, and together.'), true);
    assert.equal(
        guide[4],
        'Folk Rock: strummed acoustic guitars and a jangling lead over a steady rock rhythm section. ' +
            'Its tempo is 92 to 132 beats per minute, and a bar is 4 beats of 2 steps. A song is typically 2:30 to 3:30 long.'
    );
    assert.equal(guide[6].startsWith('- Harmony: Open-string guitar keys (G, D, A, E, C) and plain chords'), true);
    assert.equal(guide[7].startsWith("- Form (the sections' bars are in parentheses): Intro (4) on the strummed guitar, "), true);
    assert.equal(guide[8].startsWith('- Instruments: The acoustic guitar strums full chords on every eighth note'), true);
    assert.equal(
        guide[9],
        '- Typical voices: acousticGuitar, electricGuitar, bass, drums. Alternatives: harmonica, mandolin, organ, violin, banjo.'
    );
    assert.equal(
        guide[10],
        '- Groove: An easy, steady backbeat, with a tambourine on 2 and 4 or on every beat. A drum bar of 4 beats ' +
            'of 2 steps: [[["kick","tambourine"],["hihat"]],[["snare","tambourine"],["hihat"]],[["kick","tambourine"],["kick","hihat"]],' +
            '[["snare","tambourine"],["hihat"]]]'
    );
    assert.equal(guide[11].startsWith('- To stand out: Start with the acoustic guitar alone and add a voice each section.'), true);

    // A style with no drums has no drum bar
    guide = genres.guide('ragtime');
    assert.equal(guide[10], '- Groove: No drums - the left hand keeps the beat. Play it steadily, not fast.');

    // The guide of a style of the test styles
    assert.deepEqual(new Genres(testStyles()).guide('march'), [
        '# The style: March',
        '',
        'Bands march.',
        '',
        'March: A march. Its tempo is 100 to 120 beats per minute, and a bar is 2 beats of 2 steps. A song is typically 2:30 to 3:15 long.',
        '',
        '- Harmony: The harmony',
        "- Form (the sections' bars are in parentheses): The form",
        '- Instruments: The parts',
        '- Typical voices: tuba, drums. Alternatives: trumpet.',
        '- Groove: The groove. A drum bar of 2 beats of 2 steps: [[["kick"],[]],[["snare"],["snare"]]]',
        '- To stand out: The twists'
    ]);
});
