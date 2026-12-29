// The symmetric eigenproblems of the physical models - a bar's modes (bars/bar.js), a neck's (strat/beam.js), and a string's
// in the magnets' pull (strat/magnet.js)

// Rotate two rows - by an angle whose cosine and sine are c and s
function rotate(low, high, c, s) {
    for (let k = 0; k < low.length; k++) {
        const x = low[k], y = high[k];
        high[k] = s * x + c * y;
        low[k] = c * x - s * y;
    }
}

// A symmetric matrix's eigenvalues, ascending, and its eigenvectors (null, if only its values are asked for - most of the
// work is the vectors') - Householder's tridiagonal form, then the implicit QL (EISPACK tred2 / tql2)
export function symmetricEigen(matrix, withVectors = true) {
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
    if (withVectors) {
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
    } else {
        for (let j = 0; j < n; j++) { d[j] = V[j][j]; }
    }
    e[0] = 0;
    // tql2 - on the eigenvectors as rows, so that each rotation is of two rows
    const rows = withVectors ? V.map((_, j) => Float64Array.from(V, (row) => row[j])) : null;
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
                    if (withVectors) { rotate(rows[i], rows[i + 1], c, s); }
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
    return {'values': order.map((k) => d[k]), 'vectors': withVectors ? order.map((k) => rows[k]) : null};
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
