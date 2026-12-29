// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {bemSolve, bemSolver} from '../../measure/bars/bem.js';
import {bendingModes, hertzConstant, strike, tunedLength} from '../../measure/bars/bar.js';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {measureFolder, projectRoot} from './util.js';
import {rigidMallet, shaftMallet, sphereResistance, thermoelasticLoss, wallLosses} from '../../measure/bars/parts.js';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {main as structureMain} from '../../measure/bars/structure.js';
import test from 'node:test';


// Assert that a value is within a part of what's expected
function assertNear(actual, expected, part, message) {
    assert.equal(Math.abs(actual / expected - 1) < part, true, `${message ?? 'value'}: ${actual}, not ${expected}`);
}


// The air, and a steel bar
const air = {'rho0': 1.21, 'c0': 343, 'gamma': 1.4, 'heat': 1005, 'conductivity': 0.026};
const steel = {'E': 2.0e11, 'rho': 7850, 'nu': 0.29};
const geometry = {'length': 0.15, 'width': 0.032, 'depth': 0.009, 'plane': null, 'mouth': null};


test('bendingModes', () => {
    // A thin bar's modes are Euler and Bernoulli's - and a round rod's, whose radius of gyration is half of its radius
    const thin = {...steel, 'length': 1, 'width': 0.01, 'thickness': 0.002};
    const rod = {...steel, 'length': 1, 'radius': 0.001};
    const roots = [4.730041, 7.853205, 10.995608];
    for (const [bar, gyration] of [[thin, 0.002 / Math.sqrt(12)], [rod, 0.0005]]) {
        const modes = bendingModes(bar, 30);
        assert.deepEqual(modes.slice(0, 2).map(({frequency}) => frequency), [0, 0]);
        roots.forEach((root, ix) => {
            assertNear(modes[2 + ix].frequency, root * root * gyration * Math.sqrt(steel.E / steel.rho) / (2 * Math.PI), 0.001);
        });
    }

    // A thick bar's upper modes are lower (its shear), and more so if its shear modulus is small
    const thick = {...thin, 'length': 0.1, 'thickness': 0.01};
    const ratio = (bar) => {
        const modes = bendingModes(bar, 30);
        return modes[4].frequency / modes[2].frequency;
    };
    assert.equal(ratio(thick) < 0.95 * ratio(thin), true);
    assert.equal(ratio({...thick, 'G': 1e10}) < 0.95 * ratio(thick), true);

    // A mass at its end lowers its modes, and it moves less there
    const [free, tipped] = [null, {'m': 0.1, 'J': 1e-6}].map((tip) => bendingModes(thin, 30, tip)[2]);
    assert.equal(tipped.frequency < free.frequency, true);
    assert.equal(Math.abs(tipped.shape(1)) < 0.5 * Math.abs(free.shape(1)), true);
});


test('tunedLength', () => {
    const bar = {...steel, 'width': 0.032, 'thickness': 0.009};
    const length = tunedLength(bar, 1000, 30);
    assertNear(bendingModes({...bar, length}, 30)[2].frequency, 1000, 1e-6);
});


test('strike, a rigid mallet', () => {
    // A sphere on a heavy, rigid mass - its deepest compression, and its contact's time, 2.94 of that over its speed
    const [mass, speed] = [0.01, 1];
    const stiffness = hertzConstant({'radius': 0.01, 'E': 3e9, 'nu': 0.35}, steel);
    const wall = [{'frequency': 0, 'shape': () => 1e-3, 'loss': 0}];
    const {force, dt, contact} = strike(wall, 0, rigidMallet({mass}, {'law': 'hertz', 'K': stiffness})(speed));
    const deepest = (5 * mass * speed ** 2 / (4 * stiffness)) ** 0.4;
    assertNear(contact, 2.9432 * deepest / speed, 0.001, 'contact');
    assertNear(Math.max(...force), stiffness * deepest ** 1.5, 0.001, 'peak');
    // it leaves as fast as it came
    assertNear(force.reduce((sum, value) => sum + value * dt, 0), 2 * mass * speed, 0.001, 'impulse');

    // A felt gives back less than it takes, and a mode above 200 kHz is left out
    const felt = {'law': 'felt', 'Q0': 1e8, 'p': 2.5, 'gamma': 0.5, 'tau': 1e-4};
    const soft = strike([...wall, {...wall[0], 'frequency': 3e5}], 0, rigidMallet({mass}, felt)(speed));
    const impulse = soft.force.reduce((sum, value) => sum + value * soft.dt, 0);
    assert.equal(impulse > mass * speed && impulse < 1.95 * mass * speed, true, `${impulse}`);
});


