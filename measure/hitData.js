// A hit's measurements (see drums/analyze.js) in the library's data's form, rounded and moved by "shift" (dB) - its tones,
// more than 60 dB below the hit's loudest dropped, and its noise bands, more than "bandFloor" dB below it dropped
export const round = (value, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;
const slope = (value) => round(Math.min(Math.max(value, -30000), -0.5));

export function hitData({tones, bands}, shift, frequencyDigits, bandFloor) {
    const top = Math.max(...tones.map(([, level]) => level), ...bands.map(([level]) => level));
    return [
        tones.filter(([, level]) => level >= top - 60).flatMap(([frequency, level, s1, knee, s2]) => [
            round(frequency, frequencyDigits), round(level + shift), slope(s1), round(Math.max(knee, 0), 3), slope(s2)
        ]),
        bands.flatMap(([level, rise, s1, knee, s2], ix) => (
            level >= top - bandFloor ? [ix, round(level + shift), round(rise, 4), slope(s1), round(Math.max(knee, 0), 3), slope(s2)] : []
        ))
    ];
}
