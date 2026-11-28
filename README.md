# Mudra — *"Giving hands a voice"*

Mudra is a mobile-first, voice-first, real-time two-way communication bridge between deaf Indian Sign Language (ISL) users and hearing people who do not sign.

---

## Architecture

```mermaid
flowchart LR
  subgraph Hearing["Hearing User (Flow A)"]
    Mic["Mic (PTT / VAD Hands-Free)"] --> Speech["SpeechProvider Chain<br/>WisprFlow -> WebSpeech -> Typed"]
    Speech --> Cmd["Multilingual Voice Cmds"]
    Speech --> ConfA{"Confidence >= 0.6?"}
    ConfA -- No --> Edit["Tap-to-Correct Words<br/>(Saved in Dexie)"]
    ConfA -- Yes --> Norm["Hinglish & Script Pivot<br/>(Offline Rules / /api/normalize)"]
    Edit --> Norm
    Norm --> Gloss["Text-to-Gloss Engine<br/>(lib/gloss + /api/gloss)"]
    Gloss --> Avatar["2D Skeleton Avatar (Canvas)<br/>Keyframes + A-Z/0-9 Fingerspell"]
  end

  subgraph Deaf["Deaf ISL Signer (Flow B)"]
    Cam["Front Camera (Lazy MediaPipe)<br/>GPU -> CPU Fallback"] --> NormFeat["Wrist/Scale/Mirror Features"]
    NormFeat --> Rec["Recognizer Chain<br/>ONNX -> DTW KNN -> Demo Mock"]
    Rec --> Smooth["400ms Hold + Cooldown"]
    Smooth --> Gate{"Confidence Gate"}
    Gate -- ">= 85%" --> Buf["Sentence Builder"]
    Gate -- "50-84%" --> Chips["Tap Top-3 Chip"]
    Gate -- "< 50%" --> Rep["Prompt: Please repeat"]
    Chips --> Buf
    Buf --> TTS["Web Speech TTS (11 Langs)<br/>+ Large Text & Haptic Fallback"]
  end

  Hearing <--> Sync["Dexie IndexedDB + BroadcastChannel<br/>Optional Supabase Realtime & PeerJS"] <--> Deaf
```

---

## Quick Start (Zero API Keys Required)

### Option A: Docker Compose (Recommended — Zero `.env` Required)

```bash
docker compose up --build
```

Wait for the healthcheck (`/api/health`) and open `http://localhost:3000`. No `.env` file or cloud keys are needed; all MediaPipe WASM/models, ONNX runtime WASM, ISL sign JSON data, and system fonts are bundled in `/public` and the image.

### Option B: Local Node.js

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in a mobile viewport (`360x800` or `412x915`).

> **Important — Same-Origin HTTPS Requirement:** Browser camera (`getUserMedia`) and microphone access work on `http://localhost` (or `127.0.0.1`), **but any deployed domain or LAN IP URL requires HTTPS** (same-origin TLS) for camera, mic, Web Speech API, and PWA service workers to work.

With zero `.env` keys set (every optional integration displays a **"Key not set"** badge and falls back locally):
- **Speech Input:** Falls back cleanly from `WisprFlowProvider` -> `WebSpeechProvider` -> `LocalWhisperProvider` -> `TypedProvider`.
- **Hinglish & Glossing:** Uses deterministic offline rules (`src/lib/nlp/hinglish.ts`, `src/lib/gloss/rules.ts`) when `GEMINI_API_KEY` is unset.
- **Avatar & Recognition:** Uses bundled ISL sign keyframes (`/public/signs/isl/*.json`), procedural A–Z / 0–9 fingerspelling, local MediaPipe WASM + models (`/public/mediapipe/`), and bundled ONNX runtime WASM (`/public/onnx/`) + MLP weights (`/public/models/isl-mlp.json`).
- **Rooms & Persistence:** Uses Dexie (`IndexedDB`) + `BroadcastChannel` for multi-tab Call Mode testing when Supabase or PeerJS keys are unset.

---

## Environment Variables (All Optional)

Copy `.env.example` to `.env.local` to enable optional cloud services:

| Variable | Purpose | Fallback when unset |
|---|---|---|
| `NEXT_PUBLIC_WISPR_ENABLED` | Enable `WisprFlowProvider` client-side (`true`/`false`) | Falls through to `WebSpeechProvider` |
| `WISPR_FLOW_API_URL` | Wispr Flow transcription endpoint (server-only) | Falls through |
| `WISPR_FLOW_API_KEY` | Wispr Flow Bearer key (kept on server in `/api/speech/wispr`) | Falls through |
| `GEMINI_API_KEY` | Optional LLM cleanup for `/api/normalize` & `/api/gloss` | Deterministic local rules |
| `GEMINI_MODEL` | Gemini model ID (default `gemini-2.0-flash`) | `gemini-2.0-flash` |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional Supabase project URL | Dexie + `BroadcastChannel` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional Supabase anon key | Dexie + `BroadcastChannel` |
| `NEXT_PUBLIC_PEERJS_HOST` | Optional custom PeerJS signaling server | Default PeerJS / disabled |

---

## Wiring Wispr Flow

1. Obtain a Wispr Flow API key and endpoint URL.
2. Set in `.env.local`:
   ```env
   NEXT_PUBLIC_WISPR_ENABLED=true
   WISPR_FLOW_API_URL=https://api.wisprflow.ai/v1/transcribe
   WISPR_FLOW_API_KEY=your_secret_key
   ```
