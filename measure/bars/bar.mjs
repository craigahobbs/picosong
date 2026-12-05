// A research tool (see measure/README.md - the voiced instruments' pipeline is voice.mjs, which doesn't need it):
// structure.mjs uses it, once, to compute an instrument's structure. Its round-4 addition - the hammer that's caught,
// and the bar's velocities after the strike - has not been run for a score against a recording.
//
// A struck bar's physics - a uniform bar, free at both ends, struck by a mallet: its modes, the mallet's contact, each
// mode's level and fade, and the strike's noise. Nothing here is measured from a recording, or fitted to one - every
// constant is the caller's (see bdata.mjs, which cites them).
//
// - The bar's bending modes - a Timoshenko beam (its shear and its rotary inertia lower the upper modes of a short,
//   thick bar), by finite elements: Friedman & Kosmatka's two-node element, whose shape functions are exact for a
//   Timoshenko beam's static deflection (Z. Friedman and J. B. Kosmatka, "An improved two-node Timoshenko beam finite
//   element", Computers & Structures 47, 473-481, 1993), with Cowper's shear coefficient for a rectangle (G. R. Cowper,
//   "The shear coefficient in Timoshenko's beam theory", J. Appl. Mech. 33, 335-340, 1966). Its sideways (in-plane)
//   bending modes are the same beam on its side; its torsional modes are Saint-Venant's (a rectangle's torsion constant,
//   from Roark's Formulas for Stress and Strain, table 10.7); its longitudinal modes are a free rod's.
// - The strike - the mallet's Hertzian contact with the bar (Hertz's law: a sphere on a flat, K. L. Johnson, Contact
//   Mechanics, Cambridge, 1985, sections 4.2 and 11.4), or a felt hammer's (Stulov's law - see strike), simulated in
//   time with the bar's modes and the mallet's (its head, and its shaft's modes), as Chaigne and Doutaut
//   simulate a xylophone's (A. Chaigne and V. Doutaut, "Numerical simulations of xylophones. I. Time-domain modeling of
//   the vibrating bars", J. Acoust. Soc. Am. 101, 539-557, 1997). A harder strike is shorter, so it's brighter.
// - Radiation, approximately (radiatedPower) - the modes' tones are radiated by bem.mjs's boundary element method, which
//   this approximation is checked against (its modes' balance at the low notes is within 0.5 dB of it, but its power is
//   5 to 7 dB low - a strip has no depth); bdata.mjs uses it only for the strike noise's recoil. Each slice of the bar is a dipole (a strip of the bar's
//   width moving through the air - its 2D added mass, rho0 pi b^2 / 4), summed along the bar with their phases, so that
//   a mode whose bending wavelength is shorter than the air's cancels itself, as a narrow bar's modes below coincidence
//   do. A strip's efficiency is the compact dipole's, (pi^2 / 128) (kb)^3, until it's as wide as a wavelength, and then
//   a face's (2, both faces) - between them, the two combined as conductances (sigma = sc / (1 + sc / 2)). That blend is
//   this model's own approximation, not a published curve.
// - Each mode's fade - its loss factor: the steel's own (hysteretic, the same at every frequency), the thermoelastic loss
//   (C. Zener, "Internal friction in solids. I.", Phys. Rev. 52, 230-235, 1937 - tiny, for a bar this thick), and the
//   radiation loss (the radiated power, from the same dipole sum, over the mode's energy). A mode's amplitude falls as
//   exp(-pi f eta t) - 27.29 f eta dB per second.
// - The strike's noise - the acceleration noise of the contact (E. J. Richards, M. E. Westcott, and R. K. Jeyapalan, "On
//   the prediction of impact noise, I: Acceleration noise", J. Sound Vib. 62, 547-575, 1979): the mallet's head, a
//   sphere, stopped and thrown back in a fraction of a millisecond (a compact dipole - rho0 a^3 / (2 c0 r) times its
//   acceleration's rate), and the bar's rigid motion - its recoil, as a whole, during the contact - radiated as its modes
//   are. Its energy in each third-octave band is its noise band's.

