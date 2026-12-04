# ViviKeys

Every melody. Every note. Every key.

Standalone piano transcription and practice studio, with responsive Midnight Liquid Glass UI, React, Canvas piano roll, editable notes, MusicXML grand staff, MIDI export, playback speed and A/B looping, local IndexedDB library and installable PWA.

## Run

Node 22: npm install; npm run dev. Production: npm test; npm run build; npm run preview. Browser checks: npx playwright install chromium; npm run test:e2e. GitHub Actions runs production checks on main. Vercel: Vite preset, npm run build, dist output. No deployment included.

## Analysis

JOE-Music MIR modules are vendored unchanged from revision 6560dbe217d21643d5abe14e989a13d10cc7efec. Basic Pitch performs polyphonic transcription locally. Notes are approximate, hand assignment is based on register, mixed recordings can include other instruments, sheet rhythm is quantized at estimated fixed tempo. No fabricated chord fallback. Original audio or simple synthesized notes; hand practice uses synthesized notes rather than isolated stems.

## Audio sources

YouTube via existing extractor, public Suno MP3 when accessible, direct HTTPS audio with CORS and local audio uploads. QQ Music share text, short links and canonical song pages use the dedicated same-origin /api/qq-music endpoint. It resolves a song ID and requests only audio QQ offers to an anonymous guest; unavailable, account-only or region-restricted tracks return an explanation. Other provider pages require VITE_MEDIA_RESOLVER_API (authorized service accepting POST JSON {url}, returning audio). No universal extraction or access-control bypass. Maximum 100 MB, 10 minutes. Provider availability depends on upstream. No secrets in client env.

## Offline

Saved audio and analysis remain in IndexedDB on the device, subject to storage limits. Production service worker caches app assets and local model. Browser install availability varies. No cloud sync. 

## Production acceptance

Unit checks cover MIDI pitch/range, note normalization, sustain, MusicXML and MIDI structure. Playwright checks mobile layout, settings, service worker, actual generated WAV transcription and persistent song library. Live provider access, real piano repertoire accuracy, iOS installation, long-track performance and score engraving need manual testing before declaring production ready.

## UI components

ViviKeys uses reusable typed TSX primitives based on Radix UI (the same accessible foundation as shadcn/ui), adapted from JOE-Music's select pattern. Shared buttons, inputs, selects, export menu, slider, switch, progress and dialogs use Midnight Liquid Glass tokens, keyboard focus, reduced-motion support and mobile sheet layouts. Existing application logic remains JSX and the vendored MIR engine remains TypeScript. npm run typecheck checks the new reusable component layer.

Mobile dialogs use a same-URL history entry so browser/device Back dismisses the active sheet without leaving the current view. Drag the handle or title down to dismiss; small gestures snap back, and content remains independently scrollable. The desktop dialog keeps normal keyboard and mouse interactions.

## Score view

Compact desktop workspace and independent scrolling notation viewport, adjustable score zoom, playback cursor mapped to the latest score timestamp not later than the audio playhead, automatic follow while playing and manual browsing while paused. Score notation uses estimated key spelling and dotted durations where possible; original detected timestamps remain unchanged. The pitch benchmark uses known synthesized tones and is not a real-world accuracy guarantee.

## Jianpu (简谱)

The Jianpu tab converts the existing MIDI note events into movable-Do numbered notation, with the relative major used for minor keys (6 is the minor tonic), register dots, accidentals, rests, duration marks, tied continuations and aligned two-hand measures. Optional exact pitch labels, hand filtering, zoom, tap-to-seek, playback highlighting, paused browsing and printing are included. Rhythm is a fixed-tempo sixteenth-note approximation. No lyrics are inferred. The original audio analysis and saved song data are reused.

## Score to piano and local persistence

Import score from the Studio or Library. Uncompressed score-partwise MusicXML and explicitly typed Jianpu run locally. PNG/JPEG/WebP sheet photos use a user-supplied Gemini API key for a single request; the image is sent to Google, the key is never saved, and recognition requires manual review. Set optional VITE_SCORE_VISION_MODEL to a supported vision model. No bundled or server API key. Image recognition accuracy has not been validated on real scores. The renderer produces a local piano-like synthesized WAV, not a recorded grand piano. Score imports retain their source file and editable notes in IndexedDB, and edits regenerate audio. Audio uploads are deduplicated by SHA-256 after successful analysis. localStorage stores only last song ID, playback position and view; audio blobs and decoded note events remain in IndexedDB to avoid small localStorage quota. Browser storage may be cleared or evicted. MusicXML uses initial tempo, printed order once, no grace notes or transposing instruments.

