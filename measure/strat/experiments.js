// The construction experiments: each a one-change instrument file (instruments/experiments/*.json - the change, and,
// for each regime it's run in, what it's expected to do, written before it was run, and what was found - each result
// against its expectation, explained), its notes against the instrument's, in hearing's units (the largest attribute's
// change, audibility.js), and each expected quantity's change - and whether it went the expected way. A regime's
// notes (README.md): (a) the plain strings plucked softly (REGIME_A_FORCE - clear of the frets, the stretch under a
// threshold), the frets off; (c) the old notes at mf and ff, the frets on (experimental). An expectation may be of the
// open notes, or the fretted ones, only ("notes").
//
// usage: node experiments.js [name ...]  -> experiments.md

import {fretObstacles, renderNote} from '../../lib/instruments/stringModel.js';
import {magnetSplit} from './magnet.js';
import {readInstrument} from './instrument.js';
import {noteDistance, readThresholds} from './audibility.js';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {describe} from './describe.js';
import {REGIME_A_FORCE} from './worker.js';
import {runScript, scriptContext} from '../script.js';
import {fft} from '../dsp.js';

const REGIMES = {
    'a': {'notes': [[0, 0], [0, 7], [1, 0], [1, 5], [2, 0], [2, 12]], 'dynamics': ['a'], 'on': []},
    'c': {'notes': [[5, 0], [5, 5], [2, 0], [0, 0], [0, 7]], 'dynamics': ['mf', 'ff'], 'on': ['frets']}
};
const NAMES = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
const thr = readThresholds();

// The spectral centroid over the first half second (Hz - the energy's mean frequency)
function brightness(samples) {
    const span = samples.slice(0, 22050), size = 32768;
    const re = new Float64Array(size), im = new Float64Array(size);
    re.set(span);
    fft(re, im);
    let num = 0, den = 0;
    for (let k = 1; k < size / 2; k++) {
        const power = re[k] ** 2 + im[k] ** 2;
        num += power * k * 44100 / size;
        den += power;
    }
    return num / den;
}

// The high partials' decay rate (dB/s): the partials from 1 kHz, each one's first span's (0.1 - 1 s), weighted by its
// power at 0.1 s
function highDecay(d) {
    const high = d.partials.filter((p) => p.f >= 1000 && p.decay1 !== null);
    const weights = high.map((p) => 10 ** (p.levels[1] / 10));
    return high.reduce((sum, p, px) => sum - p.decay1 * weights[px], 0) / weights.reduce((sum, w) => sum + w, 0);
}

function measure(inst, ix, fret, dynamic) {
    const note = dynamic === 'a' ? renderNote(inst, ix, fret, null, {'force': REGIME_A_FORCE, 'seconds': 2.6}) :
        renderNote(inst, ix, fret, dynamic, {'seconds': 2.6});
    const d = describe(note.samples, note.modes);
    return {d, 'quantities': {
        'brightness': brightness(note.samples),
        'level': d.level,
        'inharmonicity': d.B,
        'glide': Math.max(...d.glide.map(Math.abs)),
        'contacts': note.contacts ? note.contacts.reduce((sum, count) => sum + count, 0) : 0,
        'highDecay': highDecay(d),
        // The magnets' beat (the magnet part on): the first partial's split, exact (magnet.js), and each pickup's
        // share of it (its poles' stiffness alone)
        ...(inst.on('magnet') ? {
            'beat': -magnetSplit(inst, ix, fret, [1])[0].shift,
            'beatShares': Object.fromEntries(POLES.map(([name, position]) => [name, -magnetSplit(inst, ix, fret, [1], {'poles': [position]})[0].shift]))
        } : {})
    }};
}
const POLES = [['bridge', 'pickupPosition'], ['middle', 'pickupPositionMiddle'], ['neck', 'pickupPositionNeck']];
const UNITS = {'brightness': 'Hz', 'level': 'dB', 'inharmonicity': '', 'glide': 'cents', 'contacts': '', 'highDecay': 'dB/s', 'beat': 'Hz'};