// Gauss-Legendre, four points on [0, 1] - exact for the element's products of cubics
const GAUSS = [
    [0.5 - 0.8611363115940526 / 2, 0.3478548451374538 / 2], [0.5 - 0.3399810435848563 / 2, 0.6521451548625461 / 2],
    [0.5 + 0.3399810435848563 / 2, 0.6521451548625461 / 2], [0.5 + 0.8611363115940526 / 2, 0.3478548451374538 / 2]
];


// Friedman & Kosmatka's element's shape functions at xi (0 to 1) - its deflection's (w), its rotation's (t), and their
// slopes along x - for an element of length le and shear parameter phi = 12 EI / (kappa G A le^2)
function shapes(xi, le, phi) {
    const mu = 1 / (1 + phi);
    const [x2, x3] = [xi * xi, xi * xi * xi];
    return {
        'w': [
            mu * (2 * x3 - 3 * x2 - phi * xi + 1 + phi), mu * le * (x3 - (2 + phi / 2) * x2 + (1 + phi / 2) * xi),
            -mu * (2 * x3 - 3 * x2 - phi * xi), mu * le * (x3 - (1 - phi / 2) * x2 - (phi / 2) * xi)
        ],
        'dw': [
            mu * (6 * x2 - 6 * xi - phi) / le, mu * (3 * x2 - (4 + phi) * xi + 1 + phi / 2),
            -mu * (6 * x2 - 6 * xi - phi) / le, mu * (3 * x2 - (2 - phi) * xi - phi / 2)
        ],
        't': [
            6 * mu / le * (x2 - xi), mu * (3 * x2 - (4 + phi) * xi + 1 + phi),
            -6 * mu / le * (x2 - xi), mu * (3 * x2 - (2 - phi) * xi)
        ],
        'dt': [
            6 * mu / le / le * (2 * xi - 1), mu * (6 * xi - 4 - phi) / le,
            -6 * mu / le / le * (2 * xi - 1), mu * (6 * xi - 2 + phi) / le
        ]
    };
}


// Cholesky factor of a symmetric positive-definite matrix (rows of Float64Arrays)
function cholesky(a) {
    const n = a.length;
    const l = Array.from({'length': n}, () => new Float64Array(n));
    for (let i = 0; i < n; i++) {
        for (let j = 0; j <= i; j++) {
            let sum = a[i][j];
            for (let k = 0; k < j; k++) { sum -= l[i][k] * l[j][k]; }
            l[i][j] = i === j ? Math.sqrt(sum) : sum / l[j][j];
        }
    }
    return l;
}


// The eigenvalues and eigenvectors (columns of v) of a symmetric matrix - cyclic Jacobi
function jacobi(input) {
    const n = input.length;
    const a = input.map((row) => Float64Array.from(row));
    const v = Array.from({'length': n}, (_, i) => { const row = new Float64Array(n); row[i] = 1; return row; });
    for (let sweep = 0; sweep < 100; sweep++) {
        let off = 0;
        let diag = 0;
        for (let i = 0; i < n; i++) {
            diag += a[i][i] * a[i][i];
            for (let j = i + 1; j < n; j++) { off += a[i][j] * a[i][j]; }
        }
        if (off < 1e-30 * diag) { break; }
        for (let p = 0; p < n - 1; p++) {
            for (let q = p + 1; q < n; q++) {
                const apq = a[p][q];
                if (Math.abs(apq) < 1e-300) { continue; }
                const theta = (a[q][q] - a[p][p]) / (2 * apq);
                const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
                const c = 1 / Math.sqrt(t * t + 1);
                const s = t * c;
                for (let k = 0; k < n; k++) {
                    const akp = a[k][p];
                    const akq = a[k][q];
                    a[k][p] = c * akp - s * akq;
                    a[k][q] = s * akp + c * akq;
                }
                for (let k = 0; k < n; k++) {
                    const apk = a[p][k];
                    const aqk = a[q][k];
                    a[p][k] = c * apk - s * aqk;
                    a[q][k] = s * apk + c * aqk;
                }
                for (let k = 0; k < n; k++) {
                    const vkp = v[k][p];
                    const vkq = v[k][q];
                    v[k][p] = c * vkp - s * vkq;
                    v[k][q] = s * vkp + c * vkq;
                }
            }
        }
    }
    return {'values': a.map((row, i) => row[i]), 'vectors': v};
}


