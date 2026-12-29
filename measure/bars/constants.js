// The experiment's constants - each a property of a material or a part, established once (from a published source, or
// from physics) and used by every modeled instrument that has it. A constant's status says where it comes from:
//
// - "published" - a source's value (cited)
// - "derived" - computed from physics and published constants (how, said)
// - "estimated" - no source settles it: its part's material and geometry, reasoned (why, said)
// - "published-sound" - a source's measurement of the instrument's sound itself (a ring time, a mode's decay, a
//   partial's level, a strike's duration), printed in a paper, a maker's document, or a patent - not a recording (cited,
//   with how closely the measured instrument matches ours)
// - "violation" - set against a third-party recording, or chosen because it made a comparison come out better: it must
//   be replaced
//
// No constant may be calibrated against a third-party recording - recordings only score a finished model (score.js), and
// nothing from a scoring run is fed back into a constant.
//
// usage: node constants.js - prints the constants' table (Markdown)
import {runScript, scriptContext} from '../script.js';
import {readFileSync} from 'node:fs';

const GLOCKENSPIEL = 'glockenspielModel';
const CELESTA = 'celestaModel';


export const CONSTANTS = {
    // The air
    'air': {
        'value': {'rho0': 1.21, 'c0': 343, 'mu': 1.81e-5, 'conductivity': 0.0257, 'heat': 1005, 'gamma': 1.4},
        'unit': 'kg/m3, m/s, Pa s, W/(m K), J/(kg K), -', 'status': 'published', 'instruments': [GLOCKENSPIEL, CELESTA],
        'source': 'Air at 20 C - its density, speed of sound, viscosity, thermal conductivity, specific heat, and ratio of ' +
        'specific heats (handbook values, e.g. Kinsler, Frey, Coppens & Sanders, Fundamentals of Acoustics, 4th ed., appendix A10)'
    },

    // Steel
    'steel': {
        'value': {'E': 2.0e11, 'rho': 7850, 'nu': 0.29}, 'unit': 'Pa, kg/m3, -',
        'status': 'published', 'instruments': [GLOCKENSPIEL, CELESTA],
        'source': "Carbon steel's Young's modulus, density, and Poisson's ratio (handbook values)"
    },
    'steelThermal': {
        'value': {'alpha': 12e-6, 'conductivity': 50, 'heat': 460, 'temperature': 293}, 'unit': '1/K, W/(m K), J/(kg K), K',
        'status': 'published', 'instruments': [GLOCKENSPIEL, CELESTA],
        'source': "Carbon steel's expansion, conductivity, and specific heat (handbook values) - for Zener's thermoelastic loss " +
        '(derived from them, per mode)'
    },
    'steelLoss': {
        'value': [[342, 1.79e-4], [939, 1.50e-4], [1835, 1.29e-4], [3018, 1.14e-4], [4483, 1.12e-4]], 'unit': 'Hz, -',
        'status': 'published', 'instruments': [GLOCKENSPIEL, CELESTA],
        'source': "Plain carbon steel's loss factor against frequency - 1018 steel beams (30 x 2.5 x 0.6 cm), free on thin " +
        "nylon strings at their modes' nodes, in a vacuum (0.5 Torr), by half-power bandwidth (J. Jensen, A. Mills, and K. " +
            'Shepherd, Proc. Mtgs. Acoust. 54, 065003, 2024, fig. 6 - read from the figure, +-0.02e-4). Between the measured ' +
                "frequencies by their logarithms, and beyond them the nearest's. It's the steel's whole loss in a vacuum, so it " +
                    "includes the beams' own thermoelastic loss (Zener's, for their 6 mm depth - 0.3 to 2.5% of it): a bar's " +
                        "loss is it, less the beams' thermoelastic loss, plus the bar's own (its depth's - see " +
                            "thermoelasticLoss). Replaces round 3's 3e-4, which was a violation (chosen after a comparison with " +
                                'recordings).'
    },

    // What's derived - from the constants here, by physics, for each note
    'barLength': {
        'value': 'per note', 'unit': 'm', 'status': 'derived', 'instruments': [GLOCKENSPIEL, CELESTA],
        'source': "A bar's length - cut so that its first bending mode (a Timoshenko beam's, by finite elements) is its note"
    },
    'thermoelasticLoss': {
        'value': 'per mode', 'unit': '-', 'status': 'derived', 'instruments': [GLOCKENSPIEL, CELESTA],
        'source': "Zener's thermoelastic loss, from steel's thermal constants and the bar's depth (C. Zener, Phys. Rev. 52, 230-235, 1937)"
    },
    'radiation': {
        'value': 'per mode', 'unit': 'W', 'status': 'derived', 'instruments': [GLOCKENSPIEL, CELESTA],
        'source': "Each mode's radiated power, its radiation loss, and the air's coupling of a bar to its resonator - by the " +
        'boundary element method (bem.js, checked against exact solutions)'
    },
    'resonatorBox': {
        'value': 'per note', 'unit': 'm3', 'status': 'derived', 'instruments': [CELESTA],
        'source': "A resonator's box - its volume tuned so that its air plug (its slot's air, with its ends' added masses - the " +
        "outer end's by the boundary element method, the bar and the box's outside around it) resonates at its tuning (the " +
            "voicing's starting tuning - see the resonator's controls); its losses, its neck's viscous boundary layer and its " +
                "walls' (see celestaBox)"
    },

    // The glockenspiel
    'glockenspielBar': {
        'value': {'width': 0.032, 'thickness': 0.009}, 'unit': 'm', 'status': 'published', 'instruments': [GLOCKENSPIEL],
        'source': 'A real glockenspiel\'s steel bar, measured: 3.2 cm by 0.9 cm (H. M. Pavill and M. R. Shepherd, "The effect ' +
        'of mounting conditions on the vibration and directivity patterns of the glockenspiel", JASA Express Lett. 5, 093201, ' +
        '2025); Fletcher and Rossing give 2.5 to 3.2 cm by 0.6 to 0.9 cm (The Physics of Musical Instruments, 2nd ed., section ' +
        '19.6). Its length is cut to its note (derived).'
    },
    'glockenspielMalletHead': {
        'value': {'radius': 0.0125, 'mass': 1200 * 4 / 3 * Math.PI * 0.0125 ** 3, 'E': 2.4e9, 'nu': 0.37}, 'unit': 'm, kg, Pa, -',
        'status': 'estimated', 'instruments': [GLOCKENSPIEL],
        'source': "A hard plastic head - polycarbonate's handbook values (Young's modulus 2.4 GPa, Poisson's ratio 0.37, " +
        'density 1200 kg/m3 - published); glockenspiels are played with brass or hard plastic mallets (Fletcher and Rossing; ' +
            "Pavill and Shepherd). Its size, a sphere 2.5 cm across, is estimated - a typical mallet's."
    },
    'malletShaft': {
        'value': {'length': 0.30, 'radius': 0.004, 'E': 13.9e9, 'G': 0.074 * 13.9e9, 'rho': 690, 'nu': 0.43, 'loss': 0.01},
        'unit': 'm, m, Pa, Pa, kg/m3, -, -', 'status': 'estimated', 'instruments': [GLOCKENSPIEL],
        'source': "A birch dowel: yellow birch's modulus along the grain (13.9 GPa), its shear modulus (0.074 of it), its " +
        "density (specific gravity 0.62 at 12% moisture), and its Poisson's ratio (0.43) are published (USDA Forest Products " +
            'Laboratory, Wood Handbook, FPL-GTR-190, 2010, tables 5-1, 5-2, and 5-3a). Its length (30 cm) and its radius (4 mm) ' +
                "are estimated - a typical mallet's; its loss factor (0.01) is estimated - a typical hardwood's along the " +
                    'grain, no birch value found.'
    },
    'malletGrip': {
        'value': 0.06, 'unit': 'm', 'status': 'estimated', 'instruments': [GLOCKENSPIEL],
        'source': "Where the hand holds the shaft (from its end) and the swing's pivot - estimated, a hand's breadth"
    },
    'hand': {
        'value': 30, 'unit': 'N s/m', 'status': 'estimated', 'instruments': [GLOCKENSPIEL],
        'source': "The hand's grip, as a dashpot on the shaft - estimated: the hand-arm system's driving-point impedance is " +
        "tens of N s/m in the hundreds of hertz (ISO 10068 tabulates it, 10 to 500 Hz - its values weren't read; it's paywalled)"
    },
    'glockenspielStrike': {
        'value': 0.45, 'unit': 'of the length', 'status': 'estimated', 'instruments': [GLOCKENSPIEL],
        'source': 'Where the bar is struck - a little off its center: a player aims at the center, and lands within about a ' +
        "mallet's head of it. Unchanged since round 1 (never adjusted after a comparison)."
    },
    'glockenspielSpeeds': {
        'value': [0.5, 1.5, 4], 'unit': 'm/s', 'status': 'estimated', 'instruments': [GLOCKENSPIEL],
        'source': "The mallet's speed at pp, mf, and ff - estimated: no source measures a glockenspiel player's. Unchanged since round 1."
    },

    // The celesta
    'celestaBar': {
        'value': (note) => ({'width': 0.025, 'thickness': 0.002 + 0.0005 * (note - 48) / 60}), 'unit': 'm',
        'status': 'estimated', 'instruments': [CELESTA],
        'source': "A celesta's bars - high-carbon steel, 'generally from 20 to 30 mm' wide, and about 2 mm thick in the bass, " +
        "2.5 mm in the treble (Yamaha, Musical Instrument Guide: the celesta's structure, mechanism002-004); nodes at 22.4% of " +
            "the length (the model's free bar's are 22.4%). Estimated within them: 25 mm wide, the thickness straight from 2 mm " +
                "at C3 to 2.5 mm at C8. The bass bars' end weights (Yamaha) are left out."
    },
    'celestaResonator': {
        'value': {'gap': 0.005, 'neck': 0.0065, 'mouth': (bar) => ({'length': 0.3 * bar.length, 'width': 0.6 * bar.width})},
        'unit': 'm', 'status': 'estimated', 'instruments': [CELESTA],
        'source': 'A Helmholtz resonator under each bar - a closed wooden box, its mouth a slot in its top (Yamaha, ' +
        "mechanism005: boxes 'shaped like bottles', with 'necks and mouths'; Kent and Norum, US patent 2971424) - the slot " +
            'about 5 mm from the bar (2 to 10 mm, adjusted - Yamaha, US patent 5235892: published). Estimated: its slot, 0.3 of ' +
                "the bar's length by 0.6 of its width, under the bar's middle (no maker gives it), and its neck, the box's top " +
                    "- as thick as Schiedmayer's walls (6.5 mm)."
    },
    'celestaBox': {
        'value': {
            'width': 2, 'length': 1, 'walls': 0.0065,
            'wood': {'EL': 9e9, 'ER': 6e9, 'GLR': 0.6e9, 'nuLR': 0.07, 'rho': 680, 'loss': 0.015}
        },
        'unit': "bar's widths, bar's lengths, m, Pa, kg/m3, -", 'status': 'estimated', 'instruments': [CELESTA],
        'source': "The resonator's box - inside, as wide as two of its bar (Yamaha, US patent 7750221: each chamber 'nearly two " +
        "times the width' of its bar) and as long as its bar (estimated), its depth whatever its volume needs (derived - see " +
            'resonatorBox); its walls 6.5 mm birch plywood (Schiedmayer, DE patent 10357326: 6.5 mm birch plywood sides - ' +
                "published), whose stiffness along and across its face grain, shear modulus, Poisson's ratio, density, and loss " +
                    "factor are birch plywood's typical values (estimated - a plywood's figures depend on its plies, and no " +
                        "source gives this one's). The walls' losses are derived from them (wallLosses, in parts.js: the air's " +
                            "thermal boundary layer, and each wall's vibration as a plate) - they're small beside the slot's radiation."
    },
    'celestaHammer': {
        'value': (note) => {
            const key = Math.min(note - 20, 88);
            return {'mass': (11.074 - 0.074 * key + 1e-4 * key * key) / 1000, 'radius': 0.008};
        },
        'unit': 'kg, m', 'status': 'estimated', 'instruments': [CELESTA],
        'source': "A felt hammer on a birch core (Yamaha, mechanism003) - a piano's hammer of the same pitch (key n = note - " +
        "20): its mass, m = 11.074 - 0.074 n + 1e-4 n^2 g (Stulov's fit to an Abel set - A. Stulov and D. Kartofelev, 34th Int. " +
            "Acoustical Conf., High Tatras, 2009, eq. 9). Estimated, because a celesta's hammers are a piano's only in kind; " +
                "its head's size (8 mm, for its acceleration noise) is estimated. Its shank is left out."
    },
    'hammerFelt': {
        'value': (note) => {
            const key = Math.min(note - 20, 88);
            const exponent = 3.7 + 0.015 * key;
            return {
                'Q0': 15500 * Math.exp(0.059 * key) * 1000 ** exponent, 'p': exponent, 'gamma': 0.9894 + 0.000088 * key,
                'tau': (2.72 - 0.02 * key + 0.00009 * key * key) * 1e-6
            };
        },
        'unit': 'N/m^p, -, -, s', 'status': 'estimated', 'instruments': [CELESTA],
        'source': "The hammer's felt - Stulov's per-key fits to a piano's hammers (an unvoiced Abel set): Q0 = 15500 exp(0.059 " +
        'n) N/mm^p (instantaneous), p = 3.7 + 0.015 n, gamma = 0.9894 + 0.000088 n, tau = 2.72 - 0.02 n + 0.00009 n^2 us (D. ' +
            "Kartofelev and A. Stulov, Acta Mech. 225, 3103-3113, 2014, eqs. 4-7). Published for a piano's hammer on its string " +
                "- estimated for a celesta's on its bar (a flat bar, not a string, under its felt)."
    },
    'hammerSpeeds': {
        'value': [0.75, 2, 5], 'unit': 'm/s', 'status': 'estimated', 'instruments': [CELESTA],
        'source': "The hammer's speed at pp, mf, and ff - a piano's: Stulov's slowest test strike (0.74 m/s), Askenfelt and " +
        "Jansson's mezzo forte key (0.3 to 0.5 m/s, the hammer about five times as fast), and their forte hammer (about 5 m/s, " +
            'near the fastest seen) (KTH, Five Lectures on the Acoustics of the Piano, 1990). Published for a piano - estimated ' +
                'for a celesta.'
    },
    'celestaStrike': {
        'value': 0.45, 'unit': 'of the length', 'status': 'estimated', 'instruments': [CELESTA],
        'source': "Where the hammer strikes - near the bar's middle, as the glockenspiel's mallet (no source places it)"
    }
};


