// A struck bar instrument's parts, but for its bars (bar.js) and their radiation (bem.js) - its steel's thermoelastic loss,
// its mallet, and its resonator's walls' losses (structure.js computes an instrument's structure with them). Nothing here
// is measured from a recording, or fitted to one.
import {bendingModes} from './bar.js';

const SHAFT_ELEMENTS = 40;


// A mode's thermoelastic loss factor (Zener) - its relaxation across the bar's depth
export function thermoelasticLoss(material, thermal, thickness, frequency) {
    const {alpha, conductivity, heat, temperature} = thermal;
    const strength = material.E * alpha * alpha * temperature / (material.rho * heat);
    const relaxation = thickness ** 2 / (Math.PI ** 2 * conductivity / (material.rho * heat));
    const wt = 2 * Math.PI * frequency * relaxation;
    return strength * wt / (1 + wt * wt);
}


/** The radiation of a sphere moving at velocity U - its power over U^2 / 2 (Morse: an oscillating sphere) */
export function sphereResistance(air, radius, frequency) {
    const ka = 2 * Math.PI * frequency / air.c0 * radius;
    return air.rho0 * air.c0 * (4 * Math.PI * radius * radius / 3) * ka ** 4 / (4 + ka ** 4);
}


/**
 * A box's walls' losses at a frequency, as a resistance on its plug (N s/m) - the power its walls take from its air at a
 * uniform pressure p (the plug's displacement x makes p = rho0 c0^2 S x / V), as P = R |dx/dt|^2 / 2:
 *
 * - the air's boundary layers on the walls - its thermal one (the walls hold their temperature, so the air near them is
 *   compressed isothermally - a compliance's loss factor (gamma - 1) delta_t A / (2 V), delta_t its thermal depth)
 * - the walls' vibration - each wall a thin orthotropic wooden plate (its grain along its longer side), simply supported
 *   at its edges, driven by the box's uniform pressure: its odd-odd modes, each a damped oscillator (its wood's loss
 *   factor), and the power they take, (omega / 2) sum |F_mn|^2 / M_mn eta w_mn^2 / ((w_mn^2 - w^2)^2 + eta^2 w_mn^4)
 *   (the power its vibration radiates outward is a part of it, and a small one, left in)
 *
 * @returns {number} The resistance
 */
export function wallLosses(air, walls, inner, area, volume, frequency) {
    const omega = 2 * Math.PI * frequency;
    const pressurePerVelocity = air.rho0 * air.c0 ** 2 * area / (omega * volume);
    const innerArea = 2 * (inner.length * inner.width + inner.length * inner.depth + inner.width * inner.depth);
    const deltaT = Math.sqrt(2 * air.conductivity / (air.rho0 * air.heat * omega));
    const thermalLoss = (air.gamma - 1) * deltaT * innerArea / (2 * volume);
    const stiffness = air.rho0 * air.c0 ** 2 * area * area / volume;
    const thermal = stiffness * thermalLoss / omega;
    // each wall - two of each size, the top's less its slot (a small part - left in)
    const {wood, thickness} = walls;
    const plate = (sideA, sideB) => {
        // a is along the grain
        const [longer, shorter] = sideA >= sideB ? [sideA, sideB] : [sideB, sideA];
        const rigidity = (modulus) => modulus * thickness ** 3 / 12;
        const [D1, D2] = [
            rigidity(wood.EL) / (1 - wood.nuLR * wood.nuLR * wood.ER / wood.EL),
            rigidity(wood.ER) / (1 - wood.nuLR * wood.nuLR * wood.ER / wood.EL)
        ];
        const D3 = D1 * wood.nuLR * wood.ER / wood.EL + 2 * wood.GLR * thickness ** 3 / 12;
        const mass = wood.rho * thickness * longer * shorter / 4;
        let power = 0;
        for (let waves = 1; waves <= 41; waves += 2) {
            for (let crossWaves = 1; crossWaves <= 41; crossWaves += 2) {
                const [km, kn] = [waves * Math.PI / longer, crossWaves * Math.PI / shorter];
                const wmn2 = (D1 * km ** 4 + 2 * D3 * km * km * kn * kn + D2 * kn ** 4) / (wood.rho * thickness);
                const force = longer * shorter * 4 / (Math.PI * Math.PI * waves * crossWaves);
                power += force * force / mass * wood.loss * wmn2 / ((wmn2 - omega * omega) ** 2 + (wood.loss * wmn2) ** 2);
            }
        }
        // the power at a unit pressure is (omega / 2) power, so the resistance on the plug is 2 P / |v|^2
        return omega * power * pressurePerVelocity ** 2;
    };
    return thermal + (2 * plate(inner.length, inner.width) + 2 * plate(inner.length, inner.depth) + 2 * plate(inner.width, inner.depth));
}


/**
 * A mallet - a head (a sphere: {radius, mass}) at the tip of a round shaft ({length, radius, E, G, rho, nu, loss}), held at
 * its other end ("grip" from that end, a dashpot of "hand" N s/m - the hand's grip), swung about its grip
 *
 * @returns {function} A strike's mallet (bar.js's strike), of its speed - its modes (the shaft's, with the head a point mass at
 *     its tip), each one's shape at the head, its loss factor (the wood's, and the hand's), and its velocity before the
 *     strike (the swing's - a rigid rotation about the grip, which only the two rigid modes have)
 */
export function shaftMallet(head, shaft, contact, grip, hand) {
    const tip = shaft.length;
    const modes = bendingModes(shaft, SHAFT_ELEMENTS, {'m': head.mass, 'J': 2 / 5 * head.mass * head.radius ** 2});
    const loss = ({frequency, shape}) => (frequency === 0 ? 0 : shaft.loss + hand * shape(grip) ** 2 / (2 * Math.PI * frequency));
    // the swing - velocity v(s) = speed (s - grip) / (tip - grip), a rigid motion: the two rigid modes' combination
    const at0 = modes.slice(0, 2).map(({shape}) => shape(0));
    const atTip = modes.slice(0, 2).map(({shape}) => shape(tip));
    const swing = (speed) => {
        const v0 = speed * (0 - grip) / (tip - grip);
        const det = at0[0] * atTip[1] - at0[1] * atTip[0];
        return [(v0 * atTip[1] - speed * at0[1]) / det, (at0[0] * speed - atTip[0] * v0) / det];
    };
    return (speed) => {
        const velocities = swing(speed);
        return {
            'modes': modes.map((mode, ix) => ({
                'frequency': mode.frequency, 'at': mode.shape(tip), 'velocity': velocities[ix] ?? 0, 'loss': loss(mode)
            })),
            contact
        };
    };
}


/** A rigid mallet's head (a felt hammer's) - a strike's mallet, of its speed: one mode, its mass */
export const rigidMallet = (head, contact) => (speed) => (
    {'modes': [{'frequency': 0, 'at': 1 / Math.sqrt(head.mass), 'velocity': speed * Math.sqrt(head.mass), 'loss': 0}], contact}
);
