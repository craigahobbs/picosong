// A one-dimensional beam's bending modes - the solver of the neck's construction (neck.mjs builds the guitar's beam):
// segments of beam elements (Hermite cubics, consistent masses - Timoshenko's, with a segment's shear stiffness and
// rotary inertia, else Euler - Bernoulli's), each with its section's properties at its middle, joined rigidly or by rotational springs, with point masses; free at both ends. The generalized
// eigenproblem K phi = omega^2 M phi is solved through M's Cholesky factor (Householder's tridiagonal form, then the
// implicit QL - EISPACK's tred2 and tql2): a dense solver for a few hundred degrees of freedom, milliseconds. Each
// mode's damping is its strain energy's parts' loss factors, weighted by their shares (half of it - a damping ratio).
//
// Positions are from the bridge (the saddles), toward the headstock (m).
//
// beamModes({segments, masses, jointLoss, size, count}) -> {modes: [{frequency, damping, energy, phi(x)}], mass, dofs}

// A symmetric matrix's eigenvalues and eigenvectors (columns) - Householder's tridiagonal form, then the implicit QL
// (EISPACK tred2 / tql2)
export function symmetricEigen(matrix) {
    const n = matrix.length;
    const V = matrix.map((row) => [...row]);
    const d = new Float64Array(n), e = new Float64Array(n);
    for (let j = 0; j < n; j++) { d[j] = V[n - 1][j]; }
    for (let i = n - 1; i > 0; i--) {
        let scale = 0, h = 0;
        for (let k = 0; k < i; k++) { scale += Math.abs(d[k]); }
        if (scale === 0) {
            e[i] = d[i - 1];
            for (let j = 0; j < i; j++) { d[j] = V[i - 1][j]; V[i][j] = 0; V[j][i] = 0; }
        } else {
            for (let k = 0; k < i; k++) { d[k] /= scale; h += d[k] * d[k]; }
            let f = d[i - 1], g = Math.sqrt(h);
            if (f > 0) { g = -g; }
            e[i] = scale * g;
            h -= f * g;
            d[i - 1] = f - g;
            for (let j = 0; j < i; j++) { e[j] = 0; }
            for (let j = 0; j < i; j++) {
                f = d[j];
                V[j][i] = f;
                g = e[j] + V[j][j] * f;
                for (let k = j + 1; k <= i - 1; k++) { g += V[k][j] * d[k]; e[k] += V[k][j] * f; }
                e[j] = g;
            }
            f = 0;
            for (let j = 0; j < i; j++) { e[j] /= h; f += e[j] * d[j]; }
            const hh = f / (h + h);
            for (let j = 0; j < i; j++) { e[j] -= hh * d[j]; }
            for (let j = 0; j < i; j++) {
                f = d[j]; g = e[j];
                for (let k = j; k <= i - 1; k++) { V[k][j] -= (f * e[k] + g * d[k]); }
                d[j] = V[i - 1][j];
                V[i][j] = 0;
            }
        }
        d[i] = h;
    }
    for (let i = 0; i < n - 1; i++) {
        V[n - 1][i] = V[i][i];
        V[i][i] = 1;
        const h = d[i + 1];
        if (h !== 0) {
            for (let k = 0; k <= i; k++) { d[k] = V[k][i + 1] / h; }
            for (let j = 0; j <= i; j++) {
                let g = 0;
                for (let k = 0; k <= i; k++) { g += V[k][i + 1] * V[k][j]; }
                for (let k = 0; k <= i; k++) { V[k][j] -= g * d[k]; }
            }
        }
        for (let k = 0; k <= i; k++) { V[k][i + 1] = 0; }
    }
    for (let j = 0; j < n; j++) { d[j] = V[n - 1][j]; V[n - 1][j] = 0; }
    V[n - 1][n - 1] = 1;
    e[0] = 0;
    // tql2
    for (let i = 1; i < n; i++) { e[i - 1] = e[i]; }
    e[n - 1] = 0;
    let f = 0, tst1 = 0;
    const eps = 2 ** -52;
    for (let l = 0; l < n; l++) {
        tst1 = Math.max(tst1, Math.abs(d[l]) + Math.abs(e[l]));
        let m = l;
        while (m < n && Math.abs(e[m]) > eps * tst1) { m++; }
        if (m > l) {
            do {
                let g = d[l];
                let p = (d[l + 1] - g) / (2 * e[l]);
                let r = Math.hypot(p, 1);
                if (p < 0) { r = -r; }
                d[l] = e[l] / (p + r);
                d[l + 1] = e[l] * (p + r);
                const dl1 = d[l + 1];
                let h = g - d[l];
                for (let i = l + 2; i < n; i++) { d[i] -= h; }
                f += h;
                p = d[m];
                let c = 1, c2 = c, c3 = c, s = 0, s2 = 0;
                const el1 = e[l + 1];
                for (let i = m - 1; i >= l; i--) {
                    c3 = c2; c2 = c; s2 = s;
                    g = c * e[i];
                    h = c * p;
                    r = Math.hypot(p, e[i]);
                    e[i + 1] = s * r;
                    s = e[i] / r;
                    c = p / r;
                    p = c * d[i] - s * g;
                    d[i + 1] = h + s * (c * g + s * d[i]);
                    for (let k = 0; k < n; k++) {
                        h = V[k][i + 1];
                        V[k][i + 1] = s * V[k][i] + c * h;
                        V[k][i] = c * V[k][i] - s * h;
                    }
                }
                p = -s * s2 * c3 * el1 * e[l] / dl1;
                e[l] = s * p;
                d[l] = c * p;
            } while (Math.abs(e[l]) > eps * tst1);
        }
        d[l] += f;
        e[l] = 0;
    }
    const order = [...d.keys()].sort((a, b) => d[a] - d[b]);
    return {'values': order.map((k) => d[k]), 'vectors': order.map((k) => V.map((row) => row[k]))};
}

