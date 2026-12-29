// A struck bar's physics - a uniform bar, free at both ends, struck by a mallet: its modes, and the mallet's contact.
// Nothing here is measured from a recording, or fitted to one - every constant is the caller's (structure.js's, from
// constants.js).
//
// - The bar's bending modes - a Timoshenko beam (its shear and its rotary inertia lower the upper modes of a short,
//   thick bar), by finite elements: Friedman & Kosmatka's two-node element, whose shape functions are exact for a
//   Timoshenko beam's static deflection (Z. Friedman and J. B. Kosmatka, "An improved two-node Timoshenko beam finite
//   element", Computers & Structures 47, 473-481, 1993), with Cowper's shear coefficient for a rectangle, or a round rod
//   (G. R. Cowper, "The shear coefficient in Timoshenko's beam theory", J. Appl. Mech. 33, 335-340, 1966)
// - The strike - the mallet's Hertzian contact with the bar (Hertz's law: a sphere on a flat, K. L. Johnson, Contact
//   Mechanics, Cambridge, 1985, sections 4.2 and 11.4), or a felt hammer's (Stulov's law - see strike), simulated in
//   time with the bar's modes and the mallet's (its head, and its shaft's modes), as Chaigne and Doutaut
//   simulate a xylophone's (A. Chaigne and V. Doutaut, "Numerical simulations of xylophones. I. Time-domain modeling of
//   the vibrating bars", J. Acoust. Soc. Am. 101, 539-557, 1997). A harder strike is shorter, so it's brighter.

import {generalizedEigen} from '../eigen.js';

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


/**
 * A uniform bar's bending modes, free at both ends - by finite elements
 *
 * @param {Object} bar - {length, width (the bending's breadth), thickness (its depth), E, rho, nu} - or a round rod's
 *     {length, radius, E, rho, nu}
 * @param {number} elements - The number of elements
 * @param {Object} [tip] - A point mass at its end - {m, J} (its mass, and its rotary inertia about the axis of bending)
 * @returns {Object[]} The modes, lowest first - each {frequency (Hz), shape (x => its mass-normalized deflection)};
 *     a free bar's two rigid-body modes have frequency 0
 */
