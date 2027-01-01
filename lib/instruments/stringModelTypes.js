// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/instruments/stringModelTypes */

import {schemaParse, schemaValidate} from 'bare-script/lib/include.js';


// The string model's input - the engine's (lib/instruments/stringModel.js) declared input: the flat set of named values,
// and the parts switched on, that a modeled instrument is. Whatever is layered above it (an instrument file, its
// player's, a materials library, presets) resolves to this, so the engine doesn't change when a layer is added. Each
// member is a value the engine reads - its test checks that every value the engine reads is declared here. Units are
// SI (m, kg, s, N, Pa, Hz), but where a member says otherwise.
const stringModelTypesText = `\
# A modeled instrument - the string model's input
struct StringModel

    # The instrument's name
    string(len > 0) name

    # Its values
    StringModelValues values

    # Its parts, each switched on (true) or off
    StringModelParts on


# A row of a table - [x, y]: a gauge (m) and its value, or a frequency (Hz) and its value
typedef float[len == 2] TableRow

# A table, in order of its first column
typedef TableRow[len > 0] Table

# A row of a measured admittance - [frequency (Hz), conductance, susceptance (s/kg)]
typedef float[len == 3] AdmittanceRow

# Numbers
typedef float[] Floats


# The string model's values
struct StringModelValues

    #
    # The strings - each array has a value for each string (E4 first)
    #

    # Each string's gauge - its outer diameter
    float(> 0)[len > 0] gauge

    # Whether each string is wound
    bool[len > 0] wound

    # Each string's open note (a MIDI note number - A4 = 440 Hz)
    optional int(>= 0, <= 127)[len > 0] openNote

    # Each string's open frequency (Hz) - a setup's, for its openNote
    optional float(> 0)[len > 0] openFrequency

    # Each string's vibrating length, bridge to nut
    float(> 0)[len > 0] length

    # Steel's density (kg/m^3) - a plain string's mass, by its area
    optional float(> 0) steelDensity

    # Steel's modulus (Pa) by gauge - a plain string's bending and stretch
    optional Table plainModulus

    # A wound string's mass by gauge - its unit weight over its outer area (kg/m^3)
    optional Table woundDensity

    # A wound string's stretch by gauge - its EA over its outer area (Pa)
    optional Table woundModulus

    # A wound string's core diameter over its outer, by gauge
    optional Table woundCoreRatio

    # A wound string's core's modulus (Pa) - its bending
    float(> 0) steelModulus

    # Each string's measured mass (kg/m) - a setup's own string, for its gauge's and material's
    optional float(> 0)[len > 0] unitWeight

    # Each string's measured stretch, EA (N) - a setup's own string, for its gauge's and material's
    optional float(> 0)[len > 0] axialStiffness

    #
    # The losses
    #

    # The air's viscosity (Pa s)
    float(> 0) airViscosity

    # The air's density (kg/m^3)
    float(> 0) airDensity

    # Steel's internal friction in bending - a loss angle
    float(>= 0) plainLossAngle

    # Steel's thermal expansion (1/K)
    float(> 0) steelExpansion

    # Steel's heat capacity (J/(kg K))
    float(> 0) steelHeatCapacity

    # Steel's thermal conductivity (W/(m K)) - with it, Zener's thermoelastic angle
    optional float(> 0) steelConductivity

    # The temperature (K)
    float(> 0) temperature

    # A plain string's frequency-independent Q - a setup's
    optional float(> 0) plainDislocationQ

    # Each wound string's bending loss angle (null for a plain string)
    float(nullable, >= 0)[len > 0] woundLossAngle

    # Each wound string's frequency-independent Q (null for a plain string)
    float(nullable, > 0)[len > 0] woundQ

    # Each string's measured Q on rigid supports, [frequency (Hz), Q] by frequency (null for none) - a setup's
    optional Table(nullable)[len > 0] isolatedQ

    #
    # The bridge, the neck, the nut, and the hand
    #

    # The bridge's spring (N/m)
    float(> 0) bridgeStiffness

    # The bridge's conductance (s/kg)
    float(>= 0) bridgeConductance

    # The bridge's conductance by frequency (Hz, s/kg), from its first frequency
    optional Table bridgeTable

    # How much longer a fretted string is in its plane than toward the body, in its gauges (the inPlaneEnd part)
    optional float(>= 0) inPlaneDiameters

    # How much longer each open string is in its plane, at the nut (m)
    optional float(>= 0)[len > 0] inPlaneNut

    # A note's partials' own two vibrations (the ownDirections part) - each partial's number, how far the second is under the
    # first (Hz), how much faster it fades (1/s), and its strength re the first's (a complex number - its two parts)
    optional OwnVibration[] ownVibrations

    # The saddle's seating - a factor on the bridge's table
    optional float(> 0) saddleSeating

    # The neck's modes
    NeckMode[] neckModes

    # The neck's in-plane modes, relative to its modes
    NeckInPlane neckInPlane

    # The neck's beam's length (a pinned-free beam - its modes' shapes)
    float(> 0) neckBeamLength

    # The strings' spacing at the nut
    float(> 0) stringSpacingNut

    # The fret the nut's peaks were measured with the hand at
    optional int(>= 0) nutPeakHandFret

    # The nut's own conductance by frequency (Hz, s/kg), from its first frequency - an open string's
    optional Table nutTable

    # The nut's fit - a factor on its table
    optional float(> 0) nutFit

    # The fretting hand's damping of the neck's modes
    HandDamping handDamping

    # A setup's support's admittance, by direction
    optional SupportAdmittance supportAdmittance

    # A setup's support's modes
    optional NeckMode[] supportModes

    # A capo's mass (kg)
    optional float(> 0) capoMass

    # The share of what passes a fretted note's fret that the finger behind it absorbs (1: all of it, and none returned)
    optional float(>= 0) stoppedEndAbsorption

    #
    # The frets
    #

    # The frets' count
    optional int(> 0) fretCount

    # The neck's relief, at its relief fret
    float(>= 0) relief

    # The fret the relief is measured at
    int(> 0) reliefFret

    # Each string's action - its height over its action fret
    float(> 0)[len > 0] action

    # The fret the action is measured at
    int(> 0) actionFret

    # Each string's height over the first fret
    float(> 0)[len > 0] actionNut

    # The frets' crowns' radius
    float(> 0) fretCrownRadius

    # The frets' modulus (Pa)
    float(> 0) fretModulus

    # The frets' Poisson's ratio
    float(> 0, < 0.5) fretPoisson

    # The strings' Poisson's ratio
    float(> 0, < 0.5) stringPoisson

    # A factor on the contact's stiffness
    float(> 0) contactStiffnessFactor

    # The frets' friction on the string's in-plane motion - Coulomb's coefficient
    optional float(>= 0) fretFrictionCoefficient

    # The largest pluck that reaches no fret (N) - each string's, at frets 0 to the last
    optional Floats[len > 0] contactLimit

    # The largest pluck that reaches no fret at the player's own gesture (N) - each string's, at frets 0 to the last
    optional Floats[len > 0] contactLimitPlayed

    # The gesture that contactLimitPlayed is of - its release angle (degrees), and its pluck's position (m)
    optional float[len == 2] contactLimitGesture

    # A setup's frets, [position (m from the nut), height] - for its fretCount's
    optional Table fretProfile

    #
    # The pickups and the circuit
    #

    # The bridge pickup's position for each string (m from the saddle)
    float(> 0)[len > 0] pickupPosition

    # The middle pickup's position for each string
    float(> 0)[len > 0] pickupPositionMiddle

    # The neck pickup's position for each string
    float(> 0)[len > 0] pickupPositionNeck

    # The pickups' height under each string
    float(> 0)[len > 0] pickupHeight

    # The pickup's transfer (V per m/s)
    float(> 0) pickupTransfer

    # The pickup's aperture
    PickupAperture pickupAperture

    # The pickup's flux law
    PickupFluxLaw pickupFluxLaw

    # The gauge the pickup's sensitivity is relative to
    float(> 0) pickupReferenceGauge

    # The height the pickup's sensitivity is relative to
    float(> 0) pickupReferenceHeight

    # The winding's magnetic effectiveness
    float(>= 0) windingEfficiency

    # The pickup's sensitivity to in-plane motion, relative to normal
    float(>= 0) pickupInPlaneRatio

    # The magnet's strength - its pull on the reference string at the reference distance (N)
    optional float(> 0) magnetStrength

    # The pickup's resistance (ohm)
    float(> 0) pickupR

    # The pickup's inductance (H)
    float(> 0) pickupL

    # The pickup's eddy-current resistance (ohm)
    float(> 0) pickupRq

    # The pickup's capacitance (F)
    float(> 0) pickupC

    # The volume pot (ohm)
    float(> 0) volumePot

    # The cable's capacitance (F)
    float(>= 0) cable

    # The input's resistance (ohm)
    float(> 0) inputR

    # The input's capacitance (F)
    float(>= 0) inputC

    #
    # The learned response - what's between the string's motion and the recording that no part explains
    #

    # Its curve by frequency (Hz, dB)
    optional Table responseFrequency

    # Its curve by wavenumber (1/m, dB)
    optional Table responseWavenumber

    # Its tilt by the pluck's force
    optional ResponseTilt responseTilt

    # What's left of a mode that's plucked at its node, by the pluck's force (N, a share)
    optional Table responseComb

    # How much louder a mode starts than it goes on, by frequency (Hz, dB)
    optional Table responseStart

    #
    # The body's own ringing, as a string is let go - what a microphone hears beside the string
    #

    # Its resonances - each one's frequency (Hz), its fade (dB/s), and its level (dB, re the pluck's wave)
    optional Resonance[len > 0] bodyResonances

    #
    # The knock - the burst of noise that a hard pluck starts with
    #

    # Its resonances, as the body's
    optional Resonance[len > 0] knockResonances

    # How much louder it is than the string, for each doubling of the pluck's force
    optional Kick knockKick

    #
    # The plectrum
    #

    # The pick's modulus (Pa)
    float(> 0) pickModulus

    # The pick's density (kg/m^3)
    float(> 0) pickDensity

    # The pick's Poisson's ratio
    float(> 0, < 0.5) pickPoisson

    # The pick's loss factor
    float(>= 0) pickLoss

    # The pick's thickness
    float(> 0) pickThickness

    # The pick's outline's radius at its tip
    float(> 0) pickOutlineRadius

    # The pick's outline's half angle (degrees)
    float(> 0) pickOutlineAngle

    # The pick's edge's radius
    float(> 0) pickEdgeRadius

    # The pick's kinetic friction on the string
    float(>= 0) pickFriction

    # The pick's static friction on the string
    float(>= 0) pickStaticFriction

    # The grip's stiffness (N m/rad)
    float(> 0) pickGrip

    #
    # The player
    #

    # The pick's free length, beyond the grip
    float(> 0) pickFreeLength

    # The pick's angle to the string (degrees)
    float pickAngle

    # The pick's speed across the string (m/s)
    float(> 0) pickSpeed

    # The pick's depth into the strings, by dynamic
    Dynamics pickDepth

    # The pluck's position (m from the bridge)
    float(> 0) pluckPosition

    # The pluck's force by dynamic (N)
    Dynamics pluckForce

    # The pluck's release time
    float(> 0) releaseTime

    # The pluck's angle to the fretboard (degrees)
    float releaseAngle

    # The pickups selected - a pickup's name, or two joined by "+"
    optional string(len > 0) pickupSelection


# A neck's (or a support's) mode
struct NeckMode

    # The mode's name
    optional string name

    # Its direction - a support's mode's ("z" or "y")
    optional string direction

    # Its frequency (Hz)
    float(> 0) frequency

    # Its damping ratio
    float(> 0) damping

    # Its beam shape - the pinned-free beam's mode number
    optional int(>= 1, <= 3) shape

    # Its peak admittance at the nut for each string (s/kg - null where it isn't measured)
    optional float(nullable, > 0)[nullable, len > 0] nut

    # Its peak admittance (s/kg) - a support's mode's
    optional float(> 0) peak

    # Whether it's a torsion mode
    optional bool torsion

    # Its tabulated, mass-normalized shape
    optional ModeShape table


# A mode's tabulated shape - mass-normalized (1/sqrt(kg)), sampled every step from its first position
struct ModeShape

    # The first sample's position (m from the bridge)
    float from

    # The samples' spacing (m)
    float(> 0) step

    # The samples
    float[len >= 2] values


# The neck's in-plane modes, relative to its normal modes
struct NeckInPlane

    # Their frequencies' ratio
    float(> 0) frequencyRatio

    # Their conductances' ratio
    float(>= 0) conductanceRatio


# The fretting hand's damping - each neck mode's held / free ratio at frets
struct HandDamping

    # A factor on the ratios
    float(> 0) scale

    # The frets
    int(>= 0)[len > 0] frets

    # Each mode's ratios at the frets, by its name
    Floats{} ratios


# A support's admittance, by direction
struct SupportAdmittance

    # Normal to the board
    AdmittanceRow[len > 0] z

    # In the board's plane
    AdmittanceRow[len > 0] y


# The pickup's aperture
struct PickupAperture

    # Its wavenumber (1/m)
    float(> 0) k0

    # Its power
    float(> 0) power


# The pickup's flux law
struct PickupFluxLaw

    # Its Delta (m)
    float(> 0) Delta


# A partial's own two vibrations
typedef float[len == 5] OwnVibration


# A learned response's tilt by the pluck's force - dB an octave for each doubling of the force (N), about a frequency (Hz)
struct ResponseTilt
    float perDoubling
    float(> 0) force
    float(> 0) frequency


# What rings beside the string - its frequency (Hz), its fade (dB/s), and its level (dB)
typedef float[len == 3] Resonance


# How much more it rings than the string - dB for each doubling of the force, from a force (N)
struct Kick
    float perDoubling
    float(> 0) force


# A value for each dynamic
struct Dynamics
    float pp
    float mf
    float ff


# The parts, each switched on (true) or off - a part that's absent is off
struct StringModelParts
    optional bool strings
    optional bool air
    optional bool plainLoss
    optional bool woundLoss
    optional bool measuredLoss
    optional bool tensionModulation
    optional bool bridge
    optional bool neck
    optional bool nut
    optional bool hand
    optional bool stoppedEnd
    optional bool inPlaneEnd
    optional bool ownDirections
    optional bool frets
    optional bool fretFriction
    optional bool capo
    optional bool support
    optional bool pickup
    optional bool aperture
    optional bool pickupNonlinearity
    optional bool pickupSensitivity
    optional bool pickupInPlane
    optional bool magnet
    optional bool circuit
    optional bool response
    optional bool body
    optional bool knock
    optional bool plectrum
    optional bool player
`;


/**
 * The string model's input types - its Schema Markdown, parsed
 *
 * @type {Object}
 */
export const stringModelTypes = schemaParse(stringModelTypesText);


/**
 * Validate a modeled instrument - the string model's input
 *
 * @param {Object} data - The instrument ({name, values, on})
 * @returns {Object} The instrument
 * @throws {Error} The instrument isn't valid - its first error
 */
export function validateStringModel(data) {
    return schemaValidate(stringModelTypes, 'StringModel', data);
}