test('shaftMallet', () => {
    // A mallet's head moves at its strike's speed, its grip doesn't, and only its shaft's bending has a loss
    const head = {'mass': 0.02, 'radius': 0.012};
    const shaft = {'length': 0.3, 'radius': 0.004, 'E': 1.4e10, 'rho': 690, 'nu': 0.4, 'loss': 0.01};
    const contact = {'law': 'hertz', 'K': 1e9};
    const mallet = shaftMallet(head, shaft, contact, 0.06, 30)(2);
    assert.equal(mallet.contact, contact);
    assertNear(mallet.modes.reduce((sum, {at, velocity}) => sum + at * velocity, 0), 2, 1e-6);
    assert.deepEqual(mallet.modes.slice(2).filter(({velocity}) => velocity !== 0), []);
    assert.deepEqual(mallet.modes.slice(0, 2).map(({loss}) => loss), [0, 0]);
    assert.equal(mallet.modes.slice(2).every(({loss}) => loss >= 0.01), true);
});


test('thermoelasticLoss', () => {
    // It's greatest where a cycle is as long as the heat takes to cross the bar - half of its strength
    const thermal = {'alpha': 1.2e-5, 'conductivity': 50, 'heat': 470, 'temperature': 293};
    const strength = steel.E * thermal.alpha ** 2 * thermal.temperature / (steel.rho * thermal.heat);
    const peak = Math.PI * thermal.conductivity / (steel.rho * thermal.heat) / (2 * 0.009 ** 2);
    assertNear(thermoelasticLoss(steel, thermal, 0.009, peak), strength / 2, 1e-9);
    assert.equal(thermoelasticLoss(steel, thermal, 0.009, 10 * peak) < strength / 4, true);
});


test('sphereResistance', () => {
    // A small sphere is a dipole (its power rises as the frequency's fourth power), and a large one is a face
    assertNear(sphereResistance(air, 0.01, 200) / sphereResistance(air, 0.01, 100), 16, 0.001);
    assertNear(sphereResistance(air, 1, 20000), air.rho0 * air.c0 * 4 * Math.PI / 3, 0.001);
});


test('wallLosses', () => {
    // A box's walls take less from its air as they're thicker, whichever way each wall's grain runs
    const wood = {'EL': 1.2e10, 'ER': 9e8, 'GLR': 8e8, 'nuLR': 0.4, 'rho': 500, 'loss': 0.01};
    const loss = (thickness, inner) => (
        wallLosses(air, {wood, thickness}, inner, 6e-4, inner.length * inner.width * inner.depth, 500)
    );
    const inner = {'length': 0.2, 'width': 0.08, 'depth': 0.1};
    assert.equal(loss(0.02, inner) > 0, true);
    assert.equal(loss(0.02, inner) < loss(0.01, inner), true);
    assertNear(loss(0.01, {'length': 0.08, 'width': 0.2, 'depth': 0.1}), loss(0.01, inner), 1e-9);
});


test('bemSolve, a point source', () => {
    // Point sources inside of the bar's box, with their mirror images: the pressure on its surface is known
    for (const [frequency, plane, parity] of [[2000, null, 1], [8000, null, -1], [2000, -0.03, 1]]) {
        const wavenumber = 2 * Math.PI * frequency / air.c0;
        const sources = [[1, 1], [-1, 1], [1, -1], [-1, -1]].flatMap(([sx, sy]) => {
            const point = [sx > 0 ? 0.06 : 0.09, sy * 0.004, 0.001];
            const sign = sx > 0 ? 1 : parity;
            return [{point, sign}, ...(plane === null ? [] : [{'point': [point[0], point[1], 2 * plane - point[2]], sign}])];
        });
        const field = ({center, normal}) => {
            const [pressure, derivative] = [[0, 0], [0, 0]];
            for (const {point, sign} of sources) {
                const away = center.map((value, axis) => value - point[axis]);
                const distance = Math.hypot(...away);
                const phase = wavenumber * distance;
                const [re, im] = [Math.cos(phase), Math.sin(phase)].map((value) => sign * value / (4 * Math.PI * distance));
                const cos = away.reduce((sum, value, axis) => sum + value * normal[axis], 0) / distance;
                pressure[0] += re;
                pressure[1] += im;
                derivative[0] += cos * (-re / distance - wavenumber * im);
                derivative[1] += cos * (-im / distance + wavenumber * re);
            }
            return {pressure, derivative};
        };
        const {panels, 'pressures': [solved]} = bemSolve({...geometry, plane}, wavenumber, 0.005, parity, (unique) => (
            [unique.map((panel) => field(panel).derivative)]
        ));
        const exact = panels.map((panel) => field(panel).pressure);
        const power = (values) => values.reduce((sum, [re, im]) => sum + re * re + im * im, 0);
        const error = Math.sqrt(power(exact.map(([re, im], ix) => [re - solved[ix][0], im - solved[ix][1]])) / power(exact));
        assert.equal(error < 0.04, true, `${frequency} Hz: ${error}`);
    }
});