export function main(wanted, context) {
    const {root, log} = scriptContext(context);
    const base = readInstrument(`${root}/strat/instruments/strat.json`);
    // A string's kind (an expectation's "most": the change is largest on the wound strings, or from one pickup's poles)
    const isWound = (ix) => base.value('wound')[ix];
    const files = readdirSync(`${root}/strat/instruments/experiments`).filter((file) => file.endsWith('.json')).sort();
    const describeNotes = (r) => `${r.notes.map(([ix, fret]) => `${NAMES[ix]} fret ${fret}`).join(', ')}; ${r.dynamics.map((d) => (d === 'a' ? `${REGIME_A_FORCE} N` : d)).join(', ')}`;
    const lines = ['# Construction experiments', '',
        'Each changes one thing of the instrument (instruments/experiments/), its expected direction written first - for each regime it\'s run in; its notes against the instrument\'s.', '',
        ...Object.entries(REGIMES).map(([regime, r]) => `- regime (${regime}): ${describeNotes(r)}${r.on.length ? ` - the ${r.on.join(', ')} on` : ''}`), ''];
    // The instrument's notes, each measured once (an experiment's parts on - its "on" - and its run's notes)
    const baseline = new Map();
    const variantOf = (inst, regime, on = []) => (REGIMES[regime].on.length || on.length ? inst.with({'on': [...REGIMES[regime].on, ...on]}) : inst);
    const baselineOf = (regime, on, ix, fret, dynamic) => {
        const key = `${regime} ${on.join(',')} ${ix} ${fret} ${dynamic}`;
        if (!baseline.has(key)) { baseline.set(key, measure(variantOf(base, regime, on), ix, fret, dynamic)); }
        return baseline.get(key);
    };
    for (const file of files) {
        const ex = JSON.parse(readFileSync(`${root}/strat/instruments/experiments/${file}`, 'utf8'));
        if (wanted.length && !wanted.includes(ex.name)) { continue; }
        lines.push(`## ${ex.name} - ${ex.change}`, '');
        for (const run of [...ex.runs].sort((a, b) => a.regime.localeCompare(b.regime))) {
        const {dynamics} = REGIMES[run.regime];
        const notes = run.notes ?? REGIMES[run.regime].notes;
        const on = ex.on ?? [];
        const variant = variantOf(base.with({'overrides': ex.overrides, 'unvalidated': 'mark'}), run.regime, on);
        let worst = {'units': 0};
        const changes = run.expected.map(() => []);
        for (const [ix, fret] of notes) {
            for (const dynamic of dynamics) {
                const a = baselineOf(run.regime, on, ix, fret, dynamic), b = measure(variant, ix, fret, dynamic);
                const dist = noteDistance(a.d, b.d, thr);
                const label = dynamic === 'a' ? '' : ` ${dynamic}`;
                for (const [attribute, units] of Object.entries(dist)) {
                    if (typeof units === 'number' && units > worst.units) { worst = {units, attribute, 'note': `${NAMES[ix]} fret ${fret}${label}`}; }
                }
                run.expected.forEach((e, ex2) => {
                    if ((e.notes === 'open' && fret !== 0) || (e.notes === 'fretted' && fret === 0)) { return; }
                    const [x, y] = [a.quantities[e.quantity], b.quantities[e.quantity]];
                    changes[ex2].push({'note': `${NAMES[ix]} ${fret}${label}`, 'from': x, 'to': y, 'change': e.quantity === 'level' ? y - x : (y - x) / Math.abs(x || 1),
                        'units': typeof dist[e.quantity] === 'number' ? dist[e.quantity] : null, ix,
                        ...(e.quantity === 'beat' ? {'shares': Object.fromEntries(POLES.map(([name]) => [name, b.quantities.beatShares[name] - a.quantities.beatShares[name]]))} : {})});
                });
            }
        }
        const marked = variant.marked.length ? [`Unvalidated: ${variant.markedText()} - outside the instrument file's validated ranges, so marked.`, ''] : [];
        const own = run.notes ? [`Its notes: ${notes.map(([ix, fret]) => `${NAMES[ix]} fret ${fret}`).join(', ')}${on.length ? ` - the ${on.join(', ')} on, before and after` : ''}.`, ''] : [];
        lines.push(`### Regime (${run.regime})${run.written ? ` - expected written ${run.written}` : ''}`, '', ...own, ...(run.restated ? [`Restated: ${run.restated}`, ''] : []), ...marked, `Audible: the largest change ${worst.units.toFixed(1)} thresholds (${worst.attribute}, ${worst.note}).`, '');
        lines.push('| expected | why | went that way | the notes (before -> after) |', '|---|---|---|---|');
        run.expected.forEach((e, ex2) => {
            const list = changes[ex2];
            const sign = (c) => (Math.abs(c.change) < 1e-9 ? 0 : Math.sign(c.change));
            // Unchanged: within its threshold - hearing's, where the description has one (the level's, the glide's, ...);
            // otherwise 1%
            const within = (c) => (c.units !== null ? c.units < 1 : Math.abs(c.change) < 0.01);
            const want = e.direction === 'up' ? 1 : -1;
            const agree = list.filter((c) => (e.direction === 'unchanged' ? within(c) : sign(c) === want)).length;
            const flat = e.direction === 'unchanged' ? 0 : list.filter((c) => sign(c) === 0).length;
            const fmt = (v) => (e.quantity === 'inharmonicity' ? v.toExponential(2) : e.quantity === 'contacts' ? String(v) : e.quantity === 'beat' ? v.toFixed(3) : v.toFixed(1));
            const which = e.notes ? ` (${e.notes} notes)` : '';
            // "Most": the change (its amount - the beat's in Hz) largest on the wound strings' notes (their mean against the
            // plain strings'), or from one pickup's poles (its share's change against each other pickup's, note by note)
            const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
            const amount = (c) => c.to - c.from;
            let most = '';
            if (e.most === 'wound') {
                const wound = mean(list.filter((c) => isWound(c.ix)).map(amount)), plain = mean(list.filter((c) => !isWound(c.ix)).map(amount));
                const ratio = mean(list.filter((c) => isWound(c.ix)).map((c) => c.change)), plainRatio = mean(list.filter((c) => !isWound(c.ix)).map((c) => c.change));
                most = `; most on the wound strings: ${wound > plain ? 'yes' : 'no'} - their mean ${fmt(wound)} Hz (${(ratio * 100).toFixed(0)}%), the plain strings' ${fmt(plain)} Hz (${(plainRatio * 100).toFixed(0)}%)`;
            } else if (e.most) {
                const largest = list.filter((c) => Object.entries(c.shares).every(([name, share]) => name === e.most || c.shares[e.most] >= share)).length;
                most = `; most from the ${e.most} pickup's poles on ${largest} of ${list.length} - the shares' mean changes ${POLES.map(([name]) => `${name} ${fmt(mean(list.map((c) => c.shares[name])))} Hz`).join(', ')}`;
            }
            const what = e.most ? `, most ${e.most === 'wound' ? 'on the wound strings' : `from the ${e.most} pickup`}` : '';
            lines.push(`| ${e.quantity} ${e.direction}${what}${which} | ${e.why} | ${agree} of ${list.length}${flat ? ` (${flat} unchanged)` : ''}${most} | ${list.map((c) => `${c.note}: ${fmt(c.from)} -> ${fmt(c.to)}${UNITS[e.quantity] ? ` ${UNITS[e.quantity]}` : ''}`).join('; ')} |`);
        });
        lines.push('');
        // What was learned of it, after it was run - each change against its expectation, explained
        if (run.found) { lines.push(`Found: ${run.found}`, ''); }
        log(lines.slice(-run.expected.length - 8).join('\n'));
        }
    }
    if (!wanted.length) { writeFileSync(`${root}/strat/experiments.md`, lines.join('\n') + '\n'); }
}

runScript(import.meta, main);
