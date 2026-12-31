CATALOG UPDATE — Rat Race, Thunderball P3 and shared DAC ROM groups
Shared main DAC ROMs are grouped by exact checksum; the slash-separated game names are all represented by the same DAC firmware, not necessarily identical speech ROMs or main-CPU game usage. Jungle Lord and Time Fantasy have 32 identical command captures; alternate capture provenance is retained in catalog.json. Flash (ROM 1) and the missing ROM 2 group are not included yet.
{'sounds': 747, 'playableSounds': 715, 'commands': 1500, 'playableCommands': 1257, 'firmwareCaptures': 1227, 'directCaptures': 256, 'uniqueFiles': 1373, 'cappedCaptures': 253, 'gameCount': 34, 'gwaveRecords': 207, 'mergedGwaveRecords': 143, 'nativeTimingComparisons': 0, 'gameGroupCount': 28}

WILLIAMS SOUND ROM LIBRARY — RELATED GWAVE8 PRESETS (catalog v5)
The 200 GWAVE8 presets are ordered into 106 exact period-table groups. 36 groups have multiple presets; 70 presets have individual period tables. Shared groups appear first. Inside a group, presets are sorted by the normalized parameter byte tuple, waveform bytes, then canonical preset ID. This groups related frequency progressions, not identical audible sounds. In the default related order, the named hex fields and waveform are amber if they differ from the preceding visible preset in the same group. Click the period group ID to show all related presets; switch Sound order to Original preset ID to restore the previous GWAVE8 ordering.
All previous preset IDs, aliases, data, game commands, WAV files and evidence are unchanged. sounds.csv follows the group ordering; period-groups.csv summarizes each group.

--- Previous v4 notes ---
WILLIAMS SOUND ROM LIBRARY — FULL GWAVE8 CONSOLIDATION (catalog v4)
Open index.html after extracting the entire ZIP. Each Sound data Play button uses a canonical isolated preview for GWAVE8; the game-command buttons play the unchanged original ROM command captures.

GWAVE CONSOLIDATION
- 110 existing GWAVE8 + 170 native GWAVE7 records -> 200 unique GWAVE8 records (80 duplicate records eliminated).
- The identity is exact normalized parameter bytes (GECHO, GCCNT, GECDEC, PRDECA, GDFINC, GDCNT, initial FOFSET), waveform bytes, and period bytes. Data with different wave or period bytes is never merged. Seven-byte source vectors receive initial FOFSET=$00; existing eight-byte FOFSET remains unchanged.
- All 200 use the actual supplied Varkon GWAVE8 routine for the master preview. 110 previous master WAVs preserved; 90 new unique sets rendered using temporary slot substitution and the representative original source clock (894886 or 1000000 Hz). 87 returned finitely and 3 reached the 10-second cap.
- Earlier native timing comparisons and newly discovered native routine differences remain in metadata: nativeVariants, sources, per-game command tags, gwave-aliases.csv and routine-comparison.html. All original command WAVs retained byte-identically, including stateful/native amplitude differences. To reduce archive size, standalone native comparison WAVs are omitted from this revision (their metadata retained; previous archive edition contains them).
- The canonical preview is not a promise that native routines/clock/state sound identical. Inferno dynamic $73 pre-decay/$76 period-position state, Bubbles sweep state, Sinistar half-amplitude DAC behavior, late-board clock differences, etc., remain historical metadata, not additional canonical sound records.
- The canonical 8-byte vector uses waveform table slot/index 0 and period offset 0 for portable display. Raw original vector/table locations are in source metadata; the displayed seven values are unpacked fields, not the native eight-byte vector.
- The main CPU may use runtime state to vary the same command, as discussed by Jess; exact game-side protocol and semantics have not yet been verified.
- Non-GWAVE data, evidence and command records unchanged. 673 data/program records, 1383 command mappings, 1170 playable commands.
- Standalone 64 kHz unsigned 8-bit mono WAVs; 10 s execution limit. CVSD speech, separate Joust 2 background sound board, analog circuit not modeled. Game-command captures are fresh-reset sound-board acceptance, not confirmed CPU gameplay use.

--- Previous catalog notes (v3 and v2 figures are historical; current GWAVE procedure and counts above supersede them) ---
WILLIAMS SOUND ROM LIBRARY — NATIVE ARCADE EXPANSION (v3)
All earlier 182 sound data records and 652 command entries preserved; original WAV bytes unchanged.
New arcade ROMs: 10 sound-board configurations; 731 command selectors, 624 produce DAC WAVs.
Native GWAVE: 217 physical vectors, 170 distinct variant+parameter/wave/period records, all rendered in isolated routines. Native VARI: 17 vectors, 16 unique records, all rendered. 62 native GWAVE records have matching earlier GWAVE8 parameter data but are deliberately not merged.
Other decoded vector records: 189; PlayBall sequence selectors: 67; trace-only groups: 129. The latter are not claimed as fully decoded or unique mathematical sound parameters.
Command WAVs are fresh reset alone, not proof of game CPU use or all stateful transitions. Old PIA $0400 DAC/$0402 command and new PIA $2002 DAC/$2000 command. E-clock 894886 Hz older arcade and 1000000 Hz newer arcade, derived from oscillator/4. Newer Port A externally driven command input. 64 kHz 8-bit unsigned mono; 10-second execution limit; static leading/trailing DAC trimmed. Some capped executions finish audible output before the cap. 
Sinistar front and rear separate mono tracks, Blaster only one image (both identical). Joust 2 only 6800 DAC sound; external 6809/YM2151 background board omitted. CVSD speech control paths marked; speech is not decoded in this revision. PlayBall program ROM set includes executable speech-chip regions. Custom Mystic Marathon patch excluded.
routine-comparison.html: routine findings and source/binary validation.
arcade-evidence.json: exact observed ROM data-address ranges read during each captured command; NOT guaranteed complete program tables or full semantics, particularly capped/stateful/compound routines. Match names are prefix/loader comparisons, not proof of identical code/semantics.
routines.csv: comparison table. source-validation.json: differences between assembled sources and provided production binaries.
All newly rendered audio uses only the supplied ROM bytes. No externally retrieved music/audio.
Spellbinder: one mono board, optional speech; no stereo or background-board requirements.

