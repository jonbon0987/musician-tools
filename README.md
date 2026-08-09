# Rehearsal — Musician's Practice Kit

A practice companion for musicians — from solo performers to choir and band
directors. Built as a fast, installable web app (PWA) with the Web Audio API.

## Tools

- **Tuning Drone** — a warm, sustained reference pitch to tune, sing, and center
  intonation against. Choose any note/octave, pick a timbre (Pure / Reed /
  String / Organ), and adjust warmth, **body** (a sub-octave + wider unison for
  a beefier, weightier tone), and volume. By default it sounds a symmetric
  **root + fifth pillar** across two octaves — lower octave, lower fifth, root,
  upper fifth, upper octave (e.g. A2–E3–A3–E4–A4) — a third-free, tanpura-style
  anchor the whole ensemble can tune into. Each layer is an independent toggle.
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
npm test         # run the musical-correctness test suite (Vitest)
```

## Tests — musical correctness

`npm test` runs ~90 tests that verify the things that make the app *musically*
right, using a mock Web Audio layer (`src/test/mockAudio.ts`) so the real audio
classes run headless and every oscillator frequency / schedule time can be
inspected:

- **Note math** — equal temperament, the A4 concert-pitch anchor, octave
  doubling, the tempered fifth, standard reference frequencies (C4 ≈ 261.63,
  A4 = 440, …), and the tuner's cents calculation.
- **Drone** — every oscillator lands on the correct frequency; root / ±octave /
  perfect-fifth ratios are exact; each sub sits an octave below its layer;
  unison voices detune symmetrically; tuning follows concert pitch; live
  retune / layer add-remove / timbre rebuild; and a regression test for the
  fade-in-vs-volume gain-staging bug.
- **Pitch pipe** — plays the exact target frequency (and octave shimmer);
  sustains until released; auto-releases after a finite duration.
- **Metronome** — beats spaced exactly 60 / BPM apart; subdivisions divide
  evenly; accents map to the right clicks (strong / normal / silent); the beat
  unit is notation only (BPM is the pulse); plus **tap-tempo** estimation,
  accent-pattern editing, and preset consistency.
- **Tuner** — `detectPitch` recovers pitches from E2 to E6 within a few cents,
  never drops or adds an octave, reports nothing for silence, and stays within
  its 40–2000 Hz range; sharp/flat tones read correctly end-to-end.
- **Concert-pitch propagation** — the drone, pitch pipe, and tuner all shift
  together when A4 changes, and a drone tone read back by the tuner is in tune
  at any reference (415–446 Hz).
- **Engine & concurrency** — one shared AudioContext, resume, the tuner's
  master-mute path, and the activity context that lets tools run simultaneously
  (register / replace / clear / stop-all).
- **Component wiring** — the metronome UI applies presets, cycles beat accents,
  and steps the beat count.

The one thing tests *can't* cover is the literal sound leaving a speaker — that
still needs your ears — but everything that determines pitch and timing is
locked down here.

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
