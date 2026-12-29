SOUNDLIB v0.1 — GWAVE8 BROWSER EDITOR
==================================

INSTALL / GITHUB PAGES
Extract the soundlib folder from SoundLib.zip into the existing repository's
docs/ folder, alongside index.html, catalog.json, and wav/. The result is:
  docs/index.html                existing listening catalog (unchanged)
  docs/wav/                      existing native command and preset WAVs
  docs/soundlib/index.html       new editor
  docs/soundlib/gwave8.js        reusable synthesis and WAV/FCB export engine
  docs/soundlib/app.js           browser user interface
  docs/soundlib/audio-worklet.js streaming audio processor
  docs/soundlib/presets.js       compact GWAVE8 preset data + reference hashes
  docs/soundlib/style.css
  docs/soundlib/favicon.ico
Commit the folder and let GitHub Pages deploy. Open:
  https://jessaskey.github.io/WilliamsSoundLibrary/soundlib/

No build system, packages, compilation, server-side code or external network
dependency. Opening index.html locally supports buffered Render & Play,
editing and exports. Live AudioWorklet playback requires the HTTPS Pages site
(or a local HTTP server, e.g. python -m http.server 8000 in docs/ followed by
http://localhost:8000/soundlib/). Browser autoplay policies require a click.

OPTIONAL EXISTING CATALOG INTEGRATION
Add a normal link anywhere in the existing docs/index.html or README:
  <a href="soundlib/">Open SoundLib sound editor</a>
For a particular canonical preset:
  <a href="soundlib/?preset=gwave8%3A44">Edit GWAVE8:44 in SoundLib</a>
The editor accepts original alias IDs as well. When adding per-row links in
the catalog's JavaScript soundRow(r,game,...), use encodeURIComponent(r.id)
and only show the link if r.family === 'GWAVE8'. The main catalog is not
overwritten by this ZIP, so existing favicon/custom repository edits stay intact.

USING THE EDITOR
- Browse/search 200 historical GWAVE8 presets by ID, name, game or period group.
- Modify the seven logical fields, in hexadecimal or decimal. GDFINC decimal
  display is signed, while its stored value is still an unsigned byte.
- Draw the waveform and period-table values with the mouse or touch. For
  arbitrary length and precise entry, edit the hex arrays directly. Quick
  shape buttons produce new simple wave/period arrays.
- GECHO, GCCNT, GECDEC are 4-bit fields (0–15). PRDECA, GDFINC, GDCNT,
  FOFSET are full 8-bit fields. GECHO/GCCNT zero wrap to 256. GDCNT zero wraps
  if increment nonzero. Zero period is a delay-loop count of 256. Waveforms
  must be 1–80 bytes (conservative original RAM/stack allowance), period
  tables 1–255 bytes.
- Render & Play: generate an unsigned 8-bit mono PCM buffer using the
  selected clock/rate/limit. Rendered waveform/statistics are shown. The
  browser converts to floating-point for audio playback.
- Play live: cycle-accounted generator runs continuously from a fresh preset
  snapshot inside an AudioWorklet, at the actual AudioContext sample rate.
  It returns on routine completion, or Stop interrupts playback. There is no
  arbitrary 10-second live limit. Editing while playing changes the editor,
  not the running generator snapshot; press Play to retrigger. Live state/
  dynamic game-command modulation can be added in a later release.
- Download WAV: same PCM generator, with RIFF/WAVE header and unsigned
  8-bit mono. Adjustable render limit up to 120 seconds. The renderer trims
  stationary leading/trailing output exactly as the existing catalog does.
- Play catalog reference: reads ../wav/ relative to the editor, with no
  duplicate audio library. This is the original unedited canonical preview.
- Save custom stores the current preset in this browser's localStorage;
  Export JSON makes a portable copy, Import JSON loads it. No cloud backend.
- Copy FCB / Download ASM exports a standalone slot-zero example: native
  packed 8-byte vector, length-prefixed waveform table, period bytes. When
  incorporating into a sound ROM, supply the correct waveform index and
  period-table offset for your table layout.
- New preset uses simple newly authored parameter values as a starting point.

ACCURACY / TESTS
The engine is a semantic JavaScript translation of the original supplied
Varkon GWAVE8 routine including cycle accounting, delay-loop wrap, native
waveform pre-decay/echo decay, period filtering and 8-bit overflow behavior.
It does not run the full CPU, need a ROM file or use generic audio oscillators.
Reference captured loader state is fresh reset / direct GWAVE8 entry; native
command dispatch, Bubbles, Sinistar, Inferno runtime mutations and analog
output filter are not part of this canonical engine.

We ran:
  node test.cjs
200/200 historical 64 kHz reference WAVs matched their existing SHA-256 hashes
byte-for-byte (181 finite returns, 19 capped captures; native reference clocks
retained). Six separate 128-sample streaming-vs-buffer tests matched exactly.
The portable engine is in gwave8.js and can be used without the HTML UI.

The 200 presets are derived exclusively from the supplied existing catalog.
Source ROMs and full audio recordings are not bundled in this editor ZIP.
Historical audio/data remain distinct from the new SoundLib program.
Not affiliated with Williams; use of historical materials is subject to their
applicable rights and permissions.

NEXT
VARI and other generators, optional runtime modulation, CVSD speech, and
physical hardware validation. No stereo/multi-board mixing is needed for the
intended one-board Spellbinder design.
