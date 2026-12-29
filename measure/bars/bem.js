// The bar's radiation - by a boundary element method: the bar as a rigid box (its top and bottom faces moving with a
// mode's shape, its sides and ends still), in free air, or over a rigid plane (an instrument's case - by an image), with
// an opening in the plane under it (a resonator's mouth - a piston of air, flush with the plane). The exterior Helmholtz
// problem, by collocation on flat, constant panels (the Kirchhoff-Helmholtz integral equation - e.g. S. Kirkup, The
// Boundary Element Method in Acoustics, 2nd ed., 2007): a bar panel's pressure is p_i / 2 = sum_j [p_j H_ij - G_ij dp/dn_j],
// with G = exp(ikr) / (4 pi r) and dp/dn = i omega rho0 v_n (time as exp(-i omega t)). Over a plane, G is the half
// space's - G and its image's (so the plane's own panels need no unknowns), and a mouth panel's pressure is p_i =
// -sum_j G_ij dp/dn_j + the bar's (a point on the plane sees the whole half space). The box's first interior resonance (its
// depth's) is above 19 kHz, so it needs no correction below that.
//
// The bar is symmetric across its width, and a mode is symmetric or antisymmetric along its length - so only a quarter
// of the panels are unknowns, each with its mirror images' terms (signed by the mode's parity). A solve's impedances are
// Z_ab = sum p^(b) v_n^(a) A (the pressure of source b on source a's surface velocity - so a source's radiated power at a
// velocity of 1 is Re(Z_aa) / 2, and its added mass is -Im(Z_aa) / omega), and they're kept in a cache file (bem.json),
// keyed by the solve's geometry, frequency, and sources - a solve that's cached isn't solved again.
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

// The air's density (kg/m3) and its speed of sound (m/s)
const RHO0 = 1.21, C0 = 343;

const GAUSS = {
    2: [[-0.5773502691896257, 1], [0.5773502691896257, 1]],
    4: [[-0.8611363115940526, 0.3478548451374538], [-0.3399810435848563, 0.6521451548625461],
        [0.3399810435848563, 0.6521451548625461], [0.8611363115940526, 0.3478548451374538]]
};


// A rectangle's panels - each its center, its normal, its two half-sides' vectors, its area, and its kind
function facePanels(panels, origin, along, nu, across, nv, normal, kind) {
    for (let ixAlong = 0; ixAlong < nu; ixAlong++) {
        for (let ixAcross = 0; ixAcross < nv; ixAcross++) {
            const center = [0, 1, 2].map((axis) => (
                origin[axis] + along[axis] * (ixAlong + 0.5) / nu + across[axis] * (ixAcross + 0.5) / nv
            ));
            const halfAlong = along.map((value) => value / nu / 2);
            const halfAcross = across.map((value) => value / nv / 2);
            panels.push({
                center, normal, 'a': halfAlong, 'b': halfAcross,
                'area': 4 * Math.hypot(...halfAlong) * Math.hypot(...halfAcross), kind
            });
        }
    }
}


/**
 * The geometry's panels - the bar (a box: x from 0 to its length, y across its width, z through its depth, centered),
 * and the mouth (a rectangle centered under the bar, in the plane - or in the top of a resonator's box) - an even number
 * across each symmetry
 */