/**
 * A uniform bar's bending modes, free at both ends (or held by springs - "springs", each {x, k}, a point's stiffness in
 * N/m - and with point masses, "masses", each {x, m, J}) - by finite elements
 *
 * @param {Object} bar - {length, width (the bending's breadth), thickness (its depth), E, rho, nu} - or a round rod's
 *     {length, radius, E, rho, nu}
 * @param {number} elements - The number of elements
 * @returns {Object[]} The modes, lowest first - each {frequency (Hz), shape (x => its mass-normalized deflection), slope};
 *     a free bar's two rigid-body modes have frequency 0
 */
export function bendingModes(bar, elements = 50, springs = [], masses = []) {
    const {length, width, thickness, E, rho, nu} = bar;
    // its shear modulus - an isotropic material's, or its own ("G" - wood's is far below its Young's modulus)
    const G = bar.G ?? E / (2 * (1 + nu));
    // a rectangle's section - or a round rod's (its "radius"): Cowper's shear coefficients for each
    const round = bar.radius !== undefined;
    const kappa = round ? 6 * (1 + nu) / (7 + 6 * nu) : 10 * (1 + nu) / (12 + 11 * nu);
    const area = round ? Math.PI * bar.radius ** 2 : width * thickness;
    const inertia = round ? Math.PI * bar.radius ** 4 / 4 : width * thickness ** 3 / 12;
    const le = length / elements;
    const phi = 12 * E * inertia / (kappa * G * area * le * le);
    const n = 2 * (elements + 1);

    // The element's stiffness and mass - each the same, so integrated once
    const ke = Array.from({'length': 4}, () => new Float64Array(4));
    const me = Array.from({'length': 4}, () => new Float64Array(4));
    for (const [xi, weight] of GAUSS) {
        const s = shapes(xi, le, phi);
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                ke[i][j] += weight * le * (E * inertia * s.dt[i] * s.dt[j] + kappa * G * area * (s.dw[i] - s.t[i]) * (s.dw[j] - s.t[j]));
                me[i][j] += weight * le * (rho * area * s.w[i] * s.w[j] + rho * inertia * s.t[i] * s.t[j]);
            }
        }
    }
    const kg = Array.from({'length': n}, () => new Float64Array(n));
    const mg = Array.from({'length': n}, () => new Float64Array(n));
    for (let e = 0; e < elements; e++) {
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                kg[2 * e + i][2 * e + j] += ke[i][j];
                mg[2 * e + i][2 * e + j] += me[i][j];
            }
        }
    }
    for (const {x, k} of springs) {
        const e = Math.min(Math.floor(x / le), elements - 1);
        const s = shapes(x / le - e, le, phi);
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) { kg[2 * e + i][2 * e + j] += k * s.w[i] * s.w[j]; }
        }
    }
    // point masses - each {x, m, J} (its mass, and its rotary inertia about the bar's axis of bending)
    for (const {x, m, J = 0} of masses) {
        const e = Math.min(Math.floor(x / le), elements - 1);
        const s = shapes(x / le - e, le, phi);
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) { mg[2 * e + i][2 * e + j] += m * s.w[i] * s.w[j] + J * s.t[i] * s.t[j]; }
        }
    }

    // K x = lambda M x - with M = L L^T, C = L^-1 K L^-T, and x = L^-T y
    const l = cholesky(mg);
    const forward = (b) => {
        const y = new Float64Array(n);
        for (let i = 0; i < n; i++) {
            let sum = b[i];
            for (let k = 0; k < i; k++) { sum -= l[i][k] * y[k]; }
            y[i] = sum / l[i][i];
        }
        return y;
    };
    const x1 = Array.from({'length': n}, (_, j) => forward(kg.map((row) => row[j])));
    const c = Array.from({'length': n}, (_, j) => forward(x1.map((column) => column[j])));
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) { c[i][j] = c[j][i] = (c[i][j] + c[j][i]) / 2; }
    }
    const {values, vectors} = jacobi(c);
    const order = values.map((value, i) => [value, i]).sort((a, b) => a[0] - b[0]);
    const scale = Math.max(...values.map(Math.abs));
    return order.map(([value, i]) => {
        // x = L^-T y
        const y = vectors.map((row) => row[i]);
        const dof = new Float64Array(n);
        for (let r = n - 1; r >= 0; r--) {
            let sum = y[r];
            for (let k = r + 1; k < n; k++) { sum -= l[k][r] * dof[k]; }
            dof[r] = sum / l[r][r];
        }
        const shape = (at) => {
            const e = Math.min(Math.max(Math.floor(at / le), 0), elements - 1);
            const s = shapes(at / le - e, le, phi);
            return s.w[0] * dof[2 * e] + s.w[1] * dof[2 * e + 1] + s.w[2] * dof[2 * e + 2] + s.w[3] * dof[2 * e + 3];
        };
        const rigid = value < 1e-9 * scale;
        return {'frequency': rigid ? 0 : Math.sqrt(value) / (2 * Math.PI), shape, 'slope': (at) => {
            const e = Math.min(Math.max(Math.floor(at / le), 0), elements - 1);
            const s = shapes(at / le - e, le, phi);
            return s.dw[0] * dof[2 * e] + s.dw[1] * dof[2 * e + 1] + s.dw[2] * dof[2 * e + 2] + s.dw[3] * dof[2 * e + 3];
        }};
    });
}