QQ Music import needs no credentials for guest-playable tracks. The server restricts requests and redirects to QQ domains, does not cache or log signed playback URLs, and streams the provider's returned audio. Shorter audio is labeled partial when duration metadata is available. The endpoint uses QQ web playback interfaces (not a guaranteed public developer API); upstream changes can break it. Only import recordings you are authorized to analyze. Local Vite dev and preview expose the same endpoint.

## Original / decoded piano comparison

The transport offers a direct Original / Piano switch in every studio view, using the original media element as the single timeline. Piano mode mutes the recording and plays the exact current edited note events through a local additive piano-like instrument, with harmonic decay and release. A lookahead Web Audio scheduler supports overlapping notes, note sustains, seeks, playback-rate changes (pitch preserved), pause and loop boundaries. Hand practice filters the synthesized notes, not the original recording. Switching does not regenerate the analysis or restart playback. No extra downloads or paid API. Best used with the app in the foreground; mobile background timer throttling may affect synthesized playback. This sound is not a sampled grand piano or stem separation.

Analysis v2 offers Balanced, Clean and Detailed thresholds. These change the precision/recall tradeoff, not instrument identity. Re-analyze saved audio from More playback options to keep the original saved notes and create a new result without downloading. Piano playback uses a worker-generated exact-duration WAV with harmonic attack/decay and one native media clock for playback, seek and falling keys. The keyboard range stays fixed across a song. Mobile score hides the redundant top header, compact player keeps seek, play, skip, speed and source toggle visible, and advanced controls live in More. Fullscreen includes the practice workspace and transport, with a CSS fallback. Full-mix detection still cannot identify piano stems specifically.

Mobile practice layout: import controls collapse after opening a recording, the source switch remains full-width in portrait, and the roll canvas fits the available space without player overlap. Three-octave zoom supports explicit octave navigation and indicates notes outside its viewport; 88-key and full-song focus views remain available. Fullscreen follows viewport rotation and includes an optional landscape lock on supporting browsers; manual rotation with auto-rotate enabled is the fallback. PWA manifest allows any orientation.

Portrait Auto range selects a fixed, activity-centered three- or four-octave register, with manual octave arrows and offscreen note indicators; explicit 88-key and full-song focus views remain available. Fullscreen is shared across piano roll, sheet music, Jianpu and note editor, with the same transport and landscape option. Shared selects use non-modal Radix radio menus so re-tapping the trigger, choosing the current value, tapping outside or Escape dismisses the menu.

## Acoustic grand piano and mobile navigation

Piano mode and score-to-audio rendering use actual Salamander Grand Piano V3 recordings (Yamaha C5, Alexander Holm, CC BY 3.0), using three recorded dynamics from the MP3 distribution by darosh. Samples are copied into the production build at install/build time, requested on demand and cached locally by the PWA. Native stereo WAV rendering uses pitch interpolation, recorded decay, a controlled damper release and the recorded stereo acoustic space (no added echo). There is no silent oscillator fallback. Initial acoustic rendering needs sample downloads; saved recordings are not automatically re-rendered until Piano mode is selected. See /piano-credits.txt. Mobile header collapses on downward scrolling/swiping and returns on upward scrolling; all views retain fullscreen. Main transport contains whole-song repeat only, with section repeat and exports in More.

### Natural acoustic playback refinement

Grand piano renderer v2 removes the synthetic six-tap stereo reflections; the original recorded ambience is retained. Overlapping same-pitch onsets within 40 ms are combined for playback only. Distinct repeated notes and chords are preserved. A new strike damps the previous same-key voice with a short fade, so release tails do not stack. Piano Roll uses the same cleaned playback events in Piano mode, while stored transcriptions and exports remain unmodified. Reload and select Piano again to render with the updated engine. Previously generated score audio in the Original slot stays unchanged until regenerated or switched to Piano mode.

### Shared performance and hand practice

