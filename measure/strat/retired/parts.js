// The modeled solid-body electric guitar's parts and materials - every constant, its unit, its status, and its source.
//
// Status: 'published' - measured, in a paper or a handbook; 'specified' - a maker's (or our own) documented choice;
// 'derived' - computed from other rows (the row says how); 'estimated (published range)' - uncertain within a published
// range: its value is the range's centre, and the model is scored at both ends ('band'). Nothing is calibrated: no
// value is fitted to a recording of a guitar.
//
// The guitar (chosen for which parts are best documented, before any score):
// - A Stratocaster-type solid body: hardtail bridge, 25.5" scale (each string's speaking length, and the bridge
//   pickup's place under it, as measured on a Squier Stratocaster - Mohamad, Dixon & Harte 2017, Table I), a bolt-on
//   maple neck with a Stratocaster's measured modes (Fleischer 2001, 2006; Pate 2014 thesis).
// - The bridge pickup: Zollner's measured Fender Stratocaster '72 pickup (#17492) - its equivalent circuit, its aperture,
//   and its flux law - at Fender's vintage pickup height.
// - The circuit: the volume pot (250 kOhm, Fender's) at full - a Stratocaster's bridge pickup has no tone control - a 3 m
//   Mogami W2524 cable, and a 1 MOhm recording input (ours to specify).
// - New D'Addario EXL110 strings (10-46), tuned to A440 standard tuning (their stiffness and stretch are Ernie Ball's
//   Regular Slinky 10-46's, measured - the same gauges and construction).
// - A medium pick, played 6-12 cm from the bridge, at forces that the literature gives for soft and loud picking.