/** A rectangular bar's torsional modes, free at both ends - Saint-Venant's (Hz, the first "count") */
export function torsionalModes(bar, count) {
    const {length, width, thickness, E, rho, nu} = bar;
    const [b, h] = [Math.max(width, thickness), Math.min(width, thickness)];
    const G = E / (2 * (1 + nu));
    const torsion = b * h ** 3 * (1 / 3 - 0.21 * (h / b) * (1 - (h / b) ** 4 / 12));
    const polar = b * h * (b * b + h * h) / 12;
    const speed = Math.sqrt(G * torsion / (rho * polar));
    return Array.from({'length': count}, (_, i) => (i + 1) * speed / (2 * length));
}


/** A bar's longitudinal modes, free at both ends (Hz, the first "count") */
export function longitudinalModes(bar, count) {
    const speed = Math.sqrt(bar.E / bar.rho);
    return Array.from({'length': count}, (_, i) => (i + 1) * speed / (2 * bar.length));
}


/** The length of a bar whose first bending mode is "frequency" - each guess scaled as a thin bar's (f ~ 1/L^2) */
export function tunedLength(bar, frequency, elements) {
    let length = Math.sqrt(1.0279 * bar.thickness * Math.sqrt(bar.E / bar.rho) / frequency);
    for (let iteration = 0; iteration < 8; iteration++) {
        const f1 = bendingModes({...bar, length}, elements).find((mode) => mode.frequency > 0).frequency;
        length *= Math.sqrt(f1 / frequency);
        if (Math.abs(f1 / frequency - 1) < 1e-7) { break; }
    }
    return length;
}