export function bendingModes(bar, elements, tip = null) {
    const {length, width, thickness, 'E': modulus, rho, nu} = bar;
    // its shear modulus - an isotropic material's, or its own ("G" - wood's is far below its Young's modulus)
    const shearModulus = bar.G ?? modulus / (2 * (1 + nu));
    // a rectangle's section - or a round rod's (its "radius"): Cowper's shear coefficients for each
    const round = bar.radius !== undefined;
    const kappa = round ? 6 * (1 + nu) / (7 + 6 * nu) : 10 * (1 + nu) / (12 + 11 * nu);
    const area = round ? Math.PI * bar.radius ** 2 : width * thickness;
    const inertia = round ? Math.PI * bar.radius ** 4 / 4 : width * thickness ** 3 / 12;
    const le = length / elements;
    const phi = 12 * modulus * inertia / (kappa * shearModulus * area * le * le);
    const size = 2 * (elements + 1);

    // The element's stiffness and mass - each the same, so integrated once
    const ke = Array.from({'length': 4}, () => new Float64Array(4));
    const me = Array.from({'length': 4}, () => new Float64Array(4));
    for (const [xi, weight] of GAUSS) {
        const shape = shapes(xi, le, phi);
        for (let row = 0; row < 4; row++) {
            for (let column = 0; column < 4; column++) {
                ke[row][column] += weight * le *
                    (modulus * inertia * shape.dt[row] * shape.dt[column] +
                        kappa * shearModulus * area * (shape.dw[row] - shape.t[row]) * (shape.dw[column] - shape.t[column]));
                me[row][column] += weight * le *
                    (rho * area * shape.w[row] * shape.w[column] + rho * inertia * shape.t[row] * shape.t[column]);
            }
        }
    }
    const kg = Array.from({'length': size}, () => new Float64Array(size));
    const mg = Array.from({'length': size}, () => new Float64Array(size));
    for (let element = 0; element < elements; element++) {
        for (let row = 0; row < 4; row++) {
            for (let column = 0; column < 4; column++) {
                kg[2 * element + row][2 * element + column] += ke[row][column];
                mg[2 * element + row][2 * element + column] += me[row][column];
            }
        }
    }
    if (tip !== null) {
        const tipShape = shapes(1, le, phi);
        for (let row = 0; row < 4; row++) {
            for (let column = 0; column < 4; column++) {
                mg[size - 4 + row][size - 4 + column] += tip.m * tipShape.w[row] * tipShape.w[column] +
                    tip.J * tipShape.t[row] * tipShape.t[column];
            }
        }
    }

    const {values, vectors} = generalizedEigen(kg, mg);
    return Array.from(values, (value, mx) => {
        // (a mode's sign is arbitrary - up at its first end)
        const dof = vectors[mx][0] < 0 ? vectors[mx].map((move) => -move) : vectors[mx];
        const shape = (at) => {
            const element = Math.min(Math.max(Math.floor(at / le), 0), elements - 1);
            const {'w': parts} = shapes(at / le - element, le, phi);
            return parts[0] * dof[2 * element] + parts[1] * dof[2 * element + 1] + parts[2] * dof[2 * element + 2] +
                parts[3] * dof[2 * element + 3];
        };
        const rigid = value < 1e-9 * values.at(-1);
        return {'frequency': rigid ? 0 : Math.sqrt(value) / (2 * Math.PI), shape};
    });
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


/**
 * Strike a bar - its mallet's contact with it
 *
 * The mallet is its modes (a rigid head is one mode - frequency 0, its shape at the head 1 / sqrt(mass); a head on a
 * shaft is the shaft's modes, with the head a point mass at its tip), each with its shape at the head ("at"), its
 * velocity before the strike, and its loss factor. Its contact is Hertz's ({law: 'hertz', K} - F = K d^1.5, a sphere on a
 * flat), or a felt's ({law: 'felt', Q0, p, gamma, tau} - Stulov's hereditary law: F = Q0 [d^p - (gamma / tau) int d^p(s)
 * exp((s - t) / tau) ds], A. Stulov, "Hysteretic model of the grand piano hammer felt", J. Acoust. Soc. Am. 97, 2577-2585,
 * 1995 - the felt's compression is slow to recover, so it pushes back less as it's released than as it's pressed).
 *
 * @param {Object[]} modes - The bar's modes (bendingModes), each with its loss factor ("loss" - it hardly matters)
 * @param {number} at - Where the bar is struck (m from its end)
 * @param {Object} mallet - {modes: [{frequency, at, velocity, loss}], contact}
 * @returns {Object} {force (the contact's force, every "dt" seconds, until the mallet first leaves the bar), dt, contact (its
 *     length, seconds)}
 */
export function strike(modes, at, mallet) {
    const used = modes.filter((mode) => mode.frequency < 2e5);
    const omega = used.map((mode) => 2 * Math.PI * mode.frequency);
    const phiAt = used.map((mode) => mode.shape(at));
    const damp = used.map((mode, ix) => omega[ix] * mode.loss);
    const barAt = new Float64Array(used.length);
    const qd = new Float64Array(used.length);
    const mOmega = mallet.modes.map((mode) => 2 * Math.PI * mode.frequency);
    const psi = mallet.modes.map((mode) => mode.at);
    const mDamp = mallet.modes.map((mode, ix) => mOmega[ix] * mode.loss);
    const malletAt = new Float64Array(mallet.modes.length);
    const pd = Float64Array.from(mallet.modes.map((mode) => mode.velocity));
    const {contact: law} = mallet;
    const dt = 1e-8;
    const fade = law.law === 'felt' ? Math.exp(-dt / law.tau) : 0;
    let memory = 0;
    const record = 10;
    const force = [];
    let contact = 0;
    for (let step = 0; ; step++) {
        let barMotion = 0;
        for (let ix = 0; ix < barAt.length; ix++) { barMotion += phiAt[ix] * barAt[ix]; }
        let malletMotion = 0;
        for (let ix = 0; ix < malletAt.length; ix++) { malletMotion += psi[ix] * malletAt[ix]; }
        const delta = malletMotion - barMotion;
        let push;
        if (law.law === 'hertz') {
            push = delta > 0 ? law.K * delta ** 1.5 : 0;
        } else {
            const power = delta > 0 ? delta ** law.p : 0;
            memory = memory * fade + power * (1 - fade);
            push = delta > 0 ? Math.max(0, law.Q0 * (power - law.gamma * memory)) : 0;
        }
        // (the mallet and the bar touch at the start, with no force - the mallet moves into it at its first step)
        if (push > 0) { contact += dt; } else if (contact > 0) { break; }
        if (step % record === 0) { force.push(push); }
        // symplectic Euler - the velocities, then the positions
        for (let ix = 0; ix < malletAt.length; ix++) {
            pd[ix] += (-psi[ix] * push - mOmega[ix] ** 2 * malletAt[ix] - mDamp[ix] * pd[ix]) * dt;
        }
        for (let ix = 0; ix < barAt.length; ix++) { qd[ix] += (phiAt[ix] * push - omega[ix] ** 2 * barAt[ix] - damp[ix] * qd[ix]) * dt; }
        for (let ix = 0; ix < malletAt.length; ix++) { malletAt[ix] += pd[ix] * dt; }
        for (let ix = 0; ix < barAt.length; ix++) { barAt[ix] += qd[ix] * dt; }
    }
    return {force, 'dt': dt * record, contact};
}


/** Hertz's constant, K in F = K d^1.5, of a sphere ({radius, E, nu}) on a flat ({E, nu}) - Johnson, section 4.2 */
export function hertzConstant(sphere, flat) {
    const eStar = 1 / ((1 - sphere.nu ** 2) / sphere.E + (1 - flat.nu ** 2) / flat.E);
    return 4 / 3 * eStar * Math.sqrt(sphere.radius);
}