test('bemSolver', (context) => {
    const path = join(measureFolder(context).root, 'bem.json');
    const solver = bemSolver(path);
    const still = () => 0;

    // A small piston in a plane radiates as a baffled monopole, and one in a small box's top as a free one - half as much
    const monopole = (frequency, area) => air.rho0 * air.c0 * (2 * Math.PI * frequency / air.c0 * area) ** 2 / (4 * Math.PI);
    const inPlane = {...geometry, 'plane': -1.5, 'mouth': {'length': 0.02, 'width': 0.01}};
    const [[plane]] = solver.impedances(inPlane, 500, 0.0025, 1, [{'bar': still, 'mouth': 1}]);
    assertNear(plane[0] / 2, monopole(500, 0.02 * 0.01), 0.05);
    const box = {'length': 0.12, 'width': 0.05, 'depth': 0.04, 'top': -0.0095, 'panel': 0.01};
    const inBox = {...geometry, box, 'mouth': {'length': 0.04, 'width': 0.016}};
    const shape = (at) => Math.cos(2 * Math.PI * (at / 0.15 - 0.5)) + 0.4;
    const sources = [{'bar': shape, 'mouth': 0}, {'bar': still, 'mouth': 1}];
    const boxed = solver.impedances(inBox, 300, 0.004, 1, sources);
    assertNear(boxed[1][1][0] / 2, monopole(300, 0.04 * 0.016) / 2, 0.1);

    // A bar and a mouth are coupled the same either way
    const over = solver.impedances({...geometry, 'plane': -0.015, 'mouth': {'length': 0.06, 'width': 0.016}}, 1500, 0.004, 1, sources);
    for (const [[, barMouth], [mouthBar]] of [boxed, over]) {
        const apart = Math.hypot(barMouth[0] - mouthBar[0], barMouth[1] - mouthBar[1]) / Math.hypot(...barMouth);
        assert.equal(apart < 0.05, true, `${apart}`);
    }

    // A symmetric mode's power is an even solve's, and an antisymmetric one's an odd's
    const odd = (at) => Math.sin(2 * Math.PI * (at / 0.15 - 0.5));
    for (const [mode, parity] of [[shape, 1], [odd, -1]]) {
        const [[impedance]] = solver.impedances(geometry, 1000, 0.005, parity, [{'bar': mode, 'mouth': 0}]);
        assert.equal(solver.power(geometry, mode, 1000, 0.005), impedance[0] / 2);
    }

    // Its solves are kept - only those that are used
    assert.equal(existsSync(path), false);
    solver.save();
    const kept = JSON.parse(readFileSync(path, 'utf-8'));
    assert.equal(Object.keys(kept).length, 5);
    const [key] = Object.entries(kept).find(([, impedances]) => impedances[0][0][0] === plane[0]);
    writeFileSync(path, JSON.stringify({...kept, [key]: [[[1, 2]]]}));
    const again = bemSolver(path);
    assert.deepEqual(again.impedances(inPlane, 500, 0.0025, 1, [{'bar': still, 'mouth': 1}]), [[[1, 2]]]);
    again.save();
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf-8')), {[key]: [[[1, 2]]]});
    writeFileSync(path, `${readFileSync(path, 'utf-8')} `);
    again.save();
    assert.equal(readFileSync(path, 'utf-8').trim(), JSON.stringify({[key]: [[[1, 2]]]}));
});


test('structure', (context) => {
    // The instruments' structures are the kept ones, byte for byte
    const files = ['bars/bem.json', 'bars/data/glockenspiel.json', 'bars/data/celesta.json'];
    const folder = measureFolder(context, files);
    for (const file of files.slice(1)) {
        writeFileSync(join(folder.root, file), '');
    }
    structureMain([], folder);
    for (const file of files) {
        const [written, kept] = [folder.root, join(projectRoot, 'measure')].map((root) => readFileSync(join(root, file)));
        assert.equal(written.equals(kept), true, file);
    }

    // It says each one's starting voicing
    const starts = folder.lines.map((line) => JSON.parse(line.slice(line.indexOf('{'))));
    assert.deepEqual(starts.map(({instrument, ring, hardness}) => [instrument, ring, hardness]), [
        ['glockenspiel', 7.5, 0.17], ['celesta', 17.2, 0.93]
    ]);
});