export const PARTS = {
    // Strings: D'Addario EXL110 (EverTune's reproduction of D'Addario's unit-weight table; tension T = mu (2 L f)^2)
    'unitWeight': {
        'value': [3.956e-4, 6.686e-4, 1.1433e-3, 2.2628e-3, 4.2795e-3, 6.8246e-3], 'unit': 'kg/m', 'status': 'specified',
        'source': 'D\'Addario unit weights PL010 PL013 PL017 NW026 NW036 NW046, via the EverTune tension chart (logosfoundation.org/instrum_gwr/synchrochord/datasheets/EverTune-Tension-Chart.pdf)'
    },
    'gauge': {
        'value': [0.254e-3, 0.330e-3, 0.432e-3, 0.660e-3, 0.914e-3, 1.168e-3], 'unit': 'm', 'status': 'specified',
        'source': 'EXL110 gauges .010 .013 .017 .026w .036w .046w (D\'Addario)'
    },
    'wound': {'value': [false, false, false, true, true, true], 'unit': '-', 'status': 'specified', 'source': 'EXL110: three plain, three nickel-wound'},
    'openNote': {'value': [64, 59, 55, 50, 45, 40], 'unit': 'MIDI note', 'status': 'specified', 'source': 'standard tuning, A4 = 440 Hz'},
    'length': {
        'value': [0.649, 0.650, 0.652, 0.651, 0.652, 0.650], 'unit': 'm', 'status': 'published',
        'source': 'Mohamad, Dixon & Harte, JASA 142(6) 2017, Table I - a Squier Stratocaster\'s measured string lengths (saddle compensation included)'
    },
    'steelModulus': {'value': 2.0e11, 'unit': 'Pa', 'status': 'published', 'source': 'Zollner 1.2 (steel 200-220 GPa); Pate, Le Carrou & Fabre, JASA 135 (2014), Table I - a wound string\'s core'},
    'woundCoreRatio': {
        'value': [null, null, null, 0.584, 0.481, 0.422], 'band': [[null, null], [null, null], [null, null], [0.567, 0.601], [0.467, 0.495], [0.409, 0.434]],
        'unit': 'core / outer diameter', 'status': 'derived (published range)',
        'source': 'Grimes, PLoS ONE 9(7) 2014, Tables 1-2: Ernie Ball Regular Slinky 10-46 (nickel wound on a steel core) - each wound string\'s measured effective Young\'s modulus over its outer area (62, 42.2, 32.6 GPa for .026 .036 .046) is its core\'s, E_core A_core: the core is 0.374, 0.427, 0.478 mm with E_core = 200 GPa, 6% larger with 180 GPa (the band). Checked against Zollner 1.2\'s ranges of customary strings (kD 0.40-0.60, kA 0.33-0.50, kE 0.33-0.42) - inside them. The bending stiffness of a wound string is its core\'s (Zollner 1.2)'
    },
    'plainModulus': {
        'value': [178.7e9, 188.4e9, 177.6e9], 'unit': 'Pa', 'status': 'published',
        'source': 'Grimes 2014, Table 2: the measured Young\'s modulus of Ernie Ball\'s plain .010 .013 .017 strings (tin-plated high-carbon steel)'
    },
    'axialStiffness': {
        'value': [9.17e3, 1.70e4, 2.63e4, 2.20e4, 2.87e4, 3.59e4], 'unit': 'N (EA)', 'status': 'published',
        'source': 'Grimes 2014, Tables 1-2: each string\'s measured cross-section area times its measured effective Young\'s modulus - the stretch that sets the tension\'s modulation'
    },

    // The strings' own losses (an isolated string): air friction, and the plain steel's internal loss
    'airViscosity': {'value': 1.8e-5, 'unit': 'kg/(m s)', 'status': 'published', 'source': 'Issanchou et al. JSV 2017; Pate et al. 2014 ("usual values")'},
    'airDensity': {'value': 1.2, 'unit': 'kg/m^3', 'status': 'published', 'source': 'Issanchou et al. JSV 2017; Pate et al. 2014'},
    'plainLossAngle': {
        'value': 1e-3, 'unit': '-', 'status': 'published',
        'source': 'Pate et al. 2014: delta_VE/TE = 1e-3 for the isolated EXL110 G3 string (Valette\'s typical value, which agreed with their measured Q); Q_ve^-1 = 4 pi^2 mu E I delta f^2 / T^2 (Valette; Issanchou 2017 eq. - Pate\'s printed form drops mu)'
    },
    'plainDislocationQ': {
        'value': 5500, 'unit': '-', 'status': 'published',
        'source': 'Pate et al. 2014: Q_disl = 5500, fitted to the isolated EXL110 G3 string\'s measured Q (a lab measurement of the string, not a guitar recording)'
    },
    // The wound strings' internal loss: no isolated nickel-wound electric string is published. Zollner measured new
    // 10-46 strings on a US Standard Stratocaster, open, by laser (T30 per partial, both directions summed, pickups
    // lowered) - the string's internal loss is that measurement less the model's air friction and bearings (derived).
    'woundT30': {
        'value': {
            'frequency': [null, 500, 1000, 2000, 3000, 5000, 8000],
            'E2': [25, 7, 7, 3, 1.8, 0.8, 0.35], 'A2': [18, 12, 8, 3.5, 2.5, 1.2, 0.6], 'D3': [25, 8, 9, 3.5, 2, 1.2, 0.6],
            // T30 above 1 kHz is scaled - the band's centre
            'scale': 0.785
        },
        'band': [0.57, 1.0], 'unit': 's (T30, per partial; the first column is the fundamental)', 'status': 'published (read from a figure)',
        'source': 'Zollner, Physics of the Electric Guitar 7.7, Fig. 7.66 (US Standard Stratocaster, new 10/46, open strings); band: two makers\' new .026 strings on one Strat, about 2 s and 3.5 s at 2 kHz ("a simple formula for wound strings cannot exist") - applied above 1 kHz'
    },

    // The bridge: a hardtail Stratocaster's
    'bridgeStiffness': {
        'value': 1.33e6, 'unit': 'N/m', 'status': 'derived',
        'source': 'Fleischer 2001 (2nd ed.): a hardtail Stratocaster bridge\'s |Y| rises to 0.0033 s/kg at 700 Hz - a spring, k = omega / |Y|'
    },
    'bridgeConductance': {
        'value': 3e-4, 'band': [1e-4, 5e-4], 'unit': 's/kg', 'status': 'estimated (published range)',
        'source': 'Zollner 7.x: bridge conductance 1e-4 to 5e-4 s/kg below 1 kHz (Les Paul and Stratocaster); Fleischer 2001: hardtail Strat below 0.001'
    },

    // The neck: a Stratocaster's bending and torsion modes, in situ (a seated player)
    'neckModes': {
        'value': [
            // frequency (Hz), damping ratio, peak conductance at the nut for E4 B3 G3 D3 A2 E2 (s/kg; null - derived)
            {'name': 'bending 1', 'frequency': 64, 'damping': 0.0293, 'shape': 1, 'nut': null},
            {'name': 'bending 2 (with torsion)', 'frequency': 196.5, 'damping': 0.0196, 'shape': 2, 'nut': [0.0092, null, 0.013, null, null, 0.020]},
            {'name': 'torsion (with bending 2)', 'frequency': 251.5, 'damping': 0.0274, 'shape': 2, 'nut': [0.013, null, null, null, null, null], 'torsion': true},
            {'name': 'bending 3', 'frequency': 458, 'damping': 0.0148, 'shape': 3, 'nut': [0.017, null, 0.013, null, null, null]}
        ],
        'unit': 'Hz, -, s/kg', 'status': 'published (frequencies, damping, nut peaks); derived (the strings between)',
        'source': 'Fleischer 2001 (2nd ed.): Strat SRV operating shapes 64, 193/200, 245/258, 458 Hz (fitting a hinged-free beam, 1 : 3.17 : 7.20); hardtail Strat nut |Y| peaks 0.013 s/kg at about 190 and 430 Hz (G3), E2 0.02 at 190 Hz, E4 0.013 at 230 Hz and 0.017 at 430 Hz. Fleischer 2006, Tab. XXIV: a Squier Strat\'s modal damping 2.93, 1.96, 2.74, 1.48 %. The strings between are a bending-plus-torsion split of the measured peaks (derived)'
    },
    'neckInPlane': {
        'value': {'frequencyRatio': 1.9, 'conductanceRatio': 0.5}, 'unit': '-', 'status': 'published',
        'source': 'Fleischer 2001: in-plane conductance about half the vertical, at about 1.9 times the frequency'
    },
    'neckBeamLength': {
        'value': 0.935, 'band': [0.82, 1.05], 'unit': 'm', 'status': 'estimated (published range)',
        'source': 'the hinged-free beam (pinned at the bridge) whose nodes fall where Fleischer observed a Les Paul\'s (208 Hz: the bridge and the 10th fret; 445 Hz: the bridge, the 12th and the 2nd fret) - 0.80, 1.02, and 0.91 m, scaled from 0.629 m to 0.648 m'
    },
    'stringSpacingNut': {'value': 35.25e-3, 'unit': 'm (E2 to E4)', 'status': 'specified', 'source': 'Fender pre-slotted Strat/Tele nut, Thomann listing: "Stringspacing E-e: 35.25 mm"'},

    // The pickup: Zollner's Fender Stratocaster '72 (#17492)
    'pickupPosition': {
        'value': [0.038, 0.041, 0.045, 0.046, 0.049, 0.049], 'unit': 'm from the saddle', 'status': 'published',
        'source': 'Mohamad, Dixon & Harte 2017, Table I - a Squier Stratocaster\'s bridge pickup (slanted), per string'
    },
    'pickupHeight': {
        'value': [2.0e-3, 2.08e-3, 2.16e-3, 2.24e-3, 2.32e-3, 2.4e-3], 'unit': 'm (string to pole, fretted at the last fret)', 'status': 'specified',
        'source': 'Fender owner\'s manual: Vintage Style pickups 6/64" (2.4 mm) bass side, 5/64" (2 mm) treble side (the strings between, a line)'
    },
    'pickupCircuit': {
        'value': {'R': 5880, 'L': 2.19, 'Rq': 1.0e6, 'C': 133e-12}, 'unit': 'Ohm, H, Ohm, F', 'status': 'published',
        'source': 'Zollner, Physics of the Electric Guitar 5.15 p. 5-171 / Z53 Abb. 1: Fender Stratocaster \'72 #17492 - (L || Rq) + R, || C, measured'
    },
    'pickupFluxLaw': {
        'value': {'Delta': 4.3e-3}, 'unit': 'm', 'status': 'published',
        'source': 'Zollner 5.8: the Strat\'s flux "Phi = K0 + K1 (Delta + d + x(t))^-1, Delta = 4,3 mm" - the voltage is proportional to the string\'s velocity times ((Delta + d) / (Delta + d - x))^2'
    },
    'pickupAperture': {
        'value': {'k0': 1176, 'power': 1.26}, 'unit': '1/m, - (the loss exp(-(k / k0)^power) at the wavenumber k)', 'status': 'derived',
        'source': 'Zollner 5.4.4, Fig. 5.4.22: a Strat pickup at 2 mm loses 1.5 dB at 5 kHz and 6 dB at 15 kHz on the E2 string (wavenumbers 294 and 881 1/m) - the curve through the two points. (A Gaussian window with Zollner\'s -6 dB width, +-2.75 mm, failed this check: it loses 18 dB at 15 kHz)'
    },
    'pickupInPlane': {
        'value': 0.1, 'unit': '- (re the normal direction)', 'status': 'published',
        'source': 'Zollner 5.11: motion parallel to the pickup gives about 1/10 of the output (-20 dB)'
    },
    'volumePot': {'value': 250e3, 'unit': 'Ohm', 'status': 'specified', 'source': 'Fender American Standard Stratocaster parts list: "Control, 250K, Volume/Tone"'},
    'cable': {'value': 390e-12, 'unit': 'F', 'status': 'specified', 'source': 'ours: 3 m of Mogami W2524, 130 pF/m (Mogami specification)'},
    'input': {'value': {'R': 1.0e6, 'C': 0}, 'unit': 'Ohm, F', 'status': 'specified', 'source': 'ours: a 1 MOhm instrument input (e.g. Focusrite Scarlett 2i2: "Impedance 1MOhm"), no added capacitance'},

    // The player
    'pluckPosition': {
        'value': 0.09, 'band': [0.06, 0.12], 'unit': 'm from the saddle', 'status': 'estimated (published range)',
        'source': 'Zollner 1.5.1: "location of picking is about 6 - 10 cm from the bridge"; Pate et al. 2014: "a typical distance of 12 cm from the bridge"'
    },
    'pluckForce': {
        'value': {'pp': 1.5, 'mf': 3.5, 'ff': 7.5}, 'band': {'pp': [1, 2], 'mf': [2, 5], 'ff': [5, 10]}, 'unit': 'N', 'status': 'estimated (published range)',
        'source': 'Zollner 1.5: typical picking forces 1 - 5 N, "often reach 5 N (or even 10 N occasionally)", and "2 N forms the limit of linear operation" - the dynamics divided between these anchors'
    },
    'releaseTime': {
        'value': 0.7e-3, 'band': [0.4e-3, 1.0e-3], 'unit': 's', 'status': 'estimated (published range)',
        'source': 'the pick slipping off the string: about 0.4 - 0.5 ms (a fingertip, Pavlidou; Woodhouse 2004\'s synthesis), and within "the very last millisecond" (Zollner 1.5)'
    },
    'releaseAngle': {
        'value': 25, 'band': [7, 43], 'unit': 'degrees from the fretboard plane', 'status': 'estimated (published range)',
        'source': 'the measured initial angles of plucked strings: 7 - 43 degrees across ten harpists (Chadefaux et al. JASA 2012); a harpsichord plectrum 17 - 20 degrees (Chadefaux, Le Carrou et al. SMAC 2013); a plastic plectrum on a bass guitar about 20 degrees (Mustonen et al. ISMA 2014, read from its figure); a classical guitar\'s free stroke about 20 degrees and rest stroke about 58 (Pavlidou 1997, via Scherrer & Depalle 2011). No survey of pick strokes on an electric guitar is published'
    }
};

// A part's value at a variant: 'centre' (every value at its centre), or [name, 'low' | 'high'] - one part at one end
export function partValue(name, variant = 'centre') {
    const part = PARTS[name];
    if (Array.isArray(variant) && variant[0] === name && part.band !== undefined) {
        const end = variant[1] === 'low' ? 0 : 1;
        if (Array.isArray(part.value)) {
            return part.value.map((value, ix) => (part.band[ix][end] ?? value));
        }
        if (typeof part.value === 'object' && !Array.isArray(part.band)) {
            return Object.fromEntries(Object.keys(part.value).map((key) => [key, part.band[key][end]]));
        }
        if (typeof part.value === 'object') {
            return {...part.value, 'scale': part.band[end]};
        }
        return part.band[end];
    }
    return part.value;
}

// The banded parts - each is scored at both ends
export const BANDED = Object.keys(PARTS).filter((name) => PARTS[name].band !== undefined);