function panelsOf(geometry, size) {
    const {length, width, depth, mouth} = geometry;
    const even = (extent) => 2 * Math.max(1, Math.ceil(extent / size / 2));
    const [nx, ny, nz] = [even(length), even(width), Math.max(2, Math.ceil(depth / size))];
    const panels = [];
    facePanels(panels, [0, -width / 2, depth / 2], [length, 0, 0], nx, [0, width, 0], ny, [0, 0, 1], 'bar');
    facePanels(panels, [0, -width / 2, -depth / 2], [length, 0, 0], nx, [0, width, 0], ny, [0, 0, -1], 'bar');
    facePanels(panels, [0, width / 2, -depth / 2], [length, 0, 0], nx, [0, 0, depth], nz, [0, 1, 0], 'bar');
    facePanels(panels, [0, -width / 2, -depth / 2], [length, 0, 0], nx, [0, 0, depth], nz, [0, -1, 0], 'bar');
    facePanels(panels, [0, -width / 2, -depth / 2], [0, width, 0], ny, [0, 0, depth], nz, [-1, 0, 0], 'bar');
    facePanels(panels, [length, -width / 2, -depth / 2], [0, width, 0], ny, [0, 0, depth], nz, [1, 0, 0], 'bar');
    if (mouth && !geometry.box) {
        const [mx, my] = [even(mouth.length), even(mouth.width)];
        facePanels(panels, [(length - mouth.length) / 2, -mouth.width / 2, geometry.plane], [mouth.length, 0, 0], mx,
            [0, mouth.width, 0], my, [0, 0, 1], 'mouth');
    }
    if (geometry.box) {
        // a resonator's box under the bar - a closed, rigid body, centered under it, its top face "top" (z), its mouth
        // (a "port" - its air plug's face) in the middle of its top: the top's panels as fine as the bar's, the rest coarser
        const {length: bl, width: bw, depth: bd, top, panel} = geometry.box;
        const [x0, x1, y0, y1, z0] = [(length - bl) / 2, (length + bl) / 2, -bw / 2, bw / 2, top - bd];
        const coarse = (extent) => 2 * Math.max(1, Math.ceil(extent / panel / 2));
        const [ml, mw] = [mouth.length, mouth.width];
        const [mx0, my0] = [(length - ml) / 2, -mw / 2];
        // the top - the mouth, and the four strips around it
        facePanels(panels, [mx0, my0, top], [ml, 0, 0], even(ml), [0, mw, 0], even(mw), [0, 0, 1], 'port');
        facePanels(
            panels, [x0, y0, top], [mx0 - x0, 0, 0], Math.max(1, Math.ceil((mx0 - x0) / size)), [0, bw, 0], even(bw), [0, 0, 1],
            'box'
        );
        facePanels(
            panels, [mx0 + ml, y0, top], [x1 - mx0 - ml, 0, 0], Math.max(1, Math.ceil((x1 - mx0 - ml) / size)), [0, bw, 0],
            even(bw), [0, 0, 1], 'box'
        );
        facePanels(
            panels, [mx0, y0, top], [ml, 0, 0], even(ml), [0, my0 - y0, 0], Math.max(1, Math.ceil((my0 - y0) / size)),
            [0, 0, 1], 'box'
        );
        facePanels(
            panels, [mx0, mw / 2, top], [ml, 0, 0], even(ml), [0, y1 - mw / 2, 0], Math.max(1, Math.ceil((y1 - mw / 2) / size)),
            [0, 0, 1], 'box'
        );
        // the bottom, the sides, and the ends
        facePanels(panels, [x0, y0, z0], [bl, 0, 0], coarse(bl), [0, bw, 0], coarse(bw), [0, 0, -1], 'box');
        facePanels(panels, [x0, y1, z0], [bl, 0, 0], coarse(bl), [0, 0, bd], Math.max(1, Math.ceil(bd / panel)), [0, 1, 0], 'box');
        facePanels(panels, [x0, y0, z0], [bl, 0, 0], coarse(bl), [0, 0, bd], Math.max(1, Math.ceil(bd / panel)), [0, -1, 0], 'box');
        facePanels(panels, [x0, y0, z0], [0, bw, 0], coarse(bw), [0, 0, bd], Math.max(1, Math.ceil(bd / panel)), [-1, 0, 0], 'box');
        facePanels(panels, [x1, y0, z0], [0, bw, 0], coarse(bw), [0, 0, bd], Math.max(1, Math.ceil(bd / panel)), [1, 0, 0], 'box');
    }
    return panels;
}


