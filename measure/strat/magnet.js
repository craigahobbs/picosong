// The magnets' pull (the magnet part - lib/instruments/stringModel.js's magnetPulls): its linear effect on a note's
// modes, exactly - the z modes with each pole's negative stiffness at its position (a point spring: the modes are
// coupled), solved as an eigenproblem; the y modes are unchanged. A partial's split is its z mode's shift - the beat
// between the two directions' motions that the pull makes.
//
// magnetSplit(inst, ix, fret, partials, options) -> [{n, frequency (the unpulled z mode's, Hz), shift (Hz - negative)}, ...]
// options: noteModes's, and "poles" - the pickups whose poles' stiffness counts (their position constants' names -
// pickupPosition, pickupPositionMiddle, pickupPositionNeck; all of them by default): one pickup's share of the split,
// the string where all of the poles hold it

import {magnetPulls, noteModes} from '../../lib/instruments/stringModel.js';
import {symmetricEigen} from '../eigen.js';

export function magnetSplit(inst, ix, fret, partials = [1, 2, 3], options = {}) {
    const {poles = null, ...modeOptions} = options;
    const {'s': str, 'L': length, modes} = noteModes(inst, ix, fret, {'noLoss': true, ...modeOptions});
    const counted = poles === null ? null : poles.filter((name) => inst.has(name)).map((name) => inst.value(name)[ix]);
    const pulls = magnetPulls(inst, ix, fret).map((pull) => (
        counted === null || counted.includes(pull.x) ? pull : {...pull, 'stiffness': 0}
    ));
    const zModes = modes.filter((mode) => mode.direction === 'z');
    const mass = str.mu * length / 2;
    // The modes' stiffness over their mass (each mode's own, omega^2, and the poles' springs between them)
    const shapes = pulls.map((pull) => zModes.map((mode) => Math.sin(mode.k * pull.x)));
    const matrix = zModes.map((mi, row) => zModes.map((mj, column) => (row === column ? mi.omega ** 2 : 0) +
        pulls.reduce((sum, pull, px) => sum + pull.stiffness / mass * shapes[px][row] * shapes[px][column], 0)));
    const {values} = symmetricEigen(matrix, false);
    return partials.map((number) => {
        const mode = zModes[number - 1];
        const nearest = [...values].reduce((best, other) => (
            Math.abs(other - mode.omega ** 2) < Math.abs(best - mode.omega ** 2) ? other : best
        ));
        return {'n': number, 'frequency': mode.frequency, 'shift': (Math.sqrt(nearest) - mode.omega) / (2 * Math.PI)};
    });
}
