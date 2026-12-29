// The neck's modes from its construction - the whole guitar as one beam (beam.js), its bending modes normal to the
// fingerboard, each as a mass-normalized shape table (the engine's general mode-shape table: a mode's "table"), and the
// neck's measured torsion modes after them (no torsion model). A layer above the engine: an instrument's neckModes is
// derived from its construction's constants (instrument.js's derivations), so the engine's input is unchanged.
//
// The beam, from the tail of the body to the tip of the headstock (positions from the bridge - the saddles):
//
// - the body: a uniform beam from its tail to the neck pocket's end (the neck's joint), its mass and thickness the
//   construction's, its width from them (its mass over its density, thickness, and length), with the heel's mass in it
//   (the heel is clamped in the pocket); the bridge's mass at the saddles, and the pickguard's (its pickups and its
//   pots) spread over the pickups;
// - the joint: a rotational spring, with its own loss, at the pocket's end (the neck's joint fret);
// - the neck: tapered - its width linear in position (the nut's, the 12th fret's), its thickness at the board (linear
//   in position through the 1st and the 12th frets' - the measure of a neck's thickness), a fingerboard of its own wood
//   and thickness on a half-elliptical back (the profile's "C"), its steel truss rod (at the neutral axis - its own
//   bending only) from the heel's end to the 1st fret, and its frets (each a mass: the fret wire's section across the
//   neck's width);
// - the headstock: a uniform plate of the neck's wood beyond the nut, with its tuners' masses.
//
// Each segment is a Timoshenko beam - wood is soft in shear (maple's E_L / G_LR is about 9), so a neck's shear
// deflection lowers its higher modes; its section's shear modulus is the neck wood's (the board's in the same ratio to
// its modulus), its shear coefficient a rectangle's.
//
// Each part's damping is its wood's (a loss factor - a damping ratio of half of it), the neck's section's two woods
// weighted by their shares of its bending stiffness, and the joint's; a mode's damping is its strain energy's shares'.
// Free - the player's hold changes the modes little (Pate 2014 ch. 9: the strings at tension move them under 1%; the
// strings' compression of the neck is left out, too); the fretting hand is the hand part's.
//
// neckBeamModes(value) -> [{name, frequency, damping, table: {from, step, values}}, ...] (value: a constant's value by
// name - an Instrument's value). guitarBeam(value) -> the beam's modes, with their energies and shapes (for the
// workbench's benchmark).

import {beamModes} from './beam.js';

// The beam's elements' size, and the bending modes kept - named as the hand part's ratios name the neck's modes
const ELEMENT = 0.01;
export const BENDING_NAMES = ['bending 1', 'bending 2 (with torsion)', 'bending 3'];
// The shape tables: from a little nearer the bridge than the highest fret, to a little beyond the nut, every 5 mm
const TABLE_FROM = 0.1, TABLE_BEYOND_NUT = 0.02, TABLE_STEP = 0.005;
// A section's shear coefficient - a rectangle's (Timoshenko's beam)
const SHEAR_COEFFICIENT = 5 / 6;


// A half-ellipse's area, its centroid's depth below its flat side, and its second moment about its centroid (semi-axes
// a across, b deep)
function halfEllipse(halfWidth, height) {
    const area = Math.PI * halfWidth * height / 2;
    const depth = 4 * height / (3 * Math.PI);
    return {area, depth, 'I': Math.PI * halfWidth * height ** 3 / 8 - area * depth * depth};
}


// The neck's section at a position: its bending stiffness, its mass per length, and its loss (its two woods' loss
// factors, weighted by their shares of its stiffness)
export function neckSection(value, place) {
    const nut = nutPosition(value);
    const fret = (number) => nut * 2 ** (-number / 12);
    const along = (atNut, at12) => atNut + (at12 - atNut) * (nut - place) / (nut - fret(12));
    const width = along(value('neckWidthNut'), value('neckWidth12'));
    const t1 = value('neckThickness1'), t12 = value('neckThickness12');
    const thickness = t1 + (t12 - t1) * (fret(1) - place) / (fret(1) - fret(12));
    const tb = value('fingerboardThickness');
    // The board above the back's flat side (y up from the flat side), the back below it
    const back = halfEllipse(width / 2, thickness - tb);
    const parts = [
        {
            'E': value('boardModulus'), 'rho': value('boardDensity'), 'loss': value('boardLoss'), 'A': width * tb, 'y': tb / 2,
            'I': width * tb ** 3 / 12
        },
        {'E': value('neckModulus'), 'rho': value('neckDensity'), 'loss': value('neckLoss'), 'A': back.area, 'y': -back.depth, 'I': back.I}
    ];
    const neutral = parts.reduce((sum, part) => sum + part.E * part.A * part.y, 0) / parts.reduce((sum, part) => sum + part.E * part.A, 0);
    const stiffness = parts.map((part) => part.E * (part.I + part.A * (part.y - neutral) ** 2));
    const EI = stiffness.reduce((sum, each) => sum + each, 0);
    const loss = parts.reduce((sum, part, ix) => sum + part.loss * stiffness[ix], 0) / EI;
    const rhoA = parts.reduce((sum, part) => sum + part.rho * part.A, 0);
    // Its shear stiffness (each wood's shear modulus in the neck's ratio to its modulus, the section's shear
    // coefficient a rectangle's, 5/6) and its rotary inertia
    const shearRatio = value('neckShearModulus') / value('neckModulus');
    const kGA = SHEAR_COEFFICIENT * parts.reduce((sum, part) => sum + shearRatio * part.E * part.A, 0);
    const rhoI = parts.reduce((sum, part) => sum + part.rho * (part.I + part.A * (part.y - neutral) ** 2), 0);
    return {EI, rhoA, loss, kGA, rhoI, width, thickness};
}