Natural articulation joins likely same-key transcription fragments with onsets at most 100 ms apart and a gap at most 12 ms (or overlap). Exact retains distinct rapid attacks, and score imports always use exact articulation. Neither changes the saved editable notes. The canonical performance notes drive the falling roll, notation, MIDI and MusicXML export and acoustic rendering; hand filters are applied after consolidation. The sampled piano trims short leading sample silence, retains original stereo ambience and uses one media clock. Hand switching pauses while the new file is prepared, then commits the source, hand, speed and seek position together. Original mode resets to both hands.

### Analysis v3 / acoustic renderer v4

Balanced and Clean use explicit Basic Pitch onsets rather than inferred attacks; Clean also disables residual-energy note recovery. Detailed retains both. Frame-level same-pitch fragments are consolidated only when contiguous and lacking an independent onset; confirmed rapid strikes are preserved. The detection-detail selector immediately analyzes the current saved audio with the chosen profile, opens a separate saved result, retains the playhead and prepares new piano audio if Piano mode was active. Playback pauses during analysis. Existing recordings can be upgraded with Re-analyze saved audio. Each sampled voice has independent natural decay, longer gradual damper release, and a smooth attenuation of residual same-pitch energy during a re-strike. No delayed copies or artificial echo. The MIDI note duration is still the key-hold duration, not the length of the acoustic release tail.

### Analysis v4: source-audio attack verification

Balanced and Clean run a cancellable worker over the original decoded mono PCM after Basic Pitch. Narrowband pitch energy before and after each candidate onset checks whether a sustained pitch actually receives a new attack. Unsupported contiguous re-strikes are consolidated; weak ambiguous upper harmonic candidates are rejected only when a plausible concurrent lower note exists. Detailed preserves model output. All note timing remains unquantized, and no pitch is blacklisted. Per-song diagnostics report merged continuations, rejected candidates and supported attacks. This is not a piano-only source separation model and requires the original audio for re-analysis. Acoustic renderer v5 increases gradual independent decay and softens same-key residual attenuation; no artificial echoes or voice stealing. Existing saved songs must be re-analyzed to get v4 notes.

### Desktop keyboard shortcuts / final accuracy safeguards

Space toggles playback, Left/Right arrows seek five seconds, and seeking is clamped to the track. Works in all studio views and fullscreen. Text entry, menus, dialogs, sliders, modifiers and native button activation are not intercepted. Analysis v5 removes only candidates entirely inside effectively silent PCM intervals in Balanced/Clean; Detailed retains them. Exact duplicate same-pitch onsets are consolidated even if the model marked both as re-strikes. No new acoustic processing or pitch blacklist. Re-analyze saved audio for v5 filtering.

### Analysis v6: recover independently supported missing notes

Balanced/Clean use a secondary, more sensitive candidate extraction from the same model predictions. Candidates absent from the verified primary result are restored only if the original PCM supports a distinct, pitch-specific attack with local spectral prominence; duplicates, silent candidates and ambiguous concurrent harmonics are rejected. Clean primary thresholds are less aggressive than v5. The articulation selector has been removed; the canonical detected notes are used for playback, visualization and export with only same-key duplicate/overlap normalization. Acoustic grand piano renderer and independent release remain unchanged. Re-analyze saved recordings to upgrade the detection. User recordings are not included in the public repository or CI fixtures.

### Acoustic grand piano renderer v6

A two-stage release envelope retains the recorded acoustic string resonance after key release, with faster initial settling and a slower tail. Maximum release windows are 2.6 seconds in the bass, 2.1 in the middle, and 1.6 in the treble, limited by the available sample and shared track duration. Same-key re-strikes reduce the residual voice smoothly rather than cutting it off. No delayed copies, extra notes, or artificial echo. Detection, exports, key timing, and hand selection are unchanged. Reload and select Piano mode to rebuild the audio. Previously rendered score-import Original audio remains unchanged.

### YouTube imports and authorized audio
Video, Music, Shorts, live-recording and share URLs normalize to a single video ID. The existing configured extraction backend is used only when it returns permitted audio. If the backend reports verification, forbidden access or rate limiting, ViviKeys offers a source-linked authorized audio upload instead. An operator with a licensed audio source can configure `VITE_YOUTUBE_AUTHORIZED_AUDIO_API` at build time: POST `{url,videoId}` returns a browser-readable audio response with optional X-Video-Title / X-Video-Artist headers (CORS must allow the app). A 404 falls back to the existing extractor. This is not an iframe audio extractor or bot-verification workaround; no cookies or proxy credentials are requested. No resolver is provisioned by this change.

