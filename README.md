# Mudra — *"Giving hands a voice"*

Mudra is a mobile-first, voice-first, real-time two-way communication bridge between deaf Indian Sign Language (ISL) users and hearing people who do not sign. Hearing users speak or type to drive a 3D articulated signing avatar with captions, while deaf users sign to the on-device camera for top-3 gesture recognition, sentence building, and multilingual speech output across 11 Indian languages.

---

## Quick Start (Zero Keys / Zero `.env` Required)

```bash
git clone https://github.com/shaardul-18/Mudra.git
cd Mudra
docker compose up --build
```

Then open **`http://localhost:3000`**.

- **No API keys or `.env` file are needed.** Every key-dependent integration (`Wispr Flow`, `Gemini LLM`, `Supabase`, `PeerJS server`) displays a **`"Key not set"`** state and automatically falls back to local/offline mode without crashing.
- **Everything needed at runtime is bundled:** MediaPipe WASM & models (`/public/mediapipe/`), ONNX Runtime WASM (`/public/onnx/`), ISL sign JSONs (`/public/signs/isl/`), MLP weights (`/public/models/isl-mlp.json`), and system sans-serif UI fonts (zero CDN requests on startup).

---

## How to Test (60-Second Path)

1. Open `http://localhost:3000` (best viewed in mobile DevTools `360x800` or desktop Chrome) and tap **Got it**.
2. **Hearing -> Deaf (Flow A):** Tap **Speak**, allow mic access, and say *"Where is your pain?"* (or type *"Hello Aamir"* in the message box and tap **Send**). Watch the live transcript, ISL gloss (`PAIN WHERE` / `HELLO A A M I R` fingerspelling), and 3D avatar sign it with captions.
3. **Deaf -> Hearing (Flow B):** Tap **Sign**, show a hand sign to the front camera (or open **Settings -> Demo mode** if testing without a webcam/good light), tap one of the top-3 recognition chips to add words into a sentence, then tap **Speak & Send** to hear Web Speech TTS in the selected language (`EN`, `HI`, `MR`, `TA`, `TE`, `BN`, `GU`, `KN`, `ML`, `PA`, `OR`).
4. **Optional extras:** Tap the top shield icon for offline `/emergency` phrases (`tel:112` / `sms:`), or open **Settings** for **Split screen (180°)**, **Call Mode (`/join/[code]`)**, **History**, and **Custom Signs**.

---

## Environment & Browser Notes

- **Same-Origin HTTPS Note:** Browser camera (`getUserMedia`), microphone capture, Web Speech API, and PWA features work on `http://localhost` (secure-context exception), **but any deployed domain or LAN IP URL must be served over HTTPS**.
- **Tested Browsers:** Verified in headless Chrome (`360x800` and `325x611` mobile viewports) inside the Docker production build; **Chrome on Android** is the recommended mobile browser for Web Speech + MediaPipe WebGL + PWA support.
- **Local Node dev (without Docker):**
  ```bash
  npm install
  npm run dev
  ```

---

## What Works Today vs. What Is Demo Data

| Area | Works today (Real / End-to-End) | Demo / Placeholder Data |
|---|---|---|
| **Docker & Offline Shell** | Multi-stage standalone image (`node:20-alpine`, non-root user, `/api/health`), Serwist PWA, bundled WASM/models | — |
| **Hearing -> Deaf (Flow A)** | Web Speech API + MediaRecorder/Whisper fallback + Typed input, voice commands, Hinglish-to-English rules, ISL gloss ordering, procedural 3D A–Z / 0–9 fingerspelling | The ~65 word JSON animations in `/public/signs/isl/*.json` (`"demoData": true`) are synthetic keyframes authored for the prototype |
| **Deaf -> Hearing (Flow B)** | Real-time MediaPipe 21-point hand skeleton tracking (`GPU -> CPU` fallback), confidence gating (`>=85%` auto / `50–84%` tap / `<50%` repeat), sentence builder, Web Speech TTS | Included classifier weights (`/public/models/isl-mlp.json`) + `Demo mode` synthetic guesses use prototype priors and MediaPipe base gestures |
| **Persistence & Rooms** | Dexie IndexedDB local storage, `BroadcastChannel` multi-tab rooms, `/emergency` board, PDF/TXT export | Cloud sync / cross-device WebRTC require optional `Supabase` / `PeerJS` keys |

---

## Known Limitations

- **Small vocabulary:** Only ~65 bundled ISL word definitions exist; unsupported words automatically fall back to procedural **A–Z / 0–9 fingerspelling** (`expandTokenForAvatar`).
- **Demo-data signs & accuracy:** The bundled ISL keyframe JSONs and baseline classifier weights are synthetic/prototype assets and have **not yet been validated with deaf ISL users**.
- **Communication aid only:** Mudra is a hackathon communication aid prototype — **not** a certified medical, legal, or emergency interpreter.
- **On-device speech model note:** `WebSpeechProvider` runs locally in Chrome/Edge without extra downloads; if you switch to Whisper fallback, `Xenova/whisper-tiny` weights download once on demand into browser cache (or fail gracefully to typed input offline).