// The radiated power of a velocity distribution along the bar - its peak velocity, "velocity(x)" (m/s), at frequency f -
// each slice a dipole, summed with their phases over every direction (W)
export function radiatedPower(bar, air, velocity, frequency) {
    const {length, width} = bar;
    const {rho0, c0} = air;
    const k = 2 * Math.PI * frequency / c0;
    const kb = k * width;
    const compact = Math.PI ** 2 * kb ** 3 / 128;
    const efficiency = compact / (1 + compact / 2);
    // the strip's dipole per unit length - its added mass's force, scaled to the strip's efficiency
    const dipole = 2 * Math.PI * frequency * rho0 * Math.PI * width * width / 4 * Math.sqrt(efficiency / compact);
    const slices = 400;
    const xs = Array.from({'length': slices}, (_, i) => (i + 0.5) * length / slices);
    const vs = xs.map(velocity);
    const dx = length / slices;
    let sum = 0;
    const steps = 400;
    for (let iu = 0; iu <= steps; iu++) {
        const u = -1 + 2 * iu / steps;
        let re = 0;
        let im = 0;
        for (let i = 0; i < slices; i++) {
            re += vs[i] * Math.cos(k * xs[i] * u);
            im -= vs[i] * Math.sin(k * xs[i] * u);
        }
        const weight = iu === 0 || iu === steps ? 0.5 : 1;
        sum += weight * (1 - u * u) * (re * re + im * im) * (dipole * dx) ** 2 * (2 / steps);
    }
    return k * k / (32 * Math.PI * rho0 * c0) * sum;
}


/**
 * Strike a bar - its modes' amplitudes after the mallet's contact, the mallet's, and the contact's force
 *
 * The mallet is its modes (a rigid head is one mode - frequency 0, its shape at the head 1 / sqrt(mass); a head on a
 * shaft is the shaft's modes, with the head a point mass at its tip), each with its shape at the head ("at"), and its
 * velocity before the strike. Its contact is Hertz's ({law: 'hertz', K} - F = K d^1.5, a sphere on a flat), or a felt's
 * ({law: 'felt', Q0, p, gamma, tau} - Stulov's hereditary law: F = Q0 [d^p - (gamma / tau) int d^p(s) exp((s - t) / tau)
 * ds], A. Stulov, "Hysteretic model of the grand piano hammer felt", J. Acoust. Soc. Am. 97, 2577-2585, 1995 - the
 * felt's compression is slow to recover, so it pushes back less as it's released than as it's pressed).
 *
 * @param {Object[]} modes - The bar's modes (bendingModes)
 * @param {number} at - Where the bar is struck (m from its end)
 * @param {Object} mallet - {modes: [{frequency, at, velocity}], contact, caught (true: it's caught after its first contact,
 *     as a keyboard's action catches its hammer)}
 * @param {number[]} loss - Each bar mode's loss factor (during the contact - it hardly matters)
 * @param {number[]} malletLoss - Each mallet mode's loss factor
 * @returns {Object} {modes (the bar's modes used - below 200 kHz), velocities (each one's peak modal velocity after the
 *     contact), mallet (each mallet mode's), force (the contact force, every "dt" seconds), acceleration (the head's,
 *     during the contact), dt, contact (its length, seconds), peak (its peak force, N), bounces (contacts after the
 *     first), rebound (the head's speed after)}
 */
