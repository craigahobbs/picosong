// The library, for the pipelines' scripts - every instrument, loaded (see lib/instruments/), and the functions that the
// scripts synthesize notes and hits with, to check what they measured against its recording:
// import {instrumentData, measuredSamples} from '../lib.js';
import {instrumentGet, instrumentsLoad} from '../lib/instruments/index.js';

await instrumentsLoad();


/** Get an instrument's data - its measurements */
export const instrumentData = (name) => instrumentGet(name).data;

/** Synthesize an instrument's note - its samples */
export const measuredSamples = (name, noteNumber, dynamic, sampleRate, options) => (
    instrumentGet(name).samples(noteNumber, dynamic, sampleRate, options)
);

/** Synthesize a drum's hit - its samples */
export const measuredHitSamples = (drumName, dynamic, sampleRate) => instrumentGet('drums').samples(drumName, dynamic, sampleRate);
