// A research tool (see measure/README.md - the voiced instruments' pipeline is voice.mjs, which doesn't need it):
// structure.mjs uses it, once, to compute an instrument's structure. Its round-4 additions - the finite resonator box,
// and the field pressures at microphone points - are checked here (its main's checks), but have not been run for a
// score against a recording.
//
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
//
// usage: node bem.mjs - checks the solver: a point source inside the box, with its mirror images, in free air and over
// a plane (the surface's pressure is its own); a small piston in the plane (its power is a baffled monopole's); the
// impedances' reciprocity; and the glockenspiel's case - its first three bending modes' power over a rigid plane,
// against their power in free air
import {createHash} from 'node:crypto';
import {bendingModes, tunedLength} from './bar.mjs';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';

const GAUSS = {
    2: [[-0.5773502691896257, 1], [0.5773502691896257, 1]],
    4: [[-0.8611363115940526, 0.3478548451374538], [-0.3399810435848563, 0.6521451548625461],
        [0.3399810435848563, 0.6521451548625461], [0.8611363115940526, 0.3478548451374538]]
};


// A rectangle's panels - each its center, its normal, its two half-sides' vectors, its area, and its kind
function facePanels(panels, origin, u, nu, v, nv, normal, kind) {
    for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
            const center = [0, 1, 2].map((k) => origin[k] + u[k] * (i + 0.5) / nu + v[k] * (j + 0.5) / nv);
            const a = u.map((x) => x / nu / 2);
            const b = v.map((x) => x / nv / 2);
            panels.push({center, normal, a, b, 'area': 4 * Math.hypot(...a) * Math.hypot(...b), kind});
        }
    }
}


/**
 * The geometry's panels - the bar (a box: x from 0 to its length, y across its width, z through its depth, centered),
 * and the mouth (a rectangle centered under the bar, in the plane) - an even number across each symmetry
 */