// The generalized symmetric eigenproblem K x = lambda M x, M positive definite: its eigenvalues, ascending, and its
// eigenvectors, M-normalized (x' M x = 1)
export function generalizedEigen(K, M) {
    const n = K.length;
    // Cholesky: M = L L'
    const L = Array.from({'length': n}, () => new Float64Array(n));
    for (let i = 0; i < n; i++) {
        for (let j = 0; j <= i; j++) {
            let sum = M[i][j];
            for (let k = 0; k < j; k++) { sum -= L[i][k] * L[j][k]; }
            if (i === j) {
                if (sum <= 0) { throw new Error('the mass matrix is not positive definite'); }
                L[i][i] = Math.sqrt(sum);
            } else {
                L[i][j] = sum / L[j][j];
            }
        }
    }
    // A = inv(L) K inv(L)'
    const Y = K.map((row) => Float64Array.from(row));
    for (let c = 0; c < n; c++) {
        for (let i = 0; i < n; i++) {
            let sum = Y[i][c];
            for (let k = 0; k < i; k++) { sum -= L[i][k] * Y[k][c]; }
            Y[i][c] = sum / L[i][i];
        }
    }
    const A = Array.from({'length': n}, () => new Array(n));
    for (let r = 0; r < n; r++) {
        const row = Float64Array.from(Y[r]);
        for (let i = 0; i < n; i++) {
            let sum = row[i];
            for (let k = 0; k < i; k++) { sum -= L[i][k] * row[k]; }
            row[i] = sum / L[i][i];
        }
        for (let i = 0; i < n; i++) { A[r][i] = row[i]; }
    }
    for (let i = 0; i < n; i++) {
        for (let j = 0; j < i; j++) { const mean = (A[i][j] + A[j][i]) / 2; A[i][j] = mean; A[j][i] = mean; }
    }
    const {values, vectors} = symmetricEigen(A);
    // x = inv(L') y
    const xs = vectors.map((y) => {
        const x = new Float64Array(n);
        for (let i = n - 1; i >= 0; i--) {
            let sum = y[i];
            for (let k = i + 1; k < n; k++) { sum -= L[k][i] * x[k]; }
            x[i] = sum / L[i][i];
        }
        return x;
    });
    return {values, 'vectors': xs};
}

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