// The controls - measure/bars/voiced.js's barsControls, each instrument's value its voicing file's
// (measure/bars/data/<instrument>-voicing.json, the instrument's source of truth), and each one's source. Every control's
// source was chosen before the model was scored with it (measure/README.md).
//
// The published measurements of a glockenspiel's or a celesta's sound were searched for every control (the acoustics
// literature, makers' documents, and patents - 2026-12-04), and none was found: Fletcher and Rossing (The Physics of
// Musical Instruments, ch. 19) and Rossing (Percussive Notes Research Edition, 1982) describe a glockenspiel bar's sound
// only in words ("a crisp, metallic sound ... the overtones ... die out rather quickly"), and no celesta's sound is
// measured anywhere (Bucur's chapter on the celesta, 2022, cites none). The near matches - measurements of other bars'
// sound - aren't used: a vibraphone's aluminium bar on cords, its decay (60 dB) 40 s at A3 and 24 s at A5 with its
// resonator closed (Rossing 1982; Fletcher and Rossing p. 547); a laboratory aluminium bar, undercut and hung on strings,
// its modes' damping ratios 0.043%, 0.024%, 0.022%, and 0.010% at 169, 505, 848, and 1187 Hz (Soares, Debut, and
// Antunes, J. Sound Vib. 548, 117528, 2023, table 2); a marimba's rosewood bars, 1.5 s at E3 and 0.4 s at E6 with their
// resonators. Each is a different material, size, mounting, and register (a glockenspiel's notes are an octave or two
// above the vibraphone's highest measured), so using one would be carrying a measurement across those differences - a
// prediction, as round 3's material constants were, not a measurement of our instrument's sound. (Scored as a second
// source, not chosen: ring and ringOctave from the vibraphone's two notes, upperDamping from the laboratory bar's modes.)
const NONE_G = 'No glockenspiel measurement is published (see above).';
const NONE_C = 'No celesta measurement is published (see above).';
export const CONTROLS = {
    'glockenspiel': {
        'ring': {
            'unit': 's', 'status': 'derived',
            'source': `${NONE_G} Physics: the fundamental's ring time (60 dB) at the middle note, the bar's own - the steel's ` +
            `loss (steelLoss, with the bar's own Zener loss - thermoelasticLoss) and its radiation's (radiation) - from a ` +
            `log-linear fit across the range (structure.js). It leaves out the felt support's loss, which nothing derives.`
        },
        'ringOctave': {
            'unit': 'x per octave', 'status': 'derived',
            'source': `${NONE_G} Physics: the same fit's change of the ring time per octave.`
        },
        'upperDamping': {
            'unit': 'exponent', 'status': 'derived',
            'source': `${NONE_G} Physics: a fit, through the origin, of log(fade ratio) on log(frequency ratio) over the ` +
            `bending modes 2 to 5 at the middle note - their steel and radiation losses.`
        },
        'hardness': {
            'unit': 'ms', 'status': 'estimated',
            'source': `${NONE_G} (Bork's measured mallet spectra - Fletcher and Rossing, fig. 19.12, a glockenspiel's mallet ` +
            `among them - are plotted only, and their values couldn't be read.) Physics of estimated parts: the middle note's ` +
            `Hertz contact time at mf - the mallet's (glockenspielMalletHead, malletShaft, malletGrip, hand, ` +
            `glockenspielSpeeds); the other notes' and dynamics' contacts are scaled with it.`
        },
        'balance': {'unit': 'dB', 'status': 'derived', 'source': `${NONE_G} Physics: 0 - the upper tones as the bar radiates them.`},
        'balanceOctave': {'unit': 'dB per octave', 'status': 'derived', 'source': `${NONE_G} Physics: 0.`},
        'noise': {
            'unit': 'dB', 'status': 'derived',
            'source': `${NONE_G} Physics: 0 - the strike's noise as it's radiated (the mallet's head's acceleration, and the bar's recoil).`
        },
        'noiseLength': {
            'unit': 'ms', 'status': 'estimated',
            'source': `${NONE_G} Physics of estimated parts: the noise's energy-weighted duration - the contact (see hardness), ` +
            `or a band's own ringing - as a 60 dB fade.`
        }
    },
    'celesta': {
        'ring': {
            'unit': 's', 'status': 'derived',
            'source': `${NONE_C} Physics: the fundamental's ring time (60 dB) at the middle note, the bar's own, without its ` +
            `resonator - the steel's loss and its radiation's, from a log-linear fit across the range (structure.js). It leaves ` +
            `out the felt support's loss, which nothing derives.`
        },
        'ringOctave': {
            'unit': 'x per octave', 'status': 'derived',
            'source': `${NONE_C} Physics: the same fit's change of the ring time per octave.`
        },
        'upperDamping': {
            'unit': 'exponent', 'status': 'derived',
            'source': `${NONE_C} Physics: a fit, through the origin, of log(fade ratio) on log(frequency ratio) over the ` +
            `bending modes 2 to 5 at the middle note.`
        },
        'hardness': {
            'unit': 'ms', 'status': 'estimated',
            'source': `${NONE_C} (Yamaha's guide says only that its hammers are birch, tipped with felt.) Physics of estimated ` +
            `parts: the middle note's contact time at mf - the hammer's (celestaHammer, hammerFelt - a piano's hammer's felt - ` +
            `hammerSpeeds).`
        },
        'balance': {'unit': 'dB', 'status': 'derived', 'source': `${NONE_C} Physics: 0 - the upper tones as the bar radiates them.`},
        'balanceOctave': {'unit': 'dB per octave', 'status': 'derived', 'source': `${NONE_C} Physics: 0.`},
        'noise': {'unit': 'dB', 'status': 'derived', 'source': `${NONE_C} Physics: 0 - the strike's noise as it's radiated.`},
        'noiseLength': {
            'unit': 'ms', 'status': 'estimated',
            'source': `${NONE_C} Physics of estimated parts: the noise's energy-weighted duration - the contact, or a band's own ringing.`
        },
        'resonatorStrength': {
            'unit': 'x', 'status': 'estimated',
            'source': `${NONE_C} (Yamaha's guide and its patent US 7,750,221 describe the boxes - Helmholtz resonators - ` +
            `without a measurement; Bork's half-wave tube's +3 dB in the far field is a marimba's tube.) Physics of estimated ` +
            `parts: 1 - the coupling that the boundary element method computes for the resonator's mouth 5 mm under the bar ` +
            `(celestaResonator, celestaBox).`
        },
        'resonatorTuning': {
            'unit': 'cents', 'status': 'estimated',
            'source': `${NONE_C} A maker's practice for tubes: +40 - a resonator tuned a little sharp, louder and shorter ` +
            `(Stevens, Malletech; celestaResonator).`
        }
    }
};


