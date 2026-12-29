// A one-dimensional beam's bending modes - the solver of the neck's construction (neck.js builds the guitar's beam):
// segments of beam elements (Hermite cubics, consistent masses - Timoshenko's, with a segment's shear stiffness and
// rotary inertia, else Euler - Bernoulli's), each with its section's properties at its middle, joined rigidly or by rotational springs, with point masses; free at both ends. The generalized
// eigenproblem K phi = omega^2 M phi is solved densely (../eigen.js) - a few hundred degrees of freedom, milliseconds. Each
// mode's damping is its strain energy's parts' loss factors, weighted by their shares (half of it - a damping ratio).
//
// Positions are from the bridge (the saddles), toward the headstock (m).
//
// beamModes({segments, masses, jointLoss, size, count}) -> {modes: [{frequency, damping, energy, phi(x)}], mass, dofs}

import {generalizedEigen} from '../eigen.js';

// A beam element's stiffness and consistent mass matrices (DOFs: w1, theta1, w2, theta2). With its shear stiffness
// (kGA - the section's shear modulus times its shear area) the element is Timoshenko's - its stiffness the
// shear-flexible two-node element's (Przemieniecki's: phi = 12 EI / (kGA h^2)); without it, Euler - Bernoulli's - and
// with its rotary inertia (rhoI), the rotations' consistent mass is added (Przemieniecki's).
function elementMatrices(EI, rhoA, h, kGA = Infinity, rhoI = 0) {
    const phi = 12 * EI / (kGA * h * h);
    const k = EI / ((1 + phi) * h ** 3), m = rhoA * h / 420;
    const K = [[12 * k, 6 * h * k, -12 * k, 6 * h * k], [6 * h * k, (4 + phi) * h * h * k, -6 * h * k, (2 - phi) * h * h * k],
        [-12 * k, -6 * h * k, 12 * k, -6 * h * k], [6 * h * k, (2 - phi) * h * h * k, -6 * h * k, (4 + phi) * h * h * k]];
    const M = [[156 * m, 22 * h * m, 54 * m, -13 * h * m], [22 * h * m, 4 * h * h * m, 13 * h * m, -3 * h * h * m],
        [54 * m, 13 * h * m, 156 * m, -22 * h * m], [-13 * h * m, -3 * h * h * m, -22 * h * m, 4 * h * h * m]];
    const r = rhoI / (30 * h);
    const R = [[36, 3 * h, -36, 3 * h], [3 * h, 4 * h * h, -3 * h, -h * h], [-36, -3 * h, 36, -3 * h], [3 * h, -h * h, -3 * h, 4 * h * h]];
    return {K, 'M': M.map((row, i) => row.map((x, j) => x + r * R[i][j]))};
}