3. `src/lib/speech/wispr.ts` records mic utterances via `MediaRecorder` and posts `FormData` (`audio`, `language`) to `src/app/api/speech/wispr/route.ts`, keeping your API key strictly server-side.
4. If the endpoint returns non-200 or `NEXT_PUBLIC_WISPR_ENABLED` is not `true`, `SpeechManager` automatically falls through to `WebSpeechProvider` and `TypedProvider` while updating the active provider chip in the UI.

---

## Adding a Sign Language Pack & Training ONNX

Language packs live in `packs/<id>/manifest.json` (`isl`, `asl`, `bsl`, `auslan`).

1. **Extract landmarks from dictionary videos:**
   ```bash
   pip install mediapipe opencv-python
   python scripts/extract_landmarks.py --video videos/PAIN.mp4 --gloss PAIN --out public/signs/isl/PAIN.json
   ```
2. **Train an ONNX landmark classifier (optional upgrade over `KNNRecognizer`):**
   ```bash
   pip install torch onnx numpy
   python scripts/train_pack.py --pack isl --data public/signs/isl --out public/models/isl.onnx
   ```
   When `/public/models/isl.onnx` and `/public/models/isl.labels.json` exist, `OnnxRecognizer` automatically activates in `SignCameraPanel`.

### Dataset Licences Notice
- **Mudra bundled `/public/signs/isl/*.json`** are synthetic demo keyframes (`"demoData": true`) created solely for prototype demonstration.
- Before importing or redistributing real dictionary videos or landmarks from **AI4Bharat INCLUDE**, **WLASL**, or **ISLRTC**, verify and comply with each dataset's specific academic/non-commercial or attribution licence terms.

---

## Mobile & Real Device Test Checklist

Test viewports in DevTools: **360x800** (primary), **412x915**, **768x1024**, and **1280x800** (desktop).

### Android Chrome
- [ ] Open over HTTPS (or `localhost` via `adb reverse tcp:3000 tcp:3000`).
- [ ] Verify first load < 3s on Fast 4G throttling (MediaPipe & ONNX lazy-load only on camera open).
- [ ] Tap **Tap to Speak** -> verify Hindi/English speech transcription and `SignAvatar` playback.
- [ ] Toggle **Hands-free** -> verify VAD auto-starts and stops utterance on silence.
- [ ] Tap **Sign Camera** -> grant camera permission, confirm GPU/CPU FPS indicator stays >=15 fps, verify low-light & centering hints.
- [ ] Enable **Airplane Mode** -> verify app shell, context packs, typed input, 2D avatar, and `/emergency` (`tel:112`, `sms:`) work offline.
- [ ] Verify Screen Wake Lock keeps screen awake during active conversation and vibration fires on confirmations.
- [ ] Install PWA via Chrome "Install app" prompt.

### iOS Safari
- [ ] Open in Safari -> tap **Add to Home Screen** and verify standalone launch with safe-area insets (`env(safe-area-inset-bottom)`).
- [ ] Verify form inputs do not zoom on focus (`16px` minimum).
- [ ] Verify TTS audio unlocks on first user tap (iOS gesture requirement).
- [ ] Verify `<video playsInline muted>` renders camera preview inline without fullscreen takeover.
- [ ] Verify `TypedProvider` + Context Pack phrases work cleanly when Safari restricts Web Speech API.
- [ ] Check Settings -> `voiceMissing` warning appears cleanly if a regional TTS voice (e.g., `or-IN`) is absent on iOS.

---

## Scripted 3-Minute Clinic-Reception Demo

1. **0:00–0:30 — Setup & Safety Notice:**
   Open Mudra at `360x800`. Point out the single-screen thumb-zone UI (`Tap to Speak` + `Sign Camera`), `"Giving hands a voice"` tagline, and dismiss the one-time Communication Aid notice. Confirm Context Pack is set to **Healthcare & Clinic**.
2. **0:30–1:15 — Flow A (Hearing Receptionist -> Deaf Patient):**
   Receptionist taps **Tap to Speak** (or quick phrase) and says *"Where is your pain?"* (`en-IN`) and *"आपका दर्द कहाँ है?"* (`hi-IN`). Show live transcript, `PAIN WHERE` gloss ordering, and the 2D Skeleton Avatar signing with captions at `0.75x` speed. Say voice command *"slower"* to show speed drop to `0.5x` with visual + spoken confirmation.
3. **1:15–2:00 — Flow B (Deaf Patient -> Hearing Receptionist):**
   Tap **Sign Camera** (toggle **Demo mode** in Settings if indoors without good lighting). Show top-3 confidence chips (`>=85%` auto-add, `50-84%` tap confirm, `<50%` `"Please repeat"`). Build `I` + `NEED` + `DOCTOR` -> tap **Speak & Send** -> Mudra speaks *"मुझे डॉक्टर की ज़रूरत है"* in `hi-IN`.
4. **2:00–2:35 — Split-Screen & Emergency Offline:**
   Tap **Split screen** -> show **Flip 180°** across a clinic desk. Open `/emergency` -> show all 6 offline phrases across 11 languages, `tel:112`, prefilled `sms:` with GPS link, and honest web-SMS disclaimer.
5. **2:35–3:00 — Call Mode, History & Analytics:**
   Open **Call**, copy `/join/[code]` link into a second tab (`BroadcastChannel` sync with explicit landmark consent toggle). Finish with `/history` (PDF export) and `/dashboard` privacy-first analytics.

---

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