// A panel's G and H integrals (H = dG/dn_y) at the point x - by Gauss quadrature, or, at its own center, exactly (1/r)
// and by quadrature (the rest) - its H is 0 there (it's flat)
function panelIntegrals(panel, point, waveNumber, self) {
    const {center, normal, a: ha, b: hb, area} = panel;
    let [gr, gi, hr, hi] = [0, 0, 0, 0];
    if (self) {
        const [sa, sb] = [Math.hypot(...ha), Math.hypot(...hb)];
        const diagonal = Math.hypot(sa, sb);
        gr = 4 * (sa * Math.log((sb + diagonal) / sa) + sb * Math.log((sa + diagonal) / sb)) / (4 * Math.PI);
        for (const [atA, wu] of GAUSS[4]) {
            for (const [atB, wv] of GAUSS[4]) {
                const distance = Math.hypot(atA * sa, atB * sb);
                const weight = wu * wv * area / 4;
                gr += weight * (Math.cos(waveNumber * distance) - 1) / (4 * Math.PI * distance);
                gi += weight * Math.sin(waveNumber * distance) / (4 * Math.PI * distance);
            }
        }
        return [gr, gi, 0, 0];
    }
    const apart = Math.hypot(center[0] - point[0], center[1] - point[1], center[2] - point[2]);
    const span = Math.hypot(...ha) + Math.hypot(...hb);
    const rule = GAUSS[apart < 3 * span ? 4 : 2];
    for (const [atA, wu] of rule) {
        for (const [atB, wv] of rule) {
            const offset = [0, 1, 2].map((axis) => center[axis] + atA * ha[axis] + atB * hb[axis] - point[axis]);
            const distance = Math.hypot(...offset);
            const weight = wu * wv * area / 4;
            const [cosine, sine] = [Math.cos(waveNumber * distance), Math.sin(waveNumber * distance)];
            const green = 1 / (4 * Math.PI * distance);
            gr += weight * green * cosine;
            gi += weight * green * sine;
            // dG/dn_y = G (ik - 1/r) (y - x) . n / r
            const cos = (offset[0] * normal[0] + offset[1] * normal[1] + offset[2] * normal[2]) / distance;
            hr += weight * green * cos * (-cosine / distance - waveNumber * sine);
            hi += weight * green * cos * (-sine / distance + waveNumber * cosine);
        }
    }
    return [gr, gi, hr, hi];
}


// A panel mirrored - across the bar's middle (x), its center line (y), or the plane (z)
function mirrored(panel, geometry, [sx, sy, sz]) {
    const {length, plane} = geometry;
    const point = ([along, across, up]) => [sx < 0 ? length - along : along, sy * across, sz < 0 ? 2 * plane - up : up];
    const vector = ([along, across, up]) => [sx * along, sy * across, sz * up];
    return {...panel, 'center': point(panel.center), 'normal': vector(panel.normal), 'a': vector(panel.a), 'b': vector(panel.b)};
}


// LU factorization of a dense complex matrix (rows of interleaved [re, im] Float64Arrays), with partial pivoting
function luFactor(size, matrix) {
    const pivots = new Int32Array(size);
    for (let col = 0; col < size; col++) {
        let pivot = col;
        let best = 0;
        for (let row = col; row < size; row++) {
            const magnitude = Math.hypot(matrix[row][2 * col], matrix[row][2 * col + 1]);
            if (magnitude > best) { best = magnitude; pivot = row; }
        }
        pivots[col] = pivot;
        [matrix[col], matrix[pivot]] = [matrix[pivot], matrix[col]];
        const [pr, pi] = [matrix[col][2 * col], matrix[col][2 * col + 1]];
        const norm = pr * pr + pi * pi;
        for (let row = col + 1; row < size; row++) {
            const ar = matrix[row];
            const [xr, xi] = [ar[2 * col], ar[2 * col + 1]];
            const fr = (xr * pr + xi * pi) / norm;
            const fi = (xi * pr - xr * pi) / norm;
            ar[2 * col] = fr;
            ar[2 * col + 1] = fi;
            if (fr === 0 && fi === 0) { continue; }
            const ac = matrix[col];
            for (let cell = 2 * col + 2; cell < 2 * size; cell += 2) {
                ar[cell] -= fr * ac[cell] - fi * ac[cell + 1];
                ar[cell + 1] -= fr * ac[cell + 1] + fi * ac[cell];
            }
        }
    }
    return {'n': size, 'a': matrix, pivots};
}