// A beam's modes: its segments (each {from, to, EI(x), rhoA(x), part}, and its kGA(x) and rhoI(x) for Timoshenko's), each joined to the next rigidly, or by a
// rotational spring ({stiffness} - a segment's "joint", with its start); point masses ([x, kg]); each segment's loss
// factor at a position (its "loss(x)"), and the joints' ("jointLoss"). Elements of about "size" (m). A mode's damping
// ratio is half of its loss factor: its strain energy's shares' (each element's, and the joints') loss factors.
export function beamModes({segments, masses = [], jointLoss = 0, size = 0.01, count = 6}) {
    // The nodes: each segment's own, sharing its displacement with the previous segment's last; a joint's rotation is
    // its own
    const elements = [], nodes = [];
    let dof = 0;
    const joints = [];
    for (const [sx, segment] of segments.entries()) {
        const n = Math.max(1, Math.round((segment.to - segment.from) / size));
        const h = (segment.to - segment.from) / n;
        for (let k = 0; k <= n; k++) {
            const x = segment.from + k * h;
            if (k === 0 && sx > 0) {
                const previous = nodes[nodes.length - 1];
                if (segment.joint) {
                    const node = {x, 'w': previous.w, 'theta': dof++};
                    joints.push({'a': previous.theta, 'b': node.theta, ...segment.joint});
                    nodes.push(node);
                } else {
                    nodes.push({...previous, 'shared': true});
                }
            } else {
                nodes.push({x, 'w': dof++, 'theta': dof++});
            }
            if (k > 0) {
                const xm = x - h / 2;
                elements.push({
                    'a': nodes[nodes.length - 2], 'b': nodes[nodes.length - 1], h, 'EI': segment.EI(xm), 'rhoA': segment.rhoA(xm), 'part': segment.part,
                    'loss': segment.loss ? segment.loss(xm) : 0,
                    'kGA': segment.kGA ? segment.kGA(xm) : Infinity, 'rhoI': segment.rhoI ? segment.rhoI(xm) : 0
                });
            }
        }
    }
    const size2 = dof;
    const K = Array.from({'length': size2}, () => new Float64Array(size2));
    const M = Array.from({'length': size2}, () => new Float64Array(size2));
    for (const element of elements) {
        const {K: ke, M: me} = elementMatrices(element.EI, element.rhoA, element.h, element.kGA, element.rhoI);
        element.dofs = [element.a.w, element.a.theta, element.b.w, element.b.theta];
        element.K = ke;
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                K[element.dofs[i]][element.dofs[j]] += ke[i][j];
                M[element.dofs[i]][element.dofs[j]] += me[i][j];
            }
        }
    }
    for (const joint of joints) {
        K[joint.a][joint.a] += joint.stiffness;
        K[joint.b][joint.b] += joint.stiffness;
        K[joint.a][joint.b] -= joint.stiffness;
        K[joint.b][joint.a] -= joint.stiffness;
    }
    // A point mass: on the displacement of the nearest node
    const unique = nodes.filter((node) => !node.shared);
    for (const [x, mass] of masses) {
        const nearest = unique.reduce((best, node) => (Math.abs(node.x - x) < Math.abs(best.x - x) ? node : best));
        M[nearest.w][nearest.w] += mass;
    }
    const {values, vectors} = generalizedEigen(K, M);
    // The elastic modes (the free beam's two rigid motions have none of its stiffness)
    const modes = [];
    for (let k = 0; k < values.length && modes.length < count; k++) {
        const omega2 = values[k];
        if (omega2 < (2 * Math.PI * 1) ** 2) { continue; }
        const x = vectors[k];
        // Each part's strain energy (its share of the mode's), and the joints' - and the energy lost, each element's at
        // its loss factor
        const energy = {};
        let lost = 0;
        for (const element of elements) {
            const u = element.dofs.map((d) => x[d]);
            let e = 0;
            for (let i = 0; i < 4; i++) { for (let j = 0; j < 4; j++) { e += u[i] * element.K[i][j] * u[j]; } }
            energy[element.part] = (energy[element.part] ?? 0) + e / 2;
            lost += element.loss * e / 2;
        }
        for (const joint of joints) {
            const e = joint.stiffness * (x[joint.a] - x[joint.b]) ** 2 / 2;
            energy.joint = (energy.joint ?? 0) + e;
            lost += jointLoss * e;
        }
        const total = Object.values(energy).reduce((sum, e) => sum + e, 0);
        for (const part of Object.keys(energy)) { energy[part] /= total; }
        const xi = lost / total / 2;
        // The displacement at a point - Hermite's interpolation in its element
        const phi = (at) => {
            const element = elements.find((el) => at >= el.a.x - 1e-12 && at <= el.b.x + 1e-12) ??
                (at < elements[0].a.x ? elements[0] : elements[elements.length - 1]);
            const t = Math.min(Math.max((at - element.a.x) / element.h, 0), 1), h = element.h;
            const [w1, t1, w2, t2] = element.dofs.map((d) => x[d]);
            return (1 - 3 * t * t + 2 * t ** 3) * w1 + h * (t - 2 * t * t + t ** 3) * t1 + (3 * t * t - 2 * t ** 3) * w2 + h * (t ** 3 - t * t) * t2;
        };
        modes.push({'frequency': Math.sqrt(omega2) / (2 * Math.PI), 'damping': xi, energy, phi});
    }
    const mass = elements.reduce((sum, el) => sum + el.rhoA * el.h, 0) + masses.reduce((sum, [, m]) => sum + m, 0);
    return {modes, mass, 'dofs': size2};
}
