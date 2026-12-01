# Ear Trainer

**A few minutes of ear training a day, at your desk. Your BUSY Bar plays an interval or a chord; you name it with the wheel. It starts easy, opens the next one when you're ready, and brings back the ones you miss.**

<p align="center">
  <img src="screenshots/front-question@8x.png" alt="Front: a blue note, P5 (the answer under the wheel), 14/20" width="576"><br>
  <img src="screenshots/back-question@8x.png" alt="Back: Intervals rising, a grid M3 P5 P8 with P5 framed, Perfect 5th, START: again OK: answer" width="640">
</p>

Category: Music · Five languages · 106 sounds · No account, no internet needed

## At a glance

- 🎵 **Intervals and chords**: the twelve intervals from the minor second to the octave (rising, falling or both notes together), and seven chords: major, minor, diminished, augmented, dominant 7th, major 7th, minor 7th.
- 🪜 **Starts easy, opens the next one when you're ready**: octave, fifth and major third first (major and minor for chords). The next one opens when 17 of your last 20 answers were right.
- 🔁 **The ones you miss come back more often**, and after a mistake the wheel plays the right answer and yours in turn, so you hear the difference.
- 🎯 **A goal a day** (10, 20, 30 or 50 questions) and the days in a row you reached it; a score per interval on the back. Your right answers in a row are counted from 3, and past the goal you can keep going (it shows 20/20 +4).
- 🎹 **A soft piano-like sound**, in tune to 2 cents, drawn from C3 to E5.
- 🌍 **Five languages** (English, French, Spanish, German, Italian), with the full names: *Quinte juste*, *Große Terz*, *Séptima menor*...

## Why it works on a BUSY Bar

Ear training works best a little every day, and that is exactly what an app you have to remember to open does badly. The BUSY Bar is already on the desk: two minutes between two tasks, the wheel to answer, and the bar keeps your progress.

## The screens

| Screen | Front | Back |
| --- | --- | --- |
| **The menu.** The mode, the level, today's count; on the back a column per interval with its score. | ![Front: Intervals, Level 3, 14/20](screenshots/front-menu@8x.png) | ![Back: Intervals, Level 3/12, a score column per interval, Today 14/20](screenshots/back-menu@8x.png) |
| **A question.** The wheel moves over the answers; START plays it again, OK answers. | ![Front: P5, 14/20](screenshots/front-question@8x.png) | ![Back: the grid of answers, Perfect 5th](screenshots/back-question@8x.png) |
| **Right.** A short chime, then the next question by itself. | ![Front: Yes!](screenshots/front-right@8x.png) | ![Back: Yes! Perfect 5th](screenshots/back-right@8x.png) |
| **Wrong.** The right answer plays; the wheel plays yours and the right one in turn. | ![Front: It was P8](screenshots/front-wrong@8x.png) | ![Back: It was Octave, Your answer Perfect 5th](screenshots/back-wrong@8x.png) |
| **Chords.** Major and minor first, then diminished, augmented and the 7th chords. | ![Front: Chords, Level 2](screenshots/front-chords@8x.png) | ![Back: Chords, Level 2/7, a score column per chord](screenshots/back-chords@8x.png) |
| **A chord missed.** | ![Front: It was Maj](screenshots/front-chord-wrong@8x.png) | ![Back: It was Major, Your answer Minor](screenshots/back-chord-wrong@8x.png) |

## How to use it

1. Turn the wheel to choose **Intervals** or **Chords**, then press **START**.
2. Listen. Turn the wheel to the answer (the front shows it big, the back its full name) and press **OK**.
3. Right: a chime and the next question. Wrong: listen to the right answer, turn the wheel to hear yours, then **OK** for the next one.

## Controls

- **START**: in the menu, begin; during a question, play it again.
- **Wheel**: in the menu, the mode; during a question, the answer; after a mistake, compare the two sounds.
- **OK**: answer; after an answer, the next question now.
- **BACK**: back to the menu; in the menu, quit.

## Settings

| Setting | |
| --- | --- |
| Language | English, French, Spanish, German, Italian. |
| How intervals are played | Mixed (default), rising, falling, or both notes together. |
| Questions a day | 10, 20 (default), 30 or 50. |
| Open everything now | For musicians: every interval and chord from the start. |

## The sounds

106 sounds made for the app (`tools/make_sounds.py`): each note from C3 to E5, the intervals played together and the chords on four roots (C3, D3, F3, G3), and the chime. A tone with a few harmonics, each fading faster than the last, like a soft piano. Equal temperament, A4 = 440 Hz. The BUSY Bar plays one sound at a time, so notes played one after the other are separate files and notes played together are mixed in advance.

## Privacy

Nothing leaves the bar: no internet, no account. Your levels, the last answers per interval, today's count and your days in a row are kept on the bar.

## Build

Made with the BUSY Bar Emulator and its official TypeScript template. Source in [`src/`](src): the app in `main.ts`, the texts and names in `texts.ts`, the pixel font for the names with accents in `pixfont.ts`, the sounds in `src/sounds/` (made by [`tools/make_sounds.py`](tools/make_sounds.py)); settings in [`src/appmeta/settings.json`](src/appmeta/settings.json).