// The nut's position: the strings' mean length (a string's saddle is its own, compensated)
export function nutPosition(value) {
    const length = value('length');
    return length.reduce((sum, each) => sum + each, 0) / length.length;
}


// The whole guitar's beam, and its modes (beam.js's): {modes, mass, joint, nut, segments}
export function guitarBeam(value, count = BENDING_NAMES.length + 1) {
    const nut = nutPosition(value);
    const fret = (number) => nut * 2 ** (-number / 12);
    const joint = fret(value('neckJointFret'));
    const heelEnd = joint - value('heelLength');
    const tail = -value('bodyTail');
    const rodArea = Math.PI * value('trussRodDiameter') ** 2 / 4;
    const rodI = Math.PI * value('trussRodDiameter') ** 4 / 64;
    const rodFrom = heelEnd, rodTo = fret(1);

    // The body: its width from its mass; the heel's mass added along the pocket
    const bodyLength = joint - tail, bodyThickness = value('bodyThickness');
    const bodyWidth = value('bodyMass') / (value('bodyDensity') * bodyThickness * bodyLength);
    const bodyEI = value('bodyModulus') * bodyWidth * bodyThickness ** 3 / 12;
    const bodyKGA = SHEAR_COEFFICIENT * value('bodyShearModulus') * bodyWidth * bodyThickness;
    const bodyRhoI = value('bodyDensity') * bodyWidth * bodyThickness ** 3 / 12;
    const bodyRhoA = value('bodyMass') / bodyLength;
    const heelRhoA = neckSection(value, (heelEnd + joint) / 2).rhoA;
    const segments = [
        {
            'from': tail, 'to': joint, 'part': 'body', 'bending': () => bodyEI, 'rhoA': (place) => (
                bodyRhoA + (place >= heelEnd ? heelRhoA : 0)
            ),
            'kGA': () => bodyKGA, 'rhoI': () => bodyRhoI, 'loss': () => value('bodyLoss')
        },
        {
            'from': joint, 'to': nut, 'part': 'neck',
            'joint': {'stiffness': value('jointStiffness')},
            'bending': (place) => neckSection(value, place).EI + (place >= rodFrom && place <= rodTo ? value('rodModulus') * rodI : 0),
            'rhoA': (place) => neckSection(value, place).rhoA + (place >= rodFrom && place <= rodTo ? value('rodDensity') * rodArea : 0),
            'kGA': (place) => neckSection(value, place).kGA, 'rhoI': (place) => neckSection(value, place).rhoI,
            'loss': (place) => neckSection(value, place).loss
        },
        {
            'from': nut, 'to': nut + value('headstockLength'), 'part': 'headstock',
            'bending': () => value('neckModulus') * value('headstockWidth') * value('headstockThickness') ** 3 / 12,
            'rhoA': () => value('neckDensity') * value('headstockWidth') * value('headstockThickness'),
            'kGA': () => SHEAR_COEFFICIENT * value('neckShearModulus') * value('headstockWidth') * value('headstockThickness'),
            'rhoI': () => value('neckDensity') * value('headstockWidth') * value('headstockThickness') ** 3 / 12,
            'loss': () => value('neckLoss')
        }
    ];

    // The point masses: the bridge (at the saddles), the pickguard (over the pickups - their positions' means), the
    // frets, and the tuners (evenly along the headstock, from 20% to 90% of its length)
    const masses = [[0, value('bridgeMass')]];
    const pickups = ['pickupPosition', 'pickupPositionMiddle', 'pickupPositionNeck'].map((name) => (
        value(name).reduce((sum, each) => sum + each, 0) / value(name).length
    ));
    for (const at of pickups) { masses.push([at, value('pickguardMass') / pickups.length]); }
    for (let number = 1; number <= value('fretCount'); number++) {
        masses.push([fret(number), value('fretDensity') * value('fretSection') * neckSection(value, fret(number)).width]);
    }
    for (let ix = 0; ix < 6; ix++) {
        masses.push([nut + value('headstockLength') * (0.2 + 0.7 * ix / 5), value('tunerMass')]);
    }

    const result = beamModes({segments, masses, 'size': ELEMENT, count, 'jointLoss': value('jointLoss')});
    return {...result, joint, nut, heelEnd, tail, segments};
}


// The neck's modes for the engine: the beam's bending modes (each with its shape's table, mass-normalized) and the
// neck's measured torsion modes
export function neckBeamModes(value) {
    const {modes, nut} = guitarBeam(value, BENDING_NAMES.length);
    const to = nut + TABLE_BEYOND_NUT;
    const count = Math.round((to - TABLE_FROM) / TABLE_STEP) + 1;
    const bending = modes.map((mode, ix) => ({
        'name': BENDING_NAMES[ix],
        'frequency': Number(mode.frequency.toPrecision(6)),
        'damping': Number(mode.damping.toPrecision(4)),
        'table': {
            'from': TABLE_FROM, 'step': TABLE_STEP,
            'values': Array.from({'length': count}, (unused, kx) => Number(mode.phi(TABLE_FROM + kx * TABLE_STEP).toPrecision(5)))
        }
    }));
    return [...bending, ...value('neckTorsionModes')];
}
