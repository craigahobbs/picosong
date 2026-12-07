// The screen's rule for the sign of contact (contact.mjs): broadband energy between a note's partials, sustained - the
// gaps' excess over SIGN_DB (dB) in a frame centred from SIGN_FROM (s) to 2 s. Calibrated by contactCalibration.mjs:
// before SIGN_FROM, the recording's notes all have broadband energy between their partials that isn't contact's (it
// doesn't grow with the pluck's strength), so nothing is judged there.
export const SIGN_FROM = 0.45, SIGN_DB = 8;
