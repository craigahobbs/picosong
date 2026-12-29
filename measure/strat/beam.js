// A one-dimensional beam's bending modes - the solver of the neck's construction (neck.js builds the guitar's beam):
// segments of beam elements (Hermite cubics, consistent masses - Timoshenko's, with a segment's shear stiffness and
// rotary inertia, else Euler - Bernoulli's), each with its section's properties at its middle, joined rigidly or by
// rotational springs, with point masses; free at both ends. The generalized eigenproblem K phi = omega^2 M phi is
// solved densely (../eigen.js) - a few hundred degrees of freedom, milliseconds. Each mode's damping is its strain
// energy's parts' loss factors, weighted by their shares (half of it - a damping ratio).
//
// Positions are from the bridge (the saddles), toward the headstock (m).
//
// beamModes({segments, masses, jointLoss, size, count}) -> {modes: [{frequency, damping, energy, phi(x)}], mass, dofs}

import {generalizedEigen} from '../eigen.js';

// A beam element's stiffness and consistent mass matrices (DOFs: w1, theta1, w2, theta2). With its shear stiffness
// (kGA - the section's shear modulus times its shear area) the element is Timoshenko's - its stiffness the
// shear-flexible two-node element's (Przemieniecki's: phi = 12 EI / (kGA h^2)); without it, Euler - Bernoulli's - and
// with its rotary inertia (rhoI), the rotations' consistent mass is added (Przemieniecki's).
function elementMatrices(EI, rhoA, span, kGA = Infinity, rhoI = 0) {
    const phi = 12 * EI / (kGA * span * span);
    const stiff = EI / ((1 + phi) * span ** 3), mass = rhoA * span / 420;
    const stiffness = [[12 * stiff, 6 * span * stiff, -12 * stiff, 6 * span * stiff], [
        6 * span * stiff, (4 + phi) * span * span * stiff, -6 * span * stiff, (2 - phi) * span * span * stiff
    ],
        [-12 * stiff, -6 * span * stiff, 12 * stiff, -6 * span * stiff], [
            6 * span * stiff, (2 - phi) * span * span * stiff, -6 * span * stiff, (4 + phi) * span * span * stiff
        ]];
    const masses = [[156 * mass, 22 * span * mass, 54 * mass, -13 * span * mass], [
        22 * span * mass, 4 * span * span * mass, 13 * span * mass, -3 * span * span * mass
    ],
        [54 * mass, 13 * span * mass, 156 * mass, -22 * span * mass], [
            -13 * span * mass, -3 * span * span * mass, -22 * span * mass, 4 * span * span * mass
        ]];
    const rotary = rhoI / (30 * span);
    const rotaries = [
        [36, 3 * span, -36, 3 * span], [3 * span, 4 * span * span, -3 * span, -span * span], [-36, -3 * span, 36, -3 * span],
        [3 * span, -span * span, -3 * span, 4 * span * span]
    ];
    return {'K': stiffness, 'M': masses.map((row, ixRow) => row.map((value, ixColumn) => value + rotary * rotaries[ixRow][ixColumn]))};
}