--- Previous archive notes (historical, original figures refer to v2) ---
WILLIAMS SOUND ROM AUDITION CATALOG
Open index.html in a desktop browser after extracting the entire ZIP. No internet, installation, or executable required.
Use Sound data for the unique generator records, Game commands to audition a specific ROM/command, and Legacy VARI for the archived SoundLib presets.
Each Play button uses a WAV file under wav/. Native audio seek, pause and volume controls are shared by all rows.
All files except the unchanged SoundLib reference WAV are direct conversions/captures from the user's supplied firmware or exact supplied data arrays. No external audio assets used.

GWAVE NORMALIZATION (v2)
- GWAVE8 is now the single master data family. The 94 GWAVE7 and 31 GWAVE8 records reduced to 110 unique parameter/array combinations (15 merged).
- Original seven-byte vectors have implicit FOFSET=$00; canonical parameters contain explicit initial FOFSET. Varkon's GWAVE8 native raw byte 5 is initial FOFSET; its raw bytes 6 and 7 hold pattern length and offset. The displayed parameter order expands packed nibbles and places FOFSET last.
- Original IDs and native source format are retained per game/command and source location. The alias CSV maps every original ID to its canonical record. Varkon wrappers are marked native GWAVE8 even where the old command table named the wrapper GWAVE.
- All 652 command mappings and 546 playable command mappings are preserved. Original game-command WAV bytes are unchanged.
- All 110 master GWAVE8 auditions execute the supplied Varkon GWAVE8 routine: 31 native vectors and 79 isolated normalized data previews (temporary vector/table substitution, no program-code modification). The 79 use their original source clock assumptions.
- All 79 migrated records produced the same sequence of DAC values over the shared captured interval; 55 had identical relative timing, one capped run differed only in final write count, and 23 showed timing differences. Those 23 keep their original direct native auditions as optional audio in Data details. Matched pairs were previously validated with identical relative DAC timing (one comparison capped at 10 seconds).
- Normalization is about data identity, not an assertion that every native GWAVE implementation or game-command wrapper has identical timing or state.

CAPTURE METHOD
- Fresh reset, active-low logical command presented to PIA $0402, one IRQ per command (selected alternate Varkon rows set RAM $03 to $1F; no other previous gameplay state).
- Original uploaded main ROM binaries executed by a purpose-built 6800/6802 instruction harness, or original VSNDRM1-4 source assembled in memory. Source table bytes, period tables, VARI vectors and ROM4 Walsh program bytes were checked against the earlier extraction. Source versions are not confirmed retail binary images.
- Nominal CPU E clocks: 895,000 Hz pinball, 894,886 Hz arcade (3.58 / 3.579545 MHz crystal divided by four). This is a first-pass timing assumption; not validated against a physical board.
- Output: unsigned 8-bit mono PCM at 64,000 samples/sec; integrate held DAC level over sample interval, not normalize. Trim stationary leading interval to <=5 ms preroll; trailing stationary interval to <=100 ms. Sound can be cut at 10 seconds; cap is marked and is not proof of infinite duration.
- PIA model supports ordinary digital DAC command path. No analog amplifier/filter or CVSD speech output modeled. Speech ROMs are not executed in normal mode.
- Native direct GWAVE comparisons use the supplied vector's loader and routine on a fresh reset; canonical previews use GWAVE8 as described above. Direct VARI previews use exact 9-byte data in RAM $14-$1C of the supplied Jungle Lord/Time Fantasy VARI engine. JL2-only GWAVE data is a compatibility audition using the supplied ROM1 GWAVE engine, not executed JL2 firmware.
- Arcade organ tune mode: $1B then tune selection $01 or $02; these are actual mode-setting sequences, not a one-byte tune command.
- Waveform/table records linked to complete command captures may include wrapper initialization and additional sound components. Blank mapping is unknown or absent, not proof of no gameplay use.
- Warlok $19-$1F produced DAC audio on an alternate tone path, despite previously being classified unassigned. Varkon $0B and its alternate invocation encountered $00 at $FB5C; not published as a completed render.
- All published WAV headers, sample counts and nonconstant data verified; exact duplicate WAV byte strings share a single file. Hardware-level fidelity and every command's audible correctness remain to be checked.

Files: index.html (standalone offline browser interface), sounds.csv (data records), commands.csv (mapping and WAV path), catalog.json (machine-readable manifest), gwave-aliases.csv (original-to-canonical GWAVE data IDs), wav/ (audio).

Shared ROM groups: CRC32 55A10D13; 67EA12E7. Star Light image verified against the supplied Jungle Lord and Time Fantasy main ROMs. Firepower, Alien Poker, Firepower II and Algar are metadata-verified aliases, not separately captured here.
15 Rat Race / Mystic Marathon matching completed WAVs and one Thunderball selector pair consolidated on completed waveform, cycles and write counts. Original native source data preserved in exactCaptureAliases.