/** A constant's value */
export const value = (name) => CONSTANTS[name].value;


// A value's text - a function's is each note's, a number is rounded, and an object's parts are each named
function valueText(part) {
    if (typeof part === 'function') {
        return 'per note (see its source)';
    } else if (Array.isArray(part)) {
        return part.join(', ');
    } else if (typeof part === 'object') {
        return Object
            .entries(part)
            .map(([name, each]) => `${name} ${typeof each === 'object' ? `(${valueText(each)})` : valueText(each)}`)
            .join(', ');
    }
    return typeof part === 'number' ? Number(part.toPrecision(4)) : part;
}


export function main(args, context) {
    const {root, log} = scriptContext(context);
    const rows = Object.entries(CONSTANTS);
    for (const [instrument, controls] of Object.entries(CONTROLS)) {
        const voicing = JSON.parse(readFileSync(`${root}/bars/data/${instrument}-voicing.json`, 'utf-8'));
        for (const [name, control] of Object.entries(controls)) {
            rows.push([`${instrument}.${name}`, {'value': voicing[name], ...control, 'instruments': [`${instrument}Model`]}]);
        }
    }
    log('| constant | value | unit | status | instruments | source |');
    log('| --- | --- | --- | --- | --- | --- |');
    for (const [name, constant] of rows) {
        log(`| ${name} | ${valueText(constant.value)} | ${constant.unit} | ${constant.status} | ` +
            `${constant.instruments.join(', ')} | ${constant.source} |`);
    }
}
runScript(import.meta, main);