### Piano roll MP4 export
The film icon in the piano roll opens video export. Choose 0.25×, 0.5×, 0.75× or 1×; 720p or 1080p; 30/60 FPS; landscape or portrait; selected hand; full, fitted, or current zoom keyboard; and a time section. Decoded piano notes are rendered at scaled timestamps with unchanged pitch. Original audio is available at 1× for both hands; silent export is also available. Rendering uses a dedicated OffscreenCanvas worker and H.264/AAC MP4 via Mediabunny. It requires browser H.264 WebCodecs encoding; the AAC extension handles browsers lacking native AAC. File is assembled in memory, limited to 15 minutes, and no audio is uploaded. If encoding is unsupported, try a compatible current browser or lower resolution.
Media libraries: [Mediabunny / MPL-2.0](https://github.com/Vanilagy/mediabunny) and [AAC encoder extension and FFmpeg source/build information](https://github.com/Vanilagy/mediabunny/tree/main/packages/aac-encoder). Acoustic sample attribution remains in /piano-credits.txt.

### Deploy to Netlify
Connect this repository to Netlify, select production branch `main`, and use the root `netlify.toml` (Node 22, `npm run build`, publish `dist`). Deploy from Git, not a manual upload of the static `dist` directory. Netlify builds `netlify/functions/qq-music.mjs` and maps `/api/qq-music` to it; `/api/youtube/*` proxies to the existing shared extractor. API rules precede the SPA fallback. Vercel and local dev remain unchanged. A GET to `/api/qq-music` should return HTTP 405 with JSON, not a site 404. The Netlify function limits audio responses to 19 MiB; QQ still has to authorize a guest stream in the function's region. A GET to `/api/youtube/health` should return the extractor's JSON health status if the host is operational. 403/429/structured rate-limit 503 are not retried as cold starts. Netlify cannot fix an offline upstream extractor or YouTube access restrictions. Check the extractor hosting dashboard and its startup logs separately.

QQ Music imports now honor validated HTTPS QQ CDN roots returned in the playback response, try only returned signed streams, and distinguish authorization refusal, invalid playback response, unsupported stream and temporary CDN failure. Empty or denied playback URLs are not retried through other accounts or regions.

### Detection v10 and audio export
Balanced and Clean add a final source-audio verification pass for weak short adjacent-pitch fragments and near-contiguous same-key strikes. Strong independently supported notes and chromatic chords are preserved; Detailed remains unfiltered. Re-analyze existing audio. More → Export now offers editable MIDI, MusicXML, rendered piano MP3 (Mediabunny LAME WASM extension) and lossless WAV. Audio export respects the selected hand and uses the canonical performance events at normal tempo. MP3 is encoded in a worker; no files are uploaded. Source and license information: https://github.com/Vanilagy/mediabunny/tree/main/packages/mp3-encoder. User recordings are not committed to the repository.

### Detection v11
Balanced and Clean now inspect a pitch-tolerant multi-harmonic envelope at contiguous same-pitch boundaries. A new model onset alone is insufficient when a note continues through vibrato or changes in amplitude. Independent attacks and actual rests remain separate, and the first note's velocity and start are retained. This is a heuristic for sustained notes, not source separation. Re-analyze saved audio for the new event list. Private user media is not included in repository fixtures.

### Acoustic grand piano renderer v7
The recorded Salamander piano retains its exact strikes and stereo samples. A slower two-stage damper envelope keeps the recorded string decay audible for longer (up to 3.4/2.8/2.2 seconds in bass/middle/treble, bounded by sample and track length). A quiet stereo diffusion/feedback room model adds a dense, frequency-damped acoustic field with nominal 1.85-second decay and no discrete full-level echo or additional note events. The rendered WAV keeps the same duration and starts, so audio playback, visual learning and MP3/MP4 exports remain synchronized. No external impulse-response files are required. This approximates room and damper resonance; it does not reproduce a physically modeled grand piano's full sympathetic-string response. Reload and select Decoded piano to regenerate any previous render. Original audio remains untouched.

### Suno import
Individual Suno song and embed links are normalized. ViviKeys uses the JOE-Music/JOE-dizi approach: public MP3 when available, otherwise Suno-issued playback rights and supported media, with same-origin rights and audio endpoints on Vercel, Netlify and local Vite. The browser-first path avoids serverless audio-size limits. Encrypted media is decoded only after a successful matching provider grant; access refusals are surfaced rather than circumvented. The server fallback is bounded (Netlify 19 MiB; general audio 80 MiB). No account credentials or user tokens are requested. Private or unavailable songs require an authorized upload. The analyzer's ten-minute limit remains unchanged.

### Detection v12
A final source-audio audit after candidate recovery measures pitch concentration at multiple points in each note, uses sustained model-frame evidence, and rejects weak synchronized upper partials when the lower note explains their envelope. Balanced and Clean share the audit, while Detailed remains available for unfiltered review. This does not impose a musical key, remove every short note, limit chord size, or separate instruments. Previous saved songs must be re-analyzed. Synthetic regression tests cover quiet pitches, chromatic runs, bass, and overtone ambiguity.

### Detection v13: echo-aware note verification
Balanced and Clean compare later same-pitch candidates to recent accepted attacks. A quieter waveform copy with a matching changing attack envelope is rejected even when separated by other pitches; diffuse weak tails require weak model evidence, low relative energy and no independent attack. Strong new attacks and Detailed remain unchanged. The v12 harmonic check now requires closer simultaneous onsets and actual model confidence, avoiding removal of independently entering notes. This is conservative echo suppression, not a full dereverberation or instrument-separation model; quiet identical repeated samples and echoes can be fundamentally ambiguous.

### Reference players and unavailable YouTube backend
YouTube Music, watch, short and embed URLs normalize to the same video. A generic gateway 503 triggers a bounded health check; structured cooldowns are not retried. When retrieval fails, an on-demand visible YouTube embed and authorized upload remain available. Spotify track URLs are reference-only: the normal Spotify embed and external link are offered, not Spotify audio analysis. No iframe waveform capture, automated playback or synchronization is implemented. Independently obtained authorized audio can be attached and analyzed locally. To restore the shared backend, check its Docker host's health endpoint, runtime and logs; the frontend cannot restart an unavailable host.

### Authorized tab audio recording
The general Record button opens an explicit user-consented capture workflow on secure desktop browsers with display audio sharing. Only audio tracks are encoded by MediaRecorder; video is never stored, the microphone is never requested, and all capture tracks are released on stop/cancel/error. Review and analyze the resulting recording locally. Capture is capped at 590 seconds and 80 MiB. Actual tab audio support depends on browser/OS; upload remains available. This workflow is for audio the user is permitted to record and analyze, not for circumventing a provider's blocked audio retrieval or recording restricted streaming content. Reference embeds remain playback-only.

### GPU fallback and one-shot recording
Basic Pitch uses a shared TensorFlow.js runtime. If WebGL initialization or inference reports a shader/GPU/context error, ViviKeys discards incomplete output, disposes the failed model, switches to CPU, reloads the same model and retries once. CPU may be slower; no transcription thresholds change. The fallback stays active for the page session. The general authorized tab recorder now automatically analyzes when stopped, including when the browser ends sharing. Explicit consent and browser selection are still required; there is no automatic recording of a failed YouTube or Spotify stream and no source association for independently recorded audio.

### Low-bandwidth / mainland China startup
The UI shell is local and opens without requests to Google, YouTube, Spotify, Suno or QQ Music. Those providers are opt-in actions only; their availability varies by network. The analysis engine loads on Analyze/Upload/Re-analyze, notation and optional import/export dialogs load on first use, and the PWA only pre-caches the entry shell. AI model, encoders, workers and piano samples cache on use instead of competing for bandwidth on initial visit. A minimal HTML startup message remains visible while JavaScript loads, with bilingual retry guidance on slow connections. Offline use of a tool requires its resources to have been loaded previously. These changes do not fix DNS/TLS failures or guarantee Netlify reachability from mainland China.

### Detection v14: precision-first recovery
Balanced and Clean use higher onset/frame thresholds and accept recovery only when real model onset and sustained frame evidence agree. Short and repeated recovery events require stronger support. Detailed is unchanged. Existing saved audio must be re-analyzed; thresholds are provisional until validated on paired real recordings and MIDI.
