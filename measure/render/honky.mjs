// Write a honky-tonk rag - a shuffle (three steps a beat) with a stride left hand and a bluesy right hand
import {validateSong} from '/Users/craighobbs/src/plunk/lib/model.js';
import {writeFileSync} from 'node:fs';

// A bar from tokens - "E5+G4/2" is a chord held two steps, "r/1" is a rest - into four beats of three steps
function bar(text) {
    const steps = [];
    for (const token of text.trim().split(/\s+/)) {
        const [notes, count] = token.split('/');
        const length = Number(count);
        steps.push(notes === 'r' ? [] : notes.split('+'));
        for (let ix = 1; ix < length; ix++) { steps.push(notes === 'r' ? [] : ['-']); }
    }
    if (steps.length !== 12) { throw new Error(`bar of ${steps.length} steps: ${text}`); }
    return [steps.slice(0, 3), steps.slice(3, 6), steps.slice(6, 9), steps.slice(9, 12)];
}

// The stride left hand - the bass (an octave) on 1 and 3, the chord on 2 and 4
const LH = {
    'C': ['C2+C3', 'G1+G2', 'E3+G3+C4'],
    'F': ['F1+F2', 'C2+C3', 'F3+A3+C4'],
    'F#dim7': ['F#1+F#2', 'C2+C3', 'A3+C4+D#4'],
    'C/G': ['G1+G2', 'C2+C3', 'E3+G3+C4'],
    'A7': ['A1+A2', 'E2+E3', 'G3+C#4+E4'],
    'D7': ['D2+D3', 'A1+A2', 'F#3+A3+C4'],
    'G7': ['G1+G2', 'D2+D3', 'F3+G3+B3'],
    'E7': ['E1+E2', 'B1+B2', 'G#3+B3+D4']
};
function stride(first, second = null) {
    const [bass1, fifth1, chord1] = LH[first];
    const [bass2, , chord2] = LH[second ?? first];
    const third = second === null ? fifth1 : bass2;
    return bar(`${bass1}/2 r/1 ${chord1}/2 r/1 ${third}/2 r/1 ${chord2}/2 r/1`);
}
const chord = (root, quality) => ({root, quality});
const CHORD = {
    'C': chord('C', 'major'), 'F': chord('F', 'major'), 'F#dim7': chord('F#', 'diminished7'), 'C/G': chord('C', 'major'),
    'A7': chord('A', 'dominant7'), 'D7': chord('D', 'dominant7'), 'G7': chord('G', 'dominant7'), 'E7': chord('E', 'dominant7')
};
function section(changes, melody, left = null) {
    return {
        'chords': changes.map((names) => names.map((name) => CHORD[name])),
        'parts': {
            'right': {'bars': melody.map(bar)},
            'left': {'bars': left ?? changes.map(([first, second]) => stride(first, second ?? null))}
        },
        'drums': {}
    };
}

const song = {
    'title': 'Sawdust Floor Rag',
    'genre': 'Honky-Tonk',
    'description': 'A barroom rag on an old upright that hasn\'t been tuned in years - a shuffling stride left hand and a bluesy right.',
    'bpm': 132,
    'beatsPerBar': 4,
    'stepsPerBeat': 3,
    'voices': {'right': {'instrument': 'honkyTonkPiano', 'volume': 0.6}, 'left': {'instrument': 'honkyTonkPiano', 'volume': 0.45}},
    'drums': {},
    'sections': {
        'a': section(
            [['C'], ['C'], ['F'], ['F#dim7'], ['C/G'], ['A7'], ['D7', 'G7'], ['C', 'G7']],
            [
                'G4+E5/2 r/1 E5/2 D#5/1 E5/2 G5/1 A5/2 G5/1',
                'E5/2 C5/1 r/2 G4/1 A4/2 C5/1 r/3',
                'A4+F5/2 r/1 F5/2 E5/1 F5/2 A5/1 C6/2 A5/1',
                'D#5/2 C5/1 A4/2 F#4/1 A4/2 C5/1 D#5/3',
                'E5+G5/2 r/1 E5+G5/2 C5/1 D5/2 E5/1 G5/3',
                'C#5+A5/2 r/1 A5/2 G5/1 E5/2 C#5/1 E5/3',
                'D5+F#5/2 A5/1 F#5/2 D5/1 B4+F5/2 G5/1 F5/2 D5/1',
                'C5+E5/2 r/1 C5+E5+G5/3 G4+B4+F5/2 r/1 G4/3'
            ]
        ),
        'b': section(
            [['E7'], ['E7'], ['A7'], ['A7'], ['D7'], ['D7'], ['G7'], ['G7']],
            [
                'G#4+B4+E5/2 r/1 G#4+B4+E5/2 r/1 r/2 B4/1 D5/2 E5/1',
                'G#5/2 G5/1 E5/2 D5/1 B4/2 G#4/1 B4/3',
                'C#5+E5+A5/2 r/1 C#5+E5+A5/2 r/1 r/2 E5/1 G5/2 A5/1',
                'C#6/2 C6/1 A5/2 G5/1 E5/2 C#5/1 E5/3',
                'F#4+A4+D5/2 r/1 F#4+A4+D5/2 r/1 r/2 A4/1 C5/2 D5/1',
                'F#5/2 F5/1 D5/2 C5/1 A4/2 F#4/1 A4/3',
                'B4+D5+G5/2 r/1 G5/2 F5/1 D5/2 B4/1 G4/3',
                'F5+G5+B5/2 r/1 G5/2 F5/1 D5/2 B4/1 r/3'
            ]
        ),
        'ending': section(
            [['C'], ['C']],
            ['E5/2 G5/1 C6/2 A5/1 G5/2 E5/1 D#5/2 D5/1', 'C5+E5+G5+C6/12'],
            [stride('C'), bar('C1+C2/12')]
        )
    },
    'form': [
        {'section': 'a'}, {'section': 'a'}, {'section': 'b'}, {'section': 'a'},
        {'section': 'b'}, {'section': 'a'}, {'section': 'ending'}
    ]
};
const errors = validateSong(song);
if (errors !== null && errors !== undefined && errors.length !== 0) { console.log(errors); process.exit(1); }
writeFileSync(new URL('page/honky.json', import.meta.url), JSON.stringify({'honky': song}));
console.log('ok');
