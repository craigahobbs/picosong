// The symmetric eigenproblems of the physical models - a bar's modes (bars/bar.js), a neck's (strat/beam.js), and a string's
// in the magnets' pull (strat/magnet.js)

// Rotate two rows - by an angle whose cosine and sine are c and s
function rotate(low, high, cosine, sine) {
    for (let ix = 0; ix < low.length; ix++) {
        const lower = low[ix], upper = high[ix];
        high[ix] = sine * lower + cosine * upper;
        low[ix] = cosine * lower - sine * upper;
    }
}

// A symmetric matrix's eigenvalues, ascending, and its eigenvectors (null, if only its values are asked for - most of the
// work is the vectors') - Householder's tridiagonal form, then the implicit QL (EISPACK tred2 / tql2)
export function symmetricEigen(matrix, withVectors = true) {
    const size = matrix.length;
    const basis = matrix.map((row) => [...row]);
    const diagonal = new Float64Array(size), side = new Float64Array(size);
    for (let column = 0; column < size; column++) { diagonal[column] = basis[size - 1][column]; }
    for (let row = size - 1; row > 0; row--) {
        let scale = 0, norm = 0;
        for (let ix = 0; ix < row; ix++) { scale += Math.abs(diagonal[ix]); }
        if (scale === 0) {
            side[row] = diagonal[row - 1];
            for (let column = 0; column < row; column++) {
                diagonal[column] = basis[row - 1][column];
                basis[row][column] = 0;
                basis[column][row] = 0;
            }
        } else {
            for (let ix = 0; ix < row; ix++) { diagonal[ix] /= scale; norm += diagonal[ix] * diagonal[ix]; }
            let factor = diagonal[row - 1], gain = Math.sqrt(norm);
            if (factor > 0) { gain = -gain; }
            side[row] = scale * gain;
            norm -= factor * gain;
            diagonal[row - 1] = factor - gain;
            for (let column = 0; column < row; column++) { side[column] = 0; }
            for (let column = 0; column < row; column++) {
                factor = diagonal[column];
                basis[column][row] = factor;
                gain = side[column] + basis[column][column] * factor;
                for (let ix = column + 1; ix <= row - 1; ix++) {
                    gain += basis[ix][column] * diagonal[ix];
                    side[ix] += basis[ix][column] * factor;
                }
                side[column] = gain;
            }
            factor = 0;
            for (let column = 0; column < row; column++) { side[column] /= norm; factor += side[column] * diagonal[column]; }
            const hh = factor / (norm + norm);
            for (let column = 0; column < row; column++) { side[column] -= hh * diagonal[column]; }
            for (let column = 0; column < row; column++) {
                factor = diagonal[column]; gain = side[column];
                for (let ix = column; ix <= row - 1; ix++) { basis[ix][column] -= (factor * side[ix] + gain * diagonal[ix]); }
                diagonal[column] = basis[row - 1][column];
                basis[row][column] = 0;
            }
        }
        diagonal[row] = norm;
    }
    if (withVectors) {
        for (let row = 0; row < size - 1; row++) {
            basis[size - 1][row] = basis[row][row];
            basis[row][row] = 1;
            const norm = diagonal[row + 1];
            if (norm !== 0) {
                for (let ix = 0; ix <= row; ix++) { diagonal[ix] = basis[ix][row + 1] / norm; }
                for (let column = 0; column <= row; column++) {
                    let gain = 0;
                    for (let ix = 0; ix <= row; ix++) { gain += basis[ix][row + 1] * basis[ix][column]; }
                    for (let ix = 0; ix <= row; ix++) { basis[ix][column] -= gain * diagonal[ix]; }
                }
            }
            for (let ix = 0; ix <= row; ix++) { basis[ix][row + 1] = 0; }
        }
        for (let column = 0; column < size; column++) { diagonal[column] = basis[size - 1][column]; basis[size - 1][column] = 0; }
        basis[size - 1][size - 1] = 1;
    } else {
        for (let column = 0; column < size; column++) { diagonal[column] = basis[column][column]; }
    }
    side[0] = 0;
    // tql2 - on the eigenvectors as rows, so that each rotation is of two rows
    const rows = withVectors ? basis.map((unused, column) => Float64Array.from(basis, (row) => row[column])) : null;
    for (let ix = 1; ix < size; ix++) { side[ix - 1] = side[ix]; }
    side[size - 1] = 0;
    let shift = 0, tst1 = 0;
    const eps = 2 ** -52;
    for (let first = 0; first < size; first++) {
        tst1 = Math.max(tst1, Math.abs(diagonal[first]) + Math.abs(side[first]));
        let last = first;
        while (last < size && Math.abs(side[last]) > eps * tst1) { last++; }
        if (last > first) {
            do {
                let corner = diagonal[first];
                let pivot = (diagonal[first + 1] - corner) / (2 * side[first]);
                let radius = Math.hypot(pivot, 1);
                if (pivot < 0) { radius = -radius; }
                diagonal[first] = side[first] / (pivot + radius);
                diagonal[first + 1] = side[first] * (pivot + radius);
                const dl1 = diagonal[first + 1];
                let step = corner - diagonal[first];
                for (let ix = first + 2; ix < size; ix++) { diagonal[ix] -= step; }
                shift += step;
                pivot = diagonal[last];
                let cosine = 1, c2 = cosine, c3 = cosine, sine = 0, s2 = 0;
                const el1 = side[first + 1];
                for (let ix = last - 1; ix >= first; ix--) {
                    c3 = c2; c2 = cosine; s2 = sine;
                    corner = cosine * side[ix];
                    step = cosine * pivot;
                    radius = Math.hypot(pivot, side[ix]);
                    side[ix + 1] = sine * radius;
                    sine = side[ix] / radius;
                    cosine = pivot / radius;
                    pivot = cosine * diagonal[ix] - sine * corner;
                    diagonal[ix + 1] = step + sine * (cosine * corner + sine * diagonal[ix]);
                    if (withVectors) { rotate(rows[ix], rows[ix + 1], cosine, sine); }
                }
                pivot = -sine * s2 * c3 * el1 * side[first] / dl1;
                side[first] = sine * pivot;
                diagonal[first] = cosine * pivot;
            } while (Math.abs(side[first]) > eps * tst1);
        }
        diagonal[first] += shift;
        side[first] = 0;
    }
    const order = [...diagonal.keys()].sort((one, other) => diagonal[one] - diagonal[other]);
    return {'values': order.map((ix) => diagonal[ix]), 'vectors': withVectors ? order.map((ix) => rows[ix]) : null};
}