export function panelsOf(geometry, size) {
    const {length: L, width: W, depth: D, mouth} = geometry;
    const even = (d) => 2 * Math.max(1, Math.ceil(d / size / 2));
    const [nx, ny, nz] = [even(L), even(W), Math.max(2, Math.ceil(D / size))];
    const panels = [];
    facePanels(panels, [0, -W / 2, D / 2], [L, 0, 0], nx, [0, W, 0], ny, [0, 0, 1], 'bar');
    facePanels(panels, [0, -W / 2, -D / 2], [L, 0, 0], nx, [0, W, 0], ny, [0, 0, -1], 'bar');
    facePanels(panels, [0, W / 2, -D / 2], [L, 0, 0], nx, [0, 0, D], nz, [0, 1, 0], 'bar');
    facePanels(panels, [0, -W / 2, -D / 2], [L, 0, 0], nx, [0, 0, D], nz, [0, -1, 0], 'bar');
    facePanels(panels, [0, -W / 2, -D / 2], [0, W, 0], ny, [0, 0, D], nz, [-1, 0, 0], 'bar');
    facePanels(panels, [L, -W / 2, -D / 2], [0, W, 0], ny, [0, 0, D], nz, [1, 0, 0], 'bar');
    if (mouth && !geometry.box) {
        const [mx, my] = [even(mouth.length), even(mouth.width)];
        facePanels(panels, [(L - mouth.length) / 2, -mouth.width / 2, geometry.plane], [mouth.length, 0, 0], mx,
            [0, mouth.width, 0], my, [0, 0, 1], 'mouth');
    }
    if (geometry.box) {
        // a resonator's box under the bar - a closed, rigid body, centered under it, its top face "top" (z), its mouth
        // (a "port" - its air plug's face) in the middle of its top: the top's panels as fine as the bar's, the rest coarser
        const {length: bl, width: bw, depth: bd, top, panel} = geometry.box;
        const [x0, x1, y0, y1, z0] = [(L - bl) / 2, (L + bl) / 2, -bw / 2, bw / 2, top - bd];
        const coarse = (d) => 2 * Math.max(1, Math.ceil(d / panel / 2));
        const [ml, mw] = [mouth.length, mouth.width];
        const [mx0, my0] = [(L - ml) / 2, -mw / 2];
        // the top - the mouth, and the four strips around it
        facePanels(panels, [mx0, my0, top], [ml, 0, 0], even(ml), [0, mw, 0], even(mw), [0, 0, 1], 'port');
        facePanels(panels, [x0, y0, top], [mx0 - x0, 0, 0], Math.max(1, Math.ceil((mx0 - x0) / size)), [0, bw, 0], even(bw), [0, 0, 1], 'box');
        facePanels(panels, [mx0 + ml, y0, top], [x1 - mx0 - ml, 0, 0], Math.max(1, Math.ceil((x1 - mx0 - ml) / size)), [0, bw, 0], even(bw), [0, 0, 1], 'box');
        facePanels(panels, [mx0, y0, top], [ml, 0, 0], even(ml), [0, my0 - y0, 0], Math.max(1, Math.ceil((my0 - y0) / size)), [0, 0, 1], 'box');
        facePanels(panels, [mx0, mw / 2, top], [ml, 0, 0], even(ml), [0, y1 - mw / 2, 0], Math.max(1, Math.ceil((y1 - mw / 2) / size)), [0, 0, 1], 'box');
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
function panelIntegrals(panel, x, k, self) {
    const {center, normal, a: ha, b: hb, area} = panel;
    let [gr, gi, hr, hi] = [0, 0, 0, 0];
    if (self) {
        const [sa, sb] = [Math.hypot(...ha), Math.hypot(...hb)];
        const diagonal = Math.hypot(sa, sb);
        gr = 4 * (sa * Math.log((sb + diagonal) / sa) + sb * Math.log((sa + diagonal) / sb)) / (4 * Math.PI);
        for (const [u, wu] of GAUSS[4]) {
            for (const [v, wv] of GAUSS[4]) {
                const r = Math.hypot(u * sa, v * sb);
                const w = wu * wv * area / 4;
                gr += w * (Math.cos(k * r) - 1) / (4 * Math.PI * r);
                gi += w * Math.sin(k * r) / (4 * Math.PI * r);
            }
        }
        return [gr, gi, 0, 0];
    }
    const distance = Math.hypot(center[0] - x[0], center[1] - x[1], center[2] - x[2]);
    const span = Math.hypot(...ha) + Math.hypot(...hb);
    const rule = GAUSS[distance < 3 * span ? 4 : 2];
    for (const [u, wu] of rule) {
        for (const [v, wv] of rule) {
            const d = [0, 1, 2].map((c) => center[c] + u * ha[c] + v * hb[c] - x[c]);
            const r = Math.hypot(...d);
            const w = wu * wv * area / 4;
            const [c, s] = [Math.cos(k * r), Math.sin(k * r)];
            const g = 1 / (4 * Math.PI * r);
            gr += w * g * c;
            gi += w * g * s;
            // dG/dn_y = G (ik - 1/r) (y - x) . n / r
            const cos = (d[0] * normal[0] + d[1] * normal[1] + d[2] * normal[2]) / r;
            hr += w * g * cos * (-c / r - k * s);
            hi += w * g * cos * (-s / r + k * c);
        }
    }
    return [gr, gi, hr, hi];
}


// A panel mirrored - across the bar's middle (x), its center line (y), or the plane (z)
function mirrored(panel, geometry, [sx, sy, sz]) {
    const {length: L, plane} = geometry;
    const point = ([x, y, z]) => [sx < 0 ? L - x : x, sy * y, sz < 0 ? 2 * plane - z : z];
    const vector = ([x, y, z]) => [sx * x, sy * y, sz * z];
    return {...panel, 'center': point(panel.center), 'normal': vector(panel.normal), 'a': vector(panel.a), 'b': vector(panel.b)};
}


// LU factorization of a dense complex matrix (rows of interleaved [re, im] Float64Arrays), with partial pivoting
function luFactor(n, a) {
    const pivots = new Int32Array(n);
    for (let col = 0; col < n; col++) {
        let pivot = col;
        let best = 0;
        for (let row = col; row < n; row++) {
            const m = Math.hypot(a[row][2 * col], a[row][2 * col + 1]);
            if (m > best) { best = m; pivot = row; }
        }
        pivots[col] = pivot;
        [a[col], a[pivot]] = [a[pivot], a[col]];
        const [pr, pi] = [a[col][2 * col], a[col][2 * col + 1]];
        const d = pr * pr + pi * pi;
        for (let row = col + 1; row < n; row++) {
            const ar = a[row];
            const [xr, xi] = [ar[2 * col], ar[2 * col + 1]];
            const fr = (xr * pr + xi * pi) / d;
            const fi = (xi * pr - xr * pi) / d;
            ar[2 * col] = fr;
            ar[2 * col + 1] = fi;
            if (fr === 0 && fi === 0) { continue; }
            const ac = a[col];
            for (let k = 2 * col + 2; k < 2 * n; k += 2) {
                ar[k] -= fr * ac[k] - fi * ac[k + 1];
                ar[k + 1] -= fr * ac[k + 1] + fi * ac[k];
            }
        }
    }
    return {n, a, pivots};
}


function luSolve({n, a, pivots}, rhs) {
    const x = rhs.map(([re, im]) => [re, im]);
    for (let col = 0; col < n; col++) {
        [x[col], x[pivots[col]]] = [x[pivots[col]], x[col]];
        for (let row = col + 1; row < n; row++) {
            const [fr, fi] = [a[row][2 * col], a[row][2 * col + 1]];
            x[row] = [x[row][0] - (fr * x[col][0] - fi * x[col][1]), x[row][1] - (fr * x[col][1] + fi * x[col][0])];
        }
    }
    for (let row = n - 1; row >= 0; row--) {
        let [sr, si] = x[row];
        for (let k = row + 1; k < n; k++) {
            const [ar, ai] = [a[row][2 * k], a[row][2 * k + 1]];
            sr -= ar * x[k][0] - ai * x[k][1];
            si -= ar * x[k][1] + ai * x[k][0];
        }
        const [pr, pi] = [a[row][2 * row], a[row][2 * row + 1]];
        const d = pr * pr + pi * pi;
        x[row] = [(sr * pr + si * pi) / d, (si * pr - sr * pi) / d];
    }
    return x;
}


/**
 * Solve the exterior problem for several sources at once
 *
 * @param {Object} geometry - {length, width, depth, plane (the plane's z - the bar's center is at 0 - or null), mouth
 *     ({length, width}, or null)}
 * @param {number} k - The wavenumber
 * @param {number} size - The panels' size (m)
 * @param {Object} symmetry - {x: 1 or -1 (the sources' parity along the bar - or 0, none), y: 1 (or 0)}
 * @param {Object[]} sources - Each {bar: x => the bar's vertical velocity at x, mouth: the mouth's velocity (up)}
 * @param {Object[]} [points] - Optional, the panels' normal derivatives - for the checks: each panel's [re, im]
 * @returns {Object} {panels (the unique panels), pressures (each source's, on them), copies}
 */
export function bemSolve(geometry, k, size, symmetry, sources, dpdn = null, points = []) {
    const all = panelsOf(geometry, size);
    const {length: L} = geometry;
    const unique = all.filter(({center}) => (!symmetry.x || center[0] < L / 2) && (!symmetry.y || center[1] < 0));
    const transforms = [];
    for (const sx of symmetry.x ? [1, -1] : [1]) {
        for (const sy of symmetry.y ? [1, -1] : [1]) {
            transforms.push({'flip': [sx, sy, 1], 'sign': (sx < 0 ? symmetry.x : 1) * (sy < 0 ? symmetry.y : 1)});
        }
    }
    const copies = transforms.length;
    const hasPlane = geometry.plane !== null && geometry.plane !== undefined && !geometry.box;
    if (hasPlane) {
        for (const {flip: [sx, sy], sign} of transforms.slice()) { transforms.push({'flip': [sx, sy, -1], sign, 'image': true}); }
    }
    const n = unique.length;
    const a = Array.from({'length': n}, () => new Float64Array(2 * n));
    const g = Array.from({'length': n}, () => new Float64Array(2 * n));
    for (let i = 0; i < n; i++) {
        const x = unique[i].center;
        a[i][2 * i] += unique[i].kind === 'mouth' ? 1 : 0.5;
        for (let j = 0; j < n; j++) {
            for (const {flip, sign, image} of transforms) {
                const isMouth = unique[j].kind === 'mouth';
                // a mouth panel's image is itself - its G counted twice (below), its H nothing
                if (isMouth && image) { continue; }
                const identity = flip[0] === 1 && flip[1] === 1 && flip[2] === 1;
                const panel = identity ? unique[j] : mirrored(unique[j], geometry, flip);
                const [gr, gi, hr, hi] = panelIntegrals(panel, x, k, identity && i === j);
                const scale = sign * (isMouth ? 2 : 1);
                if (!isMouth) {
                    a[i][2 * j] -= sign * hr;
                    a[i][2 * j + 1] -= sign * hi;
                }
                g[i][2 * j] += scale * gr;
                g[i][2 * j + 1] += scale * gi;
            }
        }
    }
    const lu = luFactor(n, a);
    const omegaRho = k * 343 * 1.21;
    const normals = sources.map((source) => unique.map(({center, normal, kind}) => {
        if (kind === 'mouth' || kind === 'port') { return source.mouth ?? 0; }
        return kind === 'box' ? 0 : normal[2] * source.bar(center[0]);
    }));
    const pressures = (dpdn ? [dpdn] : normals.map((vn) => vn.map((v) => [0, omegaRho * v]))).map((q) => {
        const rhs = Array.from({'length': n}, (_, i) => {
            let [re, im] = [0, 0];
            for (let j = 0; j < n; j++) {
                const [gr, gi] = [g[i][2 * j], g[i][2 * j + 1]];
                re -= gr * q[j][0] - gi * q[j][1];
                im -= gr * q[j][1] + gi * q[j][0];
            }
            return [re, im];
        });
        return luSolve(lu, rhs);
    });

    // the pressure at each field point - p(x) = sum_j [p_j H_j(x) - G_j(x) dp/dn_j], over every panel and its images
    const qs = dpdn ? [dpdn] : normals.map((vn) => vn.map((v) => [0, omegaRho * v]));
    const fields = pressures.map((p, source) => points.map((x) => {
        let [re, im] = [0, 0];
        for (let j = 0; j < n; j++) {
            const isMouth = unique[j].kind === 'mouth';
            for (const {flip, sign, image} of transforms) {
                if (isMouth && image) { continue; }
                const identity = flip[0] === 1 && flip[1] === 1 && flip[2] === 1;
                const panel = identity ? unique[j] : mirrored(unique[j], geometry, flip);
                const [gr, gi, hr, hi] = panelIntegrals(panel, x, k, false);
                const scale = sign * (isMouth ? 2 : 1);
                const [qr, qi] = qs[source][j];
                if (!isMouth) {
                    re += sign * (p[j][0] * hr - p[j][1] * hi);
                    im += sign * (p[j][0] * hi + p[j][1] * hr);
                }
                re -= scale * (gr * qr - gi * qi);
                im -= scale * (gr * qi + gi * qr);
            }
        }
        return [re, im];
    }));
    return {'panels': unique, pressures, normals, copies, fields};
}


/**
 * The impedances of several sources - Z[a][b] = sum over the whole surface of p^(b) v_n^(a) A ([re, im]), at the air's
 * density and speed of sound (1.21 kg/m3, 343 m/s - the solve's own)
 */
export function bemImpedances(geometry, frequency, size, symmetry, sources, points = null) {
    const k = 2 * Math.PI * frequency / 343;
    const {panels, pressures, normals, copies, fields} = bemSolve(geometry, k, size, symmetry, sources, null, points ?? []);
    const impedances = normals.map((vn) => pressures.map((p) => {
        let [re, im] = [0, 0];
        panels.forEach(({area}, j) => {
            re += p[j][0] * vn[j] * area;
            im += p[j][1] * vn[j] * area;
        });
        return [copies * re, copies * im];
    }));
    // with field points, the impedances and each source's pressure at each point
    return points ? {impedances, fields} : impedances;
}


// The cache - each solve's impedances, by its key
const CACHE_PATH = new URL('bem.json', import.meta.url);
let cache = null;
let cacheChanged = false;
const cacheUsed = new Set();

function cacheKey(geometry, frequency, size, symmetry, sources, points) {
    const panels = panelsOf(geometry, size).filter(({kind, normal}) => kind === 'bar' && normal[2] === 1);
    const samples = sources.map((source) => [panels.map(({center}) => source.bar(center[0]).toPrecision(9)), source.mouth ?? 0]);
    const text = JSON.stringify(points ? [geometry, frequency, size, symmetry, samples, points] : [geometry, frequency, size, symmetry, samples]);
    return createHash('sha256').update(text).digest('hex').slice(0, 24);
}


/** bemImpedances, cached in bem.json (saveCache writes it) */
export function cachedImpedances(geometry, frequency, size, symmetry, sources, points = null) {
    if (cache === null) {
        cache = existsSync(CACHE_PATH) ? JSON.parse(readFileSync(CACHE_PATH, 'utf-8')) : {};
    }
    const key = cacheKey(geometry, frequency, size, symmetry, sources, points);
    if (!(key in cache)) {
        cache[key] = bemImpedances(geometry, frequency, size, symmetry, sources, points);
        cacheChanged = true;
    }
    cacheUsed.add(key);
    return cache[key];
}


/** Write the cache, if it changed - its keys in order (with "prune", only the solves used since it was loaded) */
export function saveCache(prune = false) {
    if (cacheChanged || (prune && cache && Object.keys(cache).some((key) => !cacheUsed.has(key)))) {
        const keys = Object.keys(cache).filter((key) => !prune || cacheUsed.has(key));
        const sorted = Object.fromEntries(keys.toSorted().map((key) => [key, cache[key]]));
        writeFileSync(CACHE_PATH, `${JSON.stringify(sorted, null, 0)}\n`);
        cacheChanged = false;
    }
}


/** A shape's parity along the bar - 1 (symmetric), -1 (antisymmetric), or 0 (neither) */
export function parity(shape, length) {
    let [even, odd, norm] = [0, 0, 0];
    for (let i = 0; i < 40; i++) {
        const x = (i + 0.5) * length / 80;
        const [a, b] = [shape(x), shape(length - x)];
        even += (a - b) ** 2;
        odd += (a + b) ** 2;
        norm += a * a + b * b;
    }
    if (even < 1e-12 * norm) { return 1; }
    if (odd < 1e-12 * norm) { return -1; }
    return 0;
}


/** A bar mode's radiated power (W) at a modal velocity of 1 - its top and bottom faces moving with "shape(x)" */
export function bemPower(geometry, shape, frequency, size) {
    const symmetry = {'x': parity(shape, geometry.length), 'y': 1};
    const [[z]] = cachedImpedances({...geometry, 'mouth': null}, frequency, size, symmetry, [{'bar': shape}]);
    return z[0] / 2;
}


if (process.argv[1] === new URL(import.meta.url).pathname) {
    const air = {'rho0': 1.21, 'c0': 343};
    const geometry = {'length': 0.15, 'width': 0.032, 'depth': 0.009, 'plane': null, 'mouth': null};

    // A point source inside the box, with its images across the symmetries (and the plane's): its pressure on the
    // surface, from its normal derivative
    for (const [f, size, plane, symmetry] of [
        [2000, 0.005, null, {'x': 1, 'y': 1}], [8000, 0.005, null, {'x': -1, 'y': 1}], [8000, 0.0035, null, {'x': 1, 'y': 1}],
        [2000, 0.005, -0.03, {'x': 1, 'y': 1}], [8000, 0.005, -0.015, {'x': -1, 'y': 1}]
    ]) {
        const k = 2 * Math.PI * f / air.c0;
        const g = {...geometry, plane};
        const sources = [];
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
            const point = [sx > 0 ? 0.06 : 0.15 - 0.06, sy * 0.004, 0.001];
            const sign = (sx < 0 ? symmetry.x : 1) * (sy < 0 ? symmetry.y : 1);
            sources.push({point, sign});
            if (plane !== null) { sources.push({'point': [point[0], point[1], 2 * plane - point[2]], sign}); }
        }
        const field = (y, normal) => {
            let [pr, pi, qr, qi] = [0, 0, 0, 0];
            for (const {point, sign} of sources) {
                const d = [0, 1, 2].map((c) => y[c] - point[c]);
                const r = Math.hypot(...d);
                const [gr, gi] = [sign * Math.cos(k * r) / (4 * Math.PI * r), sign * Math.sin(k * r) / (4 * Math.PI * r)];
                const cos = (d[0] * normal[0] + d[1] * normal[1] + d[2] * normal[2]) / r;
                pr += gr;
                pi += gi;
                qr += cos * (-gr / r - k * gi);
                qi += cos * (-gi / r + k * gr);
            }
            return {'p': [pr, pi], 'dpdn': [qr, qi]};
        };
        const panels = panelsOf(g, size).filter(({center}) => center[0] < 0.075 && center[1] < 0);
        const exact = panels.map(({center, normal}) => field(center, normal));
        // and its field at two points - 30 cm and a meter off, away from the symmetry planes
        const far = [[0.075 + 0.15, 0.15, 0.2], [0.075 + 0.5, 0.5, 0.7071]];
        const {pressures: [p], fields: [fieldAt]} = bemSolve(g, k, size, symmetry, [], exact.map((e) => e.dpdn), far);
        const fieldError = Math.max(...far.map((x, i) => {
            const e = field(x, [0, 0, 1]).p;
            return Math.hypot(fieldAt[i][0] - e[0], fieldAt[i][1] - e[1]) / Math.hypot(...e);
        }));
        let [error, norm] = [0, 0];
        p.forEach(([pr, pi], j) => {
            error += (pr - exact[j].p[0]) ** 2 + (pi - exact[j].p[1]) ** 2;
            norm += exact[j].p[0] ** 2 + exact[j].p[1] ** 2;
        });
        console.log(`check: point sources in a 15 x 3.2 x 0.9 cm box, ${f} Hz, ${panels.length} unknowns, parity ${symmetry.x}` +
            `${plane === null ? '' : `, over a plane ${(-plane * 100).toFixed(1)} cm below its center`} - the surface pressure's RMS error ${(100 * Math.sqrt(error / norm)).toFixed(2)}%, the field's ${(100 * fieldError).toFixed(2)}%`);
    }

    // A small piston in the plane, far below the bar: its power is a baffled monopole's, rho0 c0 k^2 Q^2 / (4 pi)
    for (const f of [500, 2000]) {
        const g = {...geometry, 'plane': -1.5, 'mouth': {'length': 0.02, 'width': 0.01}};
        const sources = [{'bar': () => 0, 'mouth': 1}];
        const [[z]] = bemImpedances(g, f, 0.0025, {'x': 1, 'y': 1}, sources);
        const k = 2 * Math.PI * f / air.c0;
        const monopole = air.rho0 * air.c0 * k * k * (0.02 * 0.01) ** 2 / (4 * Math.PI);
        console.log(`check: a 2 x 1 cm piston in a plane, ${f} Hz - its power over a baffled monopole's ${(z[0] / 2 / monopole).toFixed(3)}`);
    }

    // A piston in the top of a small closed box (a resonator's mouth, its box's outside): at a low frequency its power is
    // an unbaffled monopole's, rho0 c0 k^2 Q^2 / (8 pi) - and a bar mode over the box, its reciprocity
    for (const f of [300, 1000]) {
        const g = {...geometry, 'box': {'length': 0.12, 'width': 0.05, 'depth': 0.04, 'top': -0.0045 - 0.005, 'panel': 0.01},
            'mouth': {'length': 0.04, 'width': 0.016}};
        const shape = (x) => Math.cos(2 * Math.PI * (x / 0.15 - 0.5)) + 0.4;
        const z = bemImpedances(g, f, 0.004, {'x': 1, 'y': 1}, [{'bar': shape, 'mouth': 0}, {'bar': () => 0, 'mouth': 1}]);
        const k = 2 * Math.PI * f / air.c0;
        const monopole = air.rho0 * air.c0 * k * k * (0.04 * 0.016) ** 2 / (8 * Math.PI);
        console.log(`check: a 4 x 1.6 cm piston in a 12 x 5 x 4 cm box's top, ${f} Hz - its power over a free monopole's ${(z[1][1][0] / 2 / monopole).toFixed(3)}; ` +
            `reciprocity, with a bar over it - Z_bm ${z[0][1].map((x) => x.toExponential(3)).join(' ')}, Z_mb ${z[1][0].map((x) => x.toExponential(3)).join(' ')}`);
    }

    // Reciprocity - a bar's symmetric shape and a mouth under it: Z_bm = Z_mb
    {
        const g = {...geometry, 'plane': -0.015, 'mouth': {'length': 0.06, 'width': 0.016}};
        const shape = (x) => Math.cos(2 * Math.PI * (x / 0.15 - 0.5)) + 0.4;
        const z = bemImpedances(g, 1500, 0.004, {'x': 1, 'y': 1}, [{'bar': shape, 'mouth': 0}, {'bar': () => 0, 'mouth': 1}]);
        console.log(`check: reciprocity - Z_bm ${z[0][1].map((x) => x.toExponential(4)).join(' ')}, Z_mb ${z[1][0].map((x) => x.toExponential(4)).join(' ')}`);
    }

    // The glockenspiel's case - a rigid plane under its bar (its bottom face this far above it): each of the first three
    // bending modes' radiated power, against the bar's in free air (dB)
    const steel = {'E': 2.0e11, 'rho': 7850, 'nu': 0.29, 'width': 0.032, 'thickness': 0.009};
    for (const note of [79, 84, 91]) {
        const bar = {...steel, 'length': 0};
        bar.length = tunedLength(bar, 440 * 2 ** ((note - 69) / 12), 50);
        const modes = bendingModes(bar, 50).filter((mode) => mode.frequency > 0).slice(0, 3);
        const powers = [null, 0.05, 0.03, 0.02, 0.01].map((gap) => {
            const g = {...geometry, 'length': bar.length, 'plane': gap === null ? null : -0.0045 - gap};
            return modes.map((mode) => {
                const [[z]] = bemImpedances(g, mode.frequency, Math.min(0.004, air.c0 / mode.frequency / 6), {'x': parity(mode.shape, bar.length), 'y': 1}, [{'bar': mode.shape}]);
                return 10 * Math.log10(z[0] / 2);
            });
        });
        console.log(`case: note ${note} - ` + [0.05, 0.03, 0.02, 0.01].map((gap, i) => (
            `${gap * 100} cm: mode 1 ${(powers[i + 1][0] - powers[0][0]).toFixed(1)}, mode 3 ${(powers[i + 1][2] - powers[0][2]).toFixed(1)} dB`
        )).join(' | '));
    }
}
