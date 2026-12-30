// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {drums, instrumentsByName} from '../lib/music.js';
import {familyGuide, styleGuide, stylesNamed} from '../lib/styles.js';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {schemaParse} from 'bare-script/lib/include.js';
import test from 'node:test';
import {typeError} from '../lib/model.js';


// The styles' data
const stylesData = JSON.parse(readFileSync(new URL('../styles.json', import.meta.url), 'utf-8'));


// The genre models, defined with Schema Markdown - a genre family ("Family"), and a style ("Style") - a genre or a
// sub-genre. The styles' data ("styles.json") is validated with them.
const styleTypes = schemaParse(`\
# A genre family - what its styles share
struct Family

    # The family's ID
    string(len > 0) id

    # The family's title
    string(len > 0) title

    # The family's guide - how its music is made
    string(len > 0) guide

# A style - a genre or a sub-genre
struct Style

    # The style's ID
    string(len > 0) id

    # The ID of the style's family
    string(len > 0) family

    # The style's title
    string(len > 0) title

    # The style, in a phrase
    string(len > 0, len <= 125) summary

    # The slowest and the fastest tempos, in beats per minute
    int(>= 40, <= 240)[len == 2] bpm

    # The number of beats in a bar
    int(>= 2, <= 7) beats

    # The number of steps in a beat
    int(>= 1, <= 6) steps

    # The shortest and the longest typical lengths of a song, in seconds
    int(>= 30, <= 600)[len == 2] seconds

    # The typical voices' instruments - "drums" is a drum voice
    string(len > 0)[len > 0] voices

    # The instruments that are alternatives to the typical voices'
    string(len > 0)[] alternates

    # A bar of the drum voice - its "beats" beats, each of its "steps" steps, each the drum sounds that are hit at
    # the step (see the "Drum" enumeration) - null if the style has no drums
    StyleDrumBeat[nullable] drums

    # The style's keys, chords, and chord progressions
    string(len > 0) harmony

    # The style's form - its sections, their lengths in bars, and their order
    string(len > 0) form

    # The instruments' parts
    string(len > 0) parts

    # The groove - the rhythm, and what the drums play
    string(len > 0) groove

    # The alternatives that make a song stand out
    string(len > 0) twists

# A beat of a style's drum bar - its steps
typedef StyleDrumStep[] StyleDrumBeat

# A step of a style's drum bar - the drum sounds that are hit at the step
typedef string(len > 0)[] StyleDrumStep
`);


// Validate the styles' data - returns its error messages. It's valid if its families are "Family" models, each with an
// ID of its own and a style, and its styles are "Style" models, each with an ID of its own - a style is one of a
// family's, its tempos are in order, its voices are instruments (or the drums), and its drum bar (it has one if it has
// drums) is a bar of its meter, of drum sounds.
function validateStyles(data) {
    if (data === null || typeof data !== 'object' || !Array.isArray(data.families) || !Array.isArray(data.styles)) {
        return ['The styles are not an object of "families" and "styles"'];
    }
    const errors = [];

    // The families
    const familyStyles = {};
    for (const family of data.families) {
        const familyError = typeError(styleTypes, 'Family', family);
        if (familyError !== null) {
            errors.push(`A family is not valid: ${familyError}`);
        } else if (Object.hasOwn(familyStyles, family.id)) {
            errors.push(`The family "${family.id}" is not the only one of its ID`);
        } else {
            familyStyles[family.id] = 0;
        }
    }

    // The styles
    const styleIds = new Set();
    for (const style of data.styles) {
        const styleError = typeError(styleTypes, 'Style', style);
        if (styleError !== null) {
            errors.push(`A style is not valid: ${styleError}`);
            continue;
        }
        const title = `The style "${style.id}"`;
        if (styleIds.has(style.id)) {
            errors.push(`${title} is not the only one of its ID`);
        }
        styleIds.add(style.id);
        if (!Object.hasOwn(familyStyles, style.family)) {
            errors.push(`${title} has the unknown family "${style.family}"`);
        } else {
            familyStyles[style.family] += 1;
        }
        if (style.bpm[0] >= style.bpm[1]) {
            errors.push(`${title} has tempos that are not in order`);
        }
        if (style.seconds[0] >= style.seconds[1]) {
            errors.push(`${title} has lengths that are not in order`);
        }

        // The voices are instruments, or the drums
        const voices = [...style.voices, ...style.alternates];
        for (const voice of voices) {
            if (voice !== 'drums' && !Object.hasOwn(instrumentsByName, voice)) {
                errors.push(`${title} has the unknown instrument "${voice}"`);
            }
        }

        // The drum bar is a bar of the style's meter, of drum sounds - a style has one if it has drums
        if ((style.drums !== null) !== voices.includes('drums')) {
            errors.push(`${title} has ${style.drums !== null ? 'a drum bar but no drums' : 'drums but no drum bar'}`);
        }
        if (style.drums !== null) {
            if (style.drums.length !== style.beats || style.drums.some((beat) => beat.length !== style.steps)) {
                errors.push(`${title} has a drum bar that is not ${style.beats} beats of ${style.steps} steps`);
            }
            for (const drumName of new Set(style.drums.flat(2))) {
                if (!Object.hasOwn(drums, drumName)) {
                    errors.push(`${title} has the unknown drum sound "${drumName}"`);
                }
            }
        }
    }

    // Every family has a style
    for (const [familyId, styleCount] of Object.entries(familyStyles)) {
        if (!styleCount) {
            errors.push(`The family "${familyId}" has no styles`);
        }
    }
    return errors;
}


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


