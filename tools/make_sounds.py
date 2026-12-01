#!/usr/bin/env python3
"""Makes Ear Trainer's sounds: raw PCM, mono, 16-bit little-endian, 44100 Hz (the BUSY Bar's .snd).

python3 tools/make_sounds.py src/sounds

- n<midi>.snd: one note, C3 (48) to E5 (76), for intervals played one note after the other.
- h<root>_<semitones>.snd: two notes together, roots C3 D3 F3 G3, 1 to 12 semitones.
- c<root>_<chord>.snd: a chord in root position on the same roots.
- ok.snd: a short chime for a right answer.
Equal temperament, A4 = 440 Hz. A soft piano-like tone: a few harmonics, each fading faster than the last.
"""
import os
import sys

import numpy as np

SR = 44100
ROOTS = [48, 50, 53, 55]
CHORDS = {"maj": [0, 4, 7], "min": [0, 3, 7], "dim": [0, 3, 6], "aug": [0, 4, 8], "dom7": [0, 4, 7, 10], "maj7": [0, 4, 7, 11], "min7": [0, 3, 7, 10]}


def hz(midi: int) -> float:
    return 440.0 * 2 ** ((midi - 69) / 12)


def tone(f: float, dur: float) -> np.ndarray:
    t = np.arange(int(SR * dur)) / SR
    sig = np.zeros_like(t)
    for k, a in enumerate([1.0, 0.55, 0.32, 0.18, 0.10, 0.06], start=1):
        fk = f * k * (1 + 0.0004 * k * k)  # a slightly stretched string, like a piano's
        if fk > 12000:
            break
        sig += a * np.sin(2 * np.pi * fk * t) * np.exp(-t * (1.4 + 0.8 * k))
    attack = np.minimum(1, t / 0.006)
    release = np.minimum(1, (dur - t) / 0.06)
    return sig * attack * release


def save(path: str, sig: np.ndarray, peak: float = 0.7) -> None:
    sig = sig / np.max(np.abs(sig)) * peak
    (np.clip(sig, -1, 1) * 32767).astype("<i2").tofile(path)


def main(out: str) -> None:
    os.makedirs(out, exist_ok=True)
    for midi in range(48, 77):
        save(f"{out}/n{midi}.snd", tone(hz(midi), 1.1))
    for root in ROOTS:
        for st in range(1, 13):
            save(f"{out}/h{root}_{st}.snd", tone(hz(root), 1.5) + tone(hz(root + st), 1.5))
        for name, notes in CHORDS.items():
            save(f"{out}/c{root}_{name}.snd", sum(tone(hz(root + n), 1.7) for n in notes), 0.75)
    # a right answer: two quick high notes, soft
    a, b = tone(hz(84), 0.12), tone(hz(91), 0.3)
    save(f"{out}/ok.snd", np.concatenate([a, b]), 0.45)


if __name__ == "__main__":
    main(sys.argv[1])