---

## Architecture

```mermaid
flowchart LR
  subgraph Hearing["Hearing User (Flow A)"]
    Mic["Mic (PTT / VAD Hands-Free)"] --> Speech["SpeechProvider Chain<br/>Wispr -> WebSpeech -> LocalWhisper -> Typed"]
    Speech --> Cmd["Multilingual Voice Cmds"]
    Speech --> ConfA{"Confidence >= 0.6?"}
    ConfA -- No --> Edit["Tap-to-Correct Words<br/>(Saved in Dexie)"]
    ConfA -- Yes --> Norm["Hinglish & Script Pivot<br/>(Offline Rules / /api/normalize)"]
    Edit --> Norm
    Norm --> Gloss["Text-to-Gloss Engine<br/>(lib/gloss + /api/gloss)"]
    Gloss --> Avatar["3D Articulated Avatar (Three.js)<br/>Keyframes + A-Z/0-9 Fingerspell"]
  end

  subgraph Deaf["Deaf ISL Signer (Flow B)"]
    Cam["Front Camera (Lazy MediaPipe)<br/>GPU -> CPU Fallback"] --> NormFeat["Wrist/Scale/Mirror Features"]
    NormFeat --> Rec["Hybrid Recognizer<br/>MediaPipe + MLP + DTW KNN -> Demo Mock"]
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

## Dataset & Asset Credits

- **Hand Tracking & Gesture Recognition:** Google [`@mediapipe/tasks-vision`](https://github.com/google-ai-edge/mediapipe) (`gesture_recognizer.task`, `hand_landmarker.task` — Apache 2.0), bundled locally in `/public/mediapipe/`.
- **Web ML Runtime:** [`onnxruntime-web`](https://github.com/microsoft/onnxruntime) (MIT), WASM bundled locally in `/public/onnx/`, and [`@huggingface/transformers`](https://github.com/huggingface/transformers.js) (Apache 2.0).
- **3D Avatar & UI:** [`three`](https://threejs.org/) (MIT), [`lucide-react`](https://lucide.dev/) (ISC), and system sans-serif UI fonts (zero external font CDNs).
- **Sign Definitions:** Self-made synthetic demo keyframes in `/public/signs/isl/*.json` (`"demoData": true`). Before importing external corpora such as **AI4Bharat INCLUDE**, **WLASL**, or **ISLRTC**, comply with each dataset's licence terms.

---

## Optional Environment Variables (`.env.example`)

All environment variables are listed in [`.env.example`](.env.example) with placeholder values:

| Variable | Purpose | Fallback when `"Key not set"` |
|---|---|---|
| `GROQ_API_KEY`, `GROQ_STT_MODEL` | Optional fast cloud STT (`whisper-large-v3-turbo` via `/api/speech/groq`) | `WebSpeech` -> `Whisper Base` -> `Typed` |
| `NEXT_PUBLIC_WISPR_ENABLED`, `WISPR_FLOW_API_URL`, `WISPR_FLOW_API_KEY` | Legacy optional Wispr Flow STT proxy (`/api/speech/wispr`) | Falls back locally |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional LLM normalization & glossing | Deterministic offline rules (`src/lib/nlp`, `src/lib/gloss`) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional cloud sync & Realtime rooms | Dexie (`IndexedDB`) + `BroadcastChannel` |
| `NEXT_PUBLIC_PEERJS_HOST`, `NEXT_PUBLIC_PEERJS_PORT`, `NEXT_PUBLIC_PEERJS_PATH` | Optional PeerJS signaling server | Local room transcript sync |
| `NEXT_PUBLIC_MEDIAPIPE_WASM_PATH` | Local MediaPipe WASM path (`/mediapipe/wasm`) | Defaults to `/mediapipe/wasm` |

---

## Demo Video & Pitch Deck

- **Pitch Deck (PDF):** [`docs/Mudra-Pitch-Deck.pdf`](docs/Mudra-Pitch-Deck.pdf) (text-searchable 8-slide deck covering Problem, Solution, Target Users, Dependencies & Cost Mitigation, and Launch Plan)
- **Demo Video (YouTube):** *`<Add YouTube demo link here>`*
- **Deployed Live URL (HTTPS):** *`<Add HTTPS URL here if deployed>`*

---

## Planning & Engineering Docs

- [`PLAN.md`](PLAN.md) — Architecture, data models, build phases, and risk register
- [`ASSUMPTIONS.md`](ASSUMPTIONS.md) — Logged engineering decisions and fallbacks
- [`PROGRESS.md`](PROGRESS.md) — Phase-by-phase build and verification log

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Licensed under the [MIT License](LICENSE).
