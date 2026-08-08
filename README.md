# Rehearsal — Musician's Practice Kit

A practice companion for musicians — from solo performers to choir and band
directors. Built as a fast, installable web app (PWA) with the Web Audio API.

## Tools

- **Tuning Drone** — a warm, sustained reference pitch to tune, sing, and center
  intonation against. Choose any note/octave, pick a timbre (Pure / Reed /
  String / Organ), adjust warmth and volume, and layer an octave or perfect
  fifth to build a fuller harmonic anchor for the whole ensemble.
- **Metronome** — sample-accurate timing (Web Audio lookahead scheduler),
  30–300 BPM with tempo terms and tap tempo. Full time-signature control: any
  numerator (1–16) over a **2 / 4 / 8 / 16** beat unit, one-tap **common-meter
  presets** (4/4, 6/8, 9/8, 12/8, 5/4, 7/8, 3/2, cut time…), and a **tappable
  per-beat accent pattern** — each beat cycles strong → normal → silent, so
  compound and odd meters actually feel right. Optional subdivisions and a live
  beat display.
- **Pitch Pipe** — tap any pitch for an instant reference; a Hold mode sustains
  the note for handing out starting pitches.
- **Chromatic Tuner** — microphone input with autocorrelation pitch detection,
  a swinging needle, note name, and cents-off readout.

A global **concert-pitch (A4)** control up top (415–466 Hz) retunes every tool.

### Run several at once

Every tool keeps running when you switch tabs, so you can hold a drone *and*
run the metronome (and sustain a pitch, and listen on the tuner) at the same
time. A persistent **"now sounding"** bar shows everything that's active from
any tab, with a stop button per tool; active tools also get a glowing dot on
their tab. Under the hood all tools stay mounted and share one `AudioContext`,
coordinated through a small activity context (`src/activity.tsx`).

**Stop everything at once** with the **Stop all** button in that bar (shown
whenever anything is running) or by pressing **Esc**.

**Tuning against other tools.** Because the tuner listens through the mic, the
drone/metronome/pipe can bleed in through your speakers and skew the reading. By
default the tuner **mutes the app's own output** while the mic is open (it
silences the master bus, not the mic). Turn off *"Mute other tools"* when you
deliberately want to tune against a sounding drone — and in that case the tuner
shows a short headphone reminder, since that's exactly when speaker bleed
matters.

## Design

"Analog Conservatory" — warm charcoal, brass, and patina-teal, with an engraved
serif display face (Fraunces) and a subtle film-grain overlay. Mobile-first,
dark, and tuned for long practice sessions.

## Develop

```bash
npm install
npm run dev      # http://localhost:5180
npm run build    # type-check + production build to dist/
npm run preview  # preview the production build
```

## Stack

- Vite + React 18 + TypeScript (strict)
- Web Audio API — no audio libraries or samples; every tone is synthesized
- No runtime dependencies beyond React

## Project layout

```
src/
  audio/         # framework-free audio engine
    engine.ts    # shared AudioContext, master bus, synthetic reverb
    notes.ts     # equal-temperament note/frequency math
    drone.ts     # layered tuning-drone voice
    metronome.ts # lookahead scheduler
    pitchPipe.ts # one-shot / sustained reference tones
    tuner.ts     # mic capture + autocorrelation pitch detection
  components/    # one React component (+ CSS) per tool
  App.tsx        # shell: tab navigation + concert-pitch setting
```

## Ideas for later

Rhythm/subdivision presets and setlists, a reference-tone recorder, transposing
instrument support (B♭/E♭/F), interval & chord trainer, tuner history/needle
smoothing options, and offline PWA caching via a service worker.