// The generalized symmetric eigenproblem K x = lambda M x, M positive definite: its eigenvalues, ascending, and its
// eigenvectors, M-normalized (x' M x = 1)
export function generalizedEigen(stiffness, mass) {
    const size = stiffness.length;
    // Cholesky: M = L L'
    const lower = Array.from({'length': size}, () => new Float64Array(size));
    for (let row = 0; row < size; row++) {
        for (let column = 0; column <= row; column++) {
            let sum = mass[row][column];
            for (let ix = 0; ix < column; ix++) { sum -= lower[row][ix] * lower[column][ix]; }
            if (row === column) {
                if (sum <= 0) { throw new Error('the mass matrix is not positive definite'); }
                lower[row][row] = Math.sqrt(sum);
            } else {
                lower[row][column] = sum / lower[column][column];
            }
        }
    }
    // A = inv(L) K inv(L)'
    const half = stiffness.map((row) => Float64Array.from(row));
    for (let column = 0; column < size; column++) {
        for (let row = 0; row < size; row++) {
            let sum = half[row][column];
            for (let ix = 0; ix < row; ix++) { sum -= lower[row][ix] * half[ix][column]; }
            half[row][column] = sum / lower[row][row];
        }
    }
    const symmetric = Array.from({'length': size}, () => new Array(size));
    for (let ixRow = 0; ixRow < size; ixRow++) {
        const row = Float64Array.from(half[ixRow]);
        for (let column = 0; column < size; column++) {
            let sum = row[column];
            for (let ix = 0; ix < column; ix++) { sum -= lower[column][ix] * row[ix]; }
            row[column] = sum / lower[column][column];
        }
        for (let column = 0; column < size; column++) { symmetric[ixRow][column] = row[column]; }
    }
    for (let row = 0; row < size; row++) {
        for (let column = 0; column < row; column++) {
            const mean = (symmetric[row][column] + symmetric[column][row]) / 2;
            symmetric[row][column] = mean;
            symmetric[column][row] = mean;
        }
    }
    const {values, vectors} = symmetricEigen(symmetric);
    // x = inv(L') y
    const xs = vectors.map((vector) => {
        const solution = new Float64Array(size);
        for (let row = size - 1; row >= 0; row--) {
            let sum = vector[row];
            for (let ix = row + 1; ix < size; ix++) { sum -= lower[ix][row] * solution[ix]; }
            solution[row] = sum / lower[row][row];
        }
        return solution;
    });
    return {values, 'vectors': xs};
}