// A beam's modes: its segments (each {from, to, bending(x) - its EI - rhoA(x), part}, and its kGA(x) and rhoI(x) for
// Timoshenko's), each joined to the next rigidly, or by a rotational spring ({stiffness} - a segment's "joint", with
// its start); point masses ([x, kg]); each segment's loss factor at a position (its "loss(x)"), and the joints'
// ("jointLoss"). Elements of about "size" (m). A mode's damping ratio is half of its loss factor: its strain energy's
// shares' (each element's, and the joints') loss factors.
export function beamModes({segments, masses = [], jointLoss = 0, size = 0.01, count = 6}) {
    // The nodes: each segment's own, sharing its displacement with the previous segment's last; a joint's rotation is
    // its own
    const elements = [], nodes = [];
    let dof = 0;
    const joints = [];
    for (const [sx, segment] of segments.entries()) {
        const pieces = Math.max(1, Math.round((segment.to - segment.from) / size));
        const span = (segment.to - segment.from) / pieces;
        for (let ix = 0; ix <= pieces; ix++) {
            const place = segment.from + ix * span;
            if (ix === 0 && sx > 0) {
                const previous = nodes[nodes.length - 1];
                if (segment.joint) {
                    const node = {'x': place, 'w': previous.w, 'theta': dof++};
                    joints.push({'a': previous.theta, 'b': node.theta, ...segment.joint});
                    nodes.push(node);
                } else {
                    nodes.push({...previous, 'shared': true});
                }
            } else {
                nodes.push({'x': place, 'w': dof++, 'theta': dof++});
            }
            if (ix > 0) {
                const xm = place - span / 2;
                elements.push({
                    'a': nodes[nodes.length - 2], 'b': nodes[nodes.length - 1], 'h': span,
                    'EI': segment.bending(xm), 'rhoA': segment.rhoA(xm), 'part': segment.part,
                    'loss': segment.loss ? segment.loss(xm) : 0,
                    'kGA': segment.kGA ? segment.kGA(xm) : Infinity, 'rhoI': segment.rhoI ? segment.rhoI(xm) : 0
                });
            }
        }
    }
    const size2 = dof;
    const stiffness = Array.from({'length': size2}, () => new Float64Array(size2));
    const massMatrix = Array.from({'length': size2}, () => new Float64Array(size2));
    for (const element of elements) {
        const {K: ke, M: me} = elementMatrices(element.EI, element.rhoA, element.h, element.kGA, element.rhoI);
        element.dofs = [element.a.w, element.a.theta, element.b.w, element.b.theta];
        element.stiffness = ke;
        for (let row = 0; row < 4; row++) {
            for (let column = 0; column < 4; column++) {
                stiffness[element.dofs[row]][element.dofs[column]] += ke[row][column];
                massMatrix[element.dofs[row]][element.dofs[column]] += me[row][column];
            }
        }
    }
    for (const joint of joints) {
        stiffness[joint.a][joint.a] += joint.stiffness;
        stiffness[joint.b][joint.b] += joint.stiffness;
        stiffness[joint.a][joint.b] -= joint.stiffness;
        stiffness[joint.b][joint.a] -= joint.stiffness;
    }
    // A point mass: on the displacement of the nearest node
    const unique = nodes.filter((node) => !node.shared);
    for (const [place, mass] of masses) {
        const nearest = unique.reduce((best, node) => (Math.abs(node.x - place) < Math.abs(best.x - place) ? node : best));
        massMatrix[nearest.w][nearest.w] += mass;
    }
    const {values, vectors} = generalizedEigen(stiffness, massMatrix);
    // The elastic modes (the free beam's two rigid motions have none of its stiffness)
    const modes = [];
    for (let ix = 0; ix < values.length && modes.length < count; ix++) {
        const omega2 = values[ix];
        if (omega2 < (2 * Math.PI * 1) ** 2) { continue; }
        const shape = vectors[ix];
        // Each part's strain energy (its share of the mode's), and the joints' - and the energy lost, each element's at
        // its loss factor
        const energy = {};
        let lost = 0;
        for (const element of elements) {
            const moves = element.dofs.map((ixDof) => shape[ixDof]);
            let strain = 0;
            for (let row = 0; row < 4; row++) {
                for (let column = 0; column < 4; column++) { strain += moves[row] * element.stiffness[row][column] * moves[column]; }
            }
            energy[element.part] = (energy[element.part] ?? 0) + strain / 2;
            lost += element.loss * strain / 2;
        }
        for (const joint of joints) {
            const strain = joint.stiffness * (shape[joint.a] - shape[joint.b]) ** 2 / 2;
            energy.joint = (energy.joint ?? 0) + strain;
            lost += jointLoss * strain;
        }
        const total = Object.values(energy).reduce((sum, value) => sum + value, 0);
        for (const part of Object.keys(energy)) { energy[part] /= total; }
        const xi = lost / total / 2;
        // The displacement at a point - Hermite's interpolation in its element
        const phi = (at) => {
            const element = elements.find((el) => at >= el.a.x - 1e-12 && at <= el.b.x + 1e-12) ??
                (at < elements[0].a.x ? elements[0] : elements[elements.length - 1]);
            const part = Math.min(Math.max((at - element.a.x) / element.h, 0), 1), span = element.h;
            const [w1, t1, w2, t2] = element.dofs.map((ixDof) => shape[ixDof]);
            return (1 - 3 * part * part + 2 * part ** 3) * w1 + span * (part - 2 * part * part + part ** 3) * t1 +
                (3 * part * part - 2 * part ** 3) * w2 + span * (part ** 3 - part * part) * t2;
        };
        modes.push({'frequency': Math.sqrt(omega2) / (2 * Math.PI), 'damping': xi, energy, phi});
    }
    const mass = elements.reduce((sum, el) => sum + el.rhoA * el.h, 0) + masses.reduce((sum, [, weight]) => sum + weight, 0);
    return {modes, mass, 'dofs': size2};
}