test('styleTypes', () => {
    assert.deepEqual(Object.keys(styleTypes), ['Family', 'Style', 'StyleDrumBeat', 'StyleDrumStep']);
});


test('validateStyles, the styles', () => {
    // The styles' data is valid
    assert.deepEqual(validateStyles(stylesData), []);
    assert.equal(stylesData.families.length, 14);
    assert.equal(stylesData.styles.length, 128);
});


test('validateStyles', () => {
    assert.deepEqual(validateStyles(testStyles()), []);

    // What isn't the styles' data
    const notStyles = ['The styles are not an object of "families" and "styles"'];
    assert.deepEqual(validateStyles(null), notStyles);
    assert.deepEqual(validateStyles('styles'), notStyles);
    assert.deepEqual(validateStyles({'families': []}), notStyles);
    assert.deepEqual(validateStyles({'families': {}, 'styles': []}), notStyles);

    // Families that aren't valid - a family that isn't one, a family that isn't the only one of its ID, and a family
    // that has no styles
    let data = testStyles();
    data.families.push(
        {'id': 'band', 'title': 'Band', 'guide': 'Again.'},
        {'id': 'solo'},
        {'id': 'choir', 'title': 'Choir', 'guide': 'Sing.'}
    );
    assert.deepEqual(validateStyles(data), [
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
    assert.deepEqual(validateStyles(data), [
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


test('stylesNamed', () => {
    // The styles that a text names - by their titles, or by their IDs
    const ids = (text) => stylesNamed(stylesData, text).map((style) => style.id);
    assert.deepEqual(ids("Create a mid-60's surf-rock summer fun album with 5 songs"), ['surfRock']);
    assert.deepEqual(ids('A Bossa Nova, and then some hard rock'), ['bossaNova', 'hardRock']);
    assert.deepEqual(ids('A song in the style "jazzWaltz"'), ['jazzWaltz', 'waltz']);
    assert.deepEqual(ids('A happy song for a rainy day'), []);
    assert.deepEqual(ids(''), []);

    // A word within a word isn't a style - and a text has 8 styles at most
    assert.deepEqual(ids('Skate park'), []);
    assert.equal(ids(stylesData.styles.map((style) => style.title).join(', ')).length, 8);
});


test('styleGuide', () => {
    // A style's guide - its family's guide, what it is, its harmony, form, instruments, and groove, and its alternatives
    const styleById = (styleId) => stylesData.styles.find((style) => style.id === styleId);
    let guide = styleGuide(stylesData, styleById('folkRock'));
    assert.equal(guide.length, 12);
    assert.equal(guide[0], '## Folk Rock');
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
            'of 2 steps: `kick+tambourine hihat  snare+tambourine hihat  kick+tambourine kick+hihat  snare+tambourine hihat`'
    );
    assert.equal(guide[11].startsWith('- To stand out: Start with the acoustic guitar alone and add a voice each section.'), true);

    // A style with no drums has no drum bar
    guide = styleGuide(stylesData, styleById('ragtime'));
    assert.equal(guide[10], '- Groove: No drums - the left hand keeps the beat. Play it steadily, not fast.');

    // The guide of a style of the test styles
    assert.deepEqual(styleGuide(testStyles(), testStyles().styles[0]), [
        '## March',
        '',
        'Bands march.',
        '',
        'March: A march. Its tempo is 100 to 120 beats per minute, and a bar is 2 beats of 2 steps. A song is typically 2:30 to 3:15 long.',
        '',
        '- Harmony: The harmony',
        "- Form (the sections' bars are in parentheses): The form",
        '- Instruments: The parts',
        '- Typical voices: tuba, drums. Alternatives: trumpet.',
        '- Groove: The groove. A drum bar of 2 beats of 2 steps: `kick .  snare snare`',
        '- To stand out: The twists'
    ]);
});


test('familyGuide', () => {
    // A family's guide - its own, once, and each of its styles' guides
    const styles = testStyles();
    const [march, hymn] = styles.styles.map((style) => styleGuide(styles, style).slice(4));
    assert.equal(march.length, 8);
    assert.deepEqual(
        familyGuide(styles, styles.families[0]),
        ['# Band', '', 'Bands march.', '', '## March (march)', '', ...march, '', '## Hymn (hymn)', '', ...hymn]
    );

    // A family's styles are its own
    styles.families.push({'id': 'solo', 'title': 'Solo', 'guide': 'One plays.'});
    styles.styles[1].family = 'solo';
    assert.deepEqual(familyGuide(styles, styles.families[0]), ['# Band', '', 'Bands march.', '', '## March (march)', '', ...march]);
    assert.deepEqual(familyGuide(styles, styles.families[1]), ['# Solo', '', 'One plays.', '', '## Hymn (hymn)', '', ...hymn]);
});