export function strike(modes, at, mallet, loss, malletLoss = []) {
    const used = modes.filter((mode) => mode.frequency < 2e5);
    const omega = used.map((mode) => 2 * Math.PI * mode.frequency);
    const phiAt = used.map((mode) => mode.shape(at));
    const damp = used.map((_, i) => omega[i] * (loss[modes.indexOf(used[i])] ?? 0));
    const q = new Float64Array(used.length);
    const qd = new Float64Array(used.length);
    const mOmega = mallet.modes.map((mode) => 2 * Math.PI * mode.frequency);
    const psi = mallet.modes.map((mode) => mode.at);
    const mDamp = mallet.modes.map((_, j) => mOmega[j] * (malletLoss[j] ?? 0));
    const p = new Float64Array(mallet.modes.length);
    const pd = Float64Array.from(mallet.modes.map((mode) => mode.velocity));
    const {contact: law} = mallet;
    const dt = 1e-8;
    const fade = law.law === 'felt' ? Math.exp(-dt / law.tau) : 0;
    let memory = 0;
    const record = 10;
    const force = [];
    const acceleration = [];
    let contact = 0;
    let peak = 0;
    let started = false;
    let ended = false;
    let bounces = 0;
    let inContact = false;
    let velocities = null;
    let malletAmplitudes = null;
    for (let step = 0; step < 4e6; step++) {
        let w = 0;
        for (let i = 0; i < q.length; i++) { w += phiAt[i] * q[i]; }
        let y = 0;
        for (let j = 0; j < p.length; j++) { y += psi[j] * p[j]; }
        const delta = y - w;
        let f = 0;
        if (mallet.caught && ended) {
            // the action's check catches the hammer after its first contact - it can't strike again
            f = 0;
        } else if (law.law === 'hertz') {
            f = delta > 0 ? law.K * delta ** 1.5 : 0;
        } else {
            const power = delta > 0 ? delta ** law.p : 0;
            memory = memory * fade + power * (1 - fade);
            f = delta > 0 ? Math.max(0, law.Q0 * (power - law.gamma * memory)) : 0;
        }
        if (f > 0) {
            if (!inContact && ended) { bounces++; }
            inContact = true;
            started = true;
            if (!ended) { contact += dt; }
        } else if (inContact) {
            inContact = false;
            if (!ended) {
                ended = true;
                velocities = used.map((_, i) => Math.hypot(qd[i], omega[i] * q[i]));
                malletAmplitudes = mallet.modes.map((_, j) => Math.hypot(pd[j], mOmega[j] * p[j]));
            }
        }
        peak = Math.max(peak, f);
        // symplectic Euler - the velocities, then the positions
        let headAcceleration = 0;
        for (let j = 0; j < p.length; j++) {
            const a = -psi[j] * f - mOmega[j] ** 2 * p[j] - mDamp[j] * pd[j];
            pd[j] += a * dt;
            headAcceleration += psi[j] * a;
        }
        if (!ended && step % record === 0) {
            force.push(f);
            acceleration.push(f > 0 ? headAcceleration : 0);
        }
        for (let i = 0; i < q.length; i++) { qd[i] += (phiAt[i] * f - omega[i] ** 2 * q[i] - damp[i] * qd[i]) * dt; }
        for (let j = 0; j < p.length; j++) { p[j] += pd[j] * dt; }
        for (let i = 0; i < q.length; i++) { q[i] += qd[i] * dt; }
        if (ended && step * dt > 3 * contact + 1e-3) { break; }
        if (!started && step > 1e5) { throw new Error('No contact'); }
    }
    let rebound = 0;
    for (let j = 0; j < p.length; j++) { rebound -= psi[j] * pd[j]; }
    // the modes' velocities at the end - after any later contacts (a mallet that isn't caught can strike again)
    const final = used.map((_, i) => Math.hypot(qd[i], omega[i] * q[i]));
    return {
        'modes': used, velocities, final, 'mallet': malletAmplitudes, force, acceleration, 'dt': dt * record, contact, peak, bounces,
        rebound
    };
}


/** Hertz's constant, K in F = K d^1.5, of a sphere ({radius, E, nu}) on a flat ({E, nu}) - Johnson, section 4.2 */
export function hertzConstant(sphere, flat) {
    const eStar = 1 / ((1 - sphere.nu ** 2) / sphere.E + (1 - flat.nu ** 2) / flat.E);
    return 4 / 3 * eStar * Math.sqrt(sphere.radius);
}


/** A force's spectrum's magnitude, |F(f)| (N s), from its samples every dt seconds */
export function forceSpectrum(force, dt, frequency) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < force.length; i++) {
        const angle = 2 * Math.PI * frequency * i * dt;
        re += force[i] * Math.cos(angle);
        im -= force[i] * Math.sin(angle);
    }
    return Math.hypot(re, im) * dt;
}