function luSolve({'n': size, 'a': matrix, pivots}, rhs) {
    const solution = rhs.map(([re, im]) => [re, im]);
    for (let col = 0; col < size; col++) {
        [solution[col], solution[pivots[col]]] = [solution[pivots[col]], solution[col]];
        for (let row = col + 1; row < size; row++) {
            const [fr, fi] = [matrix[row][2 * col], matrix[row][2 * col + 1]];
            solution[row] = [
                solution[row][0] - (fr * solution[col][0] - fi * solution[col][1]),
                solution[row][1] - (fr * solution[col][1] + fi * solution[col][0])
            ];
        }
    }
    for (let row = size - 1; row >= 0; row--) {
        let [sr, si] = solution[row];
        for (let later = row + 1; later < size; later++) {
            const [ar, ai] = [matrix[row][2 * later], matrix[row][2 * later + 1]];
            sr -= ar * solution[later][0] - ai * solution[later][1];
            si -= ar * solution[later][1] + ai * solution[later][0];
        }
        const [pr, pi] = [matrix[row][2 * row], matrix[row][2 * row + 1]];
        const norm = pr * pr + pi * pi;
        solution[row] = [(sr * pr + si * pi) / norm, (si * pr - sr * pi) / norm];
    }
    return solution;
}


/**
 * Solve the exterior problem for several sources at once
 *
 * @param {Object} geometry - {length, width, depth, plane (the plane's z - the bar's center is at 0 - or null), mouth
 *     ({length, width}, or null), box (a resonator's, optional)}
 * @param {number} k - The wavenumber
 * @param {number} size - The panels' size (m)
 * @param {number} parity - The sources' parity along the bar - 1 (symmetric), or -1 (antisymmetric)
 * @param {function} derivativesOf - Given the unique panels, each source's normal derivatives of the pressure on them - each
 *     panel's [re, im]
 * @returns {Object} {panels (the unique panels), pressures (each source's, on them), copies}
 */
export function bemSolve(geometry, waveNumber, size, parity, derivativesOf) {
    const unique = panelsOf(geometry, size).filter(({center}) => center[0] < geometry.length / 2 && center[1] < 0);
    const transforms = [1, -1].flatMap((sx) => [1, -1].map((sy) => ({'flip': [sx, sy, 1], 'sign': sx < 0 ? parity : 1})));
    const copies = transforms.length;
    if (geometry.plane !== null) {
        for (const {flip: [sx, sy], sign} of transforms.slice()) { transforms.push({'flip': [sx, sy, -1], sign, 'image': true}); }
    }
    const count = unique.length;
    const matrix = Array.from({'length': count}, () => new Float64Array(2 * count));
    const greens = Array.from({'length': count}, () => new Float64Array(2 * count));
    for (let row = 0; row < count; row++) {
        const point = unique[row].center;
        matrix[row][2 * row] += unique[row].kind === 'mouth' ? 1 : 0.5;
        for (let column = 0; column < count; column++) {
            for (const [ix, {flip, sign, image}] of transforms.entries()) {
                const isMouth = unique[column].kind === 'mouth';
                // a mouth panel's image is itself - its G counted twice (below), its H nothing
                if (isMouth && image) { continue; }
                const panel = ix === 0 ? unique[column] : mirrored(unique[column], geometry, flip);
                const [gr, gi, hr, hi] = panelIntegrals(panel, point, waveNumber, ix === 0 && row === column);
                const scale = sign * (isMouth ? 2 : 1);
                if (!isMouth) {
                    matrix[row][2 * column] -= sign * hr;
                    matrix[row][2 * column + 1] -= sign * hi;
                }
                greens[row][2 * column] += scale * gr;
                greens[row][2 * column + 1] += scale * gi;
            }
        }
    }
    const lu = luFactor(count, matrix);
    const pressures = derivativesOf(unique).map((derivatives) => {
        const rhs = Array.from({'length': count}, (unused, row) => {
            let [re, im] = [0, 0];
            for (let column = 0; column < count; column++) {
                const [gr, gi] = [greens[row][2 * column], greens[row][2 * column + 1]];
                re -= gr * derivatives[column][0] - gi * derivatives[column][1];
                im -= gr * derivatives[column][1] + gi * derivatives[column][0];
            }
            return [re, im];
        });
        return luSolve(lu, rhs);
    });
    return {'panels': unique, pressures, copies};
}


