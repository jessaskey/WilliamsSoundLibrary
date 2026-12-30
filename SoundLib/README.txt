SOUNDLIB v0.2 — MULTI-ALGORITHM 6802 SOUND EDITOR
================================================

INSTALL / GITHUB PAGES
Extract this update at the root of the existing WilliamsSoundLibrary Git
repository (not inside docs/). It updates two paths:
  SoundLib/           Web editor, engines, presets and tests
  docs/index.html     Catalog with Edit and Open links for the new routines

Keep all existing docs/wav/, docs/catalog.json, CSVs, root index.html and
other files. No regenerated WAV files are included or required. GitHub Pages
must publish the main branch from /(root). Commit the updated files. The app:
  https://jessaskey.github.io/WilliamsSoundLibrary/SoundLib/
Specific preset:
  https://jessaskey.github.io/WilliamsSoundLibrary/SoundLib/?preset=vari%3A00
The catalog:
  https://jessaskey.github.io/WilliamsSoundLibrary/docs/
Home and favicon paths assume the two sibling folders are named exactly
SoundLib/ and docs/ (case-sensitive on GitHub Pages).

No build, npm, external network or server-side dependency. The editor can
open locally via file:// for buffered rendering. Live Web Audio needs HTTPS or
a local HTTP server. From the repository root run python -m http.server 8000
and navigate to http://localhost:8000/SoundLib/. Audio starts on user click.

WHAT'S NEW
- Type filter and 660 native/canonical presets: 474 editable, 186 audition-only.
- Side-by-side down/up arrows on each parameter. Focus an input for mouse
  wheel or keyboard Up/Down. Ordinary byte wraps $00 <-> $FF; packed GWAVE8
  nibble wraps $00 <-> $0F. HEX displays raw bits; DEC displays signed
  deltas as -128..127 and unsigned 8-bit values as 0..255. A signed field
  increments 127 -> -128 and decrements 0 -> -1 ($FF). Known native pointer
  or end-marker bytes are locked and are not stepped.
- GWAVE8 is the same cycle-accounted semantic translation as v0.1.
- The other routines run in the JavaScript 6800/6802 CPU interpreter, with
  exact native clock, PIA address, program entry / command wrapper, and
  user-supplied original data. Rendering integrates held DAC values using
  integer rational clock ticks. Native variants remain distinct.
- Render & play makes a WAV capped at 10, 30, 60 or 120 sec; Play live
  runs without that duration limit until the routine finishes or Stop.
  Both modes use the same synthesis engine. Parameter edits apply when the
  sound is restarted, not midway through an existing running instance.
- New preset copies the selected native vector (or a default original
  GWAVE8). Save custom stores a browser-local user preset; JSON export/import
  keeps the native template ID, original length and edited bytes. v0.1
  GWAVE8 JSON and browser-local presets remain compatible.
- Native assembly export emits original data table bytes (FCB); it is not
  standalone firmware. Preserve caller assumptions and relocate original
  pointers when integrating with another ROM. Unknown controls are labeled
  as raw bytes or state; no guessed semantic names are used.
- Reference playback loads ../docs/wav/... so the original sample can be
  compared to the current synthesis. The catalog Edit link opens the
  selected data preset in a new tab; Open means native audition only.

VERIFIED COVERAGE
200 GWAVE8 canonical presets.
274 additional editable presets: VARI (original, legacy, Bubbles, Blaster),
PLAY, SING, JKNOIS, NOISLG, Filtered noise / FNOISE (decoded vectors), KNOCK,
WISLD, ORGAN (decoded tunes), RADIO waveform, WHIST waveform, Inferno
modulation and 8-byte program vectors, Inferno decay, PlayBall RAM oscillator
and DAC stream vectors. Original command calling context is used where no
isolated capture is available.
186 additional native command/program auditions: trace-only or undecoded
programs such as WALSH, HYPER, CANNON, fixed routines, other native noise,
oscillator, and sequence programs. The E-clock and playback can be tested,
but there is no fictitious parameter editor for an undecoded trace.
13 catalog records not offered: no confirmed DAC capture or CVSD speech
(includes one mixed speech/DAC preview). No separate background sound board,
stereo simulation, analog output filtering, or CVSD decoder.

INFERNO DECAY
The five-byte loader at $EB78 copies two pointer words into $6B..$6E.
The fifth byte is loaded into A, then overwritten by the first LDAA in
$E880. It is not a useful independent decay adjustment. $E880 instead reads
the first two bytes from the first pointer and the initial 13 bytes from
the second. The editor exposes these two referenced blocks, including delay,
count, amplitude, mode/control and state bytes. It retains the original
descriptor and emits the two separately addressed tables for assembly.
Additional chained blocks are not edited by this release. Exact meanings
of some control/state bytes remain under investigation.

NATIVE CODE / DISTRIBUTION
native-code.js contains address-preserved sound firmware and data windows
derived exclusively from the user-supplied original ROM images and assembled
user-supplied sources, not an external ROM collection. PlayBall uses selected
pages from its multi-purpose sound ROMs as some nominal speech chips contain
program code. CVSD decoding is not implemented. Before posting this file
publicly, review whether you have permission to distribute the firmware/data
it contains. The editor, CPU interpreter and UI are separate source files.
The app does not fetch any ROM files or audio from external providers.

VALIDATION
node SoundLib/test.cjs
node SoundLib/test.cjs --edits   (also checks all 274 editable native vectors)
All 660 generated reference WAVs, including RIFF headers and sample bytes,
match the master catalog's SHA-256 exactly at 64 kHz and the native reference
clock. 524 finite, 136 capped references. Additional streaming tests compare
128-sample blocks with their untrimmed offline capture. Every editable native
vector has at least one tested edit that changes output. Native programs may
produce unexpected, silent, looping or invalid combinations with some edits;
a renderer error is displayed rather than fabricating audio. An actual browser
device/audio session has not been tested in this build.

FILES
index.html / style.css / app.js — web editor, typed fields, wrapping steppers
gwave8.js — semantic GWAVE8 generator
cpu6800.js — original cycle-counted interpreter, PIA, DAC, audio integration
native-code.js — original program/address windows (see distribution note)
native-presets.js — native data / invocation and reference metadata
presets.js — 200 GWAVE8 records and legacy aliases
engine.js — unified validation, streaming, buffered render, FCB export
audio-worklet.js — realtime playback (same engines)
test.cjs — optional standalone Node regression test
favicon.ico — existing Williams-style icon provided in the project