/**
 * The impedances of several sources - Z[a][b] = sum over the whole surface of p^(b) v_n^(a) A ([re, im])
 *
 * @param {Object[]} sources - Each {bar: x => the bar's vertical velocity at x, mouth: the mouth's velocity (up)}
 */
function bemImpedances(geometry, frequency, size, parity, sources) {
    const waveNumber = 2 * Math.PI * frequency / C0;
    const velocities = (panels) => sources.map((source) => panels.map(({center, normal, kind}) => {
        if (kind === 'mouth' || kind === 'port') { return source.mouth; }
        return kind === 'box' ? 0 : normal[2] * source.bar(center[0]);
    }));
    const {panels, pressures, copies} = bemSolve(geometry, waveNumber, size, parity, (unique) => (
        velocities(unique).map((vn) => vn.map((velocity) => [0, waveNumber * C0 * RHO0 * velocity]))
    ));
    return velocities(panels).map((vn) => pressures.map((pressure) => {
        let [re, im] = [0, 0];
        panels.forEach(({area}, ix) => {
            re += pressure[ix][0] * vn[ix] * area;
            im += pressure[ix][1] * vn[ix] * area;
        });
        return [copies * re, copies * im];
    }));
}


/** A shape's parity along the bar - 1 (symmetric), or -1 (antisymmetric), whichever it's nearer */
function parityOf(shape, length) {
    let [even, odd] = [0, 0];
    for (let step = 0; step < 40; step++) {
        const place = (step + 0.5) * length / 80;
        const [here, there] = [shape(place), shape(length - place)];
        even += (here - there) ** 2;
        odd += (here + there) ** 2;
    }
    return even < odd ? 1 : -1;
}


/**
 * The solver, with a cache - a file of its solves' impedances, by their keys (a hash of what was solved)
 *
 * @param {string} path - The cache's file's path
 * @returns {Object} {impedances (bemImpedances, cached), power (a bar mode's radiated power, W, at a modal velocity of 1 - its
 *     top and bottom faces moving with its shape), save (write the solves that were used, if any other is in the file, or
 *     any isn't)}
 */
export function bemSolver(path) {
    const kept = existsSync(path) ? JSON.parse(readFileSync(path, 'utf-8')) : {};
    const used = {};
    const impedances = (geometry, frequency, size, parity, sources) => {
        const panels = panelsOf(geometry, size).filter(({kind, normal}) => kind === 'bar' && normal[2] === 1);
        // (its key's numbers are rounded, a shape's to a millionth of its largest - so that a solve is the same if its
        // modes were computed otherwise)
        const samples = sources.map((source) => {
            const shape = panels.map(({center}) => source.bar(center[0])), most = Math.max(...shape.map(Math.abs), 1e-99);
            return [most, shape.map((value) => Math.round(1e6 * value / most)), source.mouth];
        });
        const text = JSON.stringify([geometry, frequency, size, {'x': parity, 'y': 1}, samples],
            (name, value) => (typeof value === 'number' ? Number(value.toPrecision(8)) : value));
        const key = createHash('sha256').update(text).digest('hex').slice(0, 24);
        used[key] ??= kept[key] ?? bemImpedances(geometry, frequency, size, parity, sources);
        return used[key];
    };
    return {
        impedances,
        'power': (geometry, shape, frequency, size) => (
            impedances(geometry, frequency, size, parityOf(shape, geometry.length), [{'bar': shape, 'mouth': 0}])[0][0][0] / 2
        ),
        'save': () => {
            const keys = Object.keys(used).sort();
            if (keys.join() !== Object.keys(kept).join()) {
                writeFileSync(path, `${JSON.stringify(Object.fromEntries(keys.map((key) => [key, used[key]])))}\n`);
            }
        }
    };
}
