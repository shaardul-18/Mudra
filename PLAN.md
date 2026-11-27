# Mudra — Architecture & Implementation Plan

> **"Giving hands a voice"** — Mobile-first, voice-first, real-time two-way communication bridge between deaf Indian Sign Language (ISL) users and hearing non-signers.
> **Target:** Working, reliable end-to-end prototype in a 2-day sprint (`npm install && npm run dev` works with zero API keys).

---

## 1. High-Level Architecture

Mudra runs **entirely in the browser/PWA** with zero mandatory backend dependencies. Every external service (Wispr Flow, Supabase, LLM normalization/glossing, PeerJS WebRTC) sits behind an adapter interface and degrades gracefully to an offline/local/demo implementation with clear UI status indicators (`Demo mode`, active provider chip, voice-missing warnings).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         MUDRA PWA (Next.js 14)                          │
│                                                                         │
│  ┌─────────────────────────────┐    ┌────────────────────────────────┐  │
│  │   FLOW A: Hearing -> Deaf   │    │   FLOW B: Deaf -> Hearing      │  │
│  │                             │    │                                │  │
│  │  Mic (PTT / VAD Hands-free) │    │  Front Camera (Lazy-loaded)    │  │
│  │   │                         │    │   │                            │  │
│  │   ▼                         │    │   ▼                            │  │
│  │  SpeechProvider Chain       │    │  MediaPipe Tasks Vision        │  │
│  │   1. WisprFlowProvider      │    │   (Hand+Pose+Face, GPU->CPU)   │  │
│  │   2. WebSpeechProvider      │    │   │                            │  │
│  │   3. TypedProvider          │    │   ▼                            │  │
│  │   │                         │    │  Feature Norm (wrist/scale)    │  │
│  │   ├──▶ Voice Cmd Grammar    │    │   │                            │  │
│  │   │    (fuzzy multilingual) │    │   ▼                            │  │
│  │   ▼                         │    │  Recognizer Chain              │  │
│  │  Conf < 0.6? -> Tap-Edit    │    │   1. OnnxRecognizer (if model) │  │
│  │   │                         │    │   2. KNNRecognizer (DTW+kNN)   │  │
│  │   ▼                         │    │   3. MockRecognizer (Demo)     │  │
│  │  Normalize + Hinglish Detect│    │   │                            │  │
│  │   (rules + optional /api)   │    │   ▼                            │  │
│  │   │                         │    │  Confidence Gate & Smoothing   │  │
│  │   ▼                         │    │   >=85%: auto-accept           │  │
│  │  Text-to-Gloss (lib/gloss)  │    │   50-84%: top-3 tap chips      │  │
│  │   (SOV rules + optional API)│    │   <50%: "Please repeat"        │  │
│  │   │                         │    │   │                            │  │
│  │   ▼                         │    │   ▼                            │  │
│  │  2D Skeleton Avatar (Canvas)│    │  Sentence Builder + TTS        │  │
│  │   (keyframes + fingerspell) │    │   (speechSynthesis + text/haptic│  │
│  └──────────────┬──────────────┘    └───────────────┬────────────────┘  │
│                 │                                   │                   │
│                 └───────────────┬───────────────────┘                   │
│                                 ▼                                       │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │  Shared Conversation Store (Zustand) + Local Overrides/History    │  │
│  │  (Dexie IndexedDB) + Transport Adapter (BroadcastChannel /        │  │
│  │  Supabase Realtime + Optional PeerJS Landmarks/Audio)             │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Key Architectural Decisions
- **Zero-key local first:** Local persistence uses Dexie (IndexedDB); local multi-tab/split-screen/same-device call simulation uses `BroadcastChannel`; speech falls back cleanly to `WebSpeechProvider` -> `TypedProvider`; glossing/normalization uses deterministic rule engines; recognition uses `KNNRecognizer` seeded with ISL alphabet, numbers, and ~60 demo words.
- **Lazy loading for <3s 4G Android load:** `@mediapipe/tasks-vision`, `onnxruntime-web`, Recharts (`/dashboard`), and `/public/signs/isl/*.json` keyframes are dynamically imported only when entering Sign Camera, Dashboard, or Avatar Playback.
- **Safety & Privacy by design:** Video frames never leave the device. In Call Mode, only landmark vectors are transmitted and only when the user enables the explicit landmark-sharing consent toggle. Below-threshold guesses are never spoken/signed silently.

---

## 2. Folder Structure

```
mudra/
├── public/
│   ├── icons/                      # PWA icons & hand-mudra SVG glyph
│   ├── models/                     # Optional ONNX models (<pack>.onnx)
│   ├── signs/
│   │   └── isl/                    # ~60 demo keyframe JSONs (healthcare, banking, greetings)
│   ├── sw.ts                       # Serwist service worker entry
│   └── manifest.webmanifest        # PWA manifest (portrait-first, standalone)
├── packs/
│   ├── isl/                        # manifest.json + vocab/templates (~300 launch words, scalable to 1,500)
│   ├── asl/                        # Experimental fingerspelling scaffold
│   ├── bsl/                        # Experimental two-handed fingerspelling scaffold
│   └── auslan/                     # Experimental two-handed fingerspelling scaffold
├── scripts/
│   ├── extract_landmarks.py        # Offline video -> /public/signs/isl/*.json converter
│   └── train_pack.py               # Offline landmark classifier trainer -> ONNX export
├── supabase/
│   └── migrations/
│       └── 0001_initial_schema.sql # profiles, rooms, messages, custom_signs, reports, analytics_events + RLS
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root layout, theme, i18n, viewport/safe-area, one-time notice
│   │   ├── page.tsx                # Home: giant Mic (hearing) & Sign Camera (deaf), split/call triggers
│   │   ├── join/[code]/page.tsx    # No-login guest join room for Call Mode
│   │   ├── emergency/page.tsx      # 6 offline phrases (11 langs), tel:112, sms: + Maps link
│   │   ├── history/page.tsx        # Search, delete, export text/PDF
│   │   ├── custom-signs/page.tsx   # 3-rep custom sign recorder + list
│   │   ├── dashboard/page.tsx      # Recharts analytics (lazy-loaded)
│   │   └── api/
│   │       ├── speech/wispr/route.ts   # Optional server-side proxy for Wispr Flow (if key present)
│   │       ├── normalize/route.ts      # Optional Hinglish/code-mix LLM normalization
│   │       └── gloss/route.ts          # Optional LLM text-to-gloss refinement
│   ├── components/
│   │   ├── home/                   # Giant action buttons, active status pill, provider chip
│   │   ├── conversation/           # Split-screen (180° flip), live transcript, low-conf editor
│   │   ├── avatar/                 # 2D Canvas skeleton renderer, speed/repeat/pause/captions
│   │   ├── camera/                 # Lazy MediaPipe wrapper, top-3 chips, permission/lighting hygiene
│   │   ├── call/                   # Room code modal/sheet, reconnect banner, consent toggle
│   │   ├── sheets/                 # Bottom sheets (languages, context packs, settings, report)
│   │   ├── coach/                  # Dismissible micro-tip every 3rd exchange
│   │   ├── onboarding/             # Icon-led animated onboarding & safety disclaimer
│   │   └── ui/                     # Accessible >=48px controls, screen flash, status badges
│   ├── lib/
│   │   ├── speech/                 # SpeechProvider interface, WisprFlow, WebSpeech, Typed, VAD, voice commands
│   │   ├── nlp/                    # Hinglish/script detector, phrase tables, user tap-corrections
│   │   ├── gloss/                  # Rule-based SOV/question/negation/time engine + fingerspelling fallback
│   │   ├── avatar/                 # Keyframe loader, procedural A-Z/0-9 fingerspeller, interpolator
│   │   ├── vision/                 # MediaPipe Tasks loader (GPU->CPU), FPS monitor & auto-downscale
│   │   ├── recognizer/             # Recognizer interface, feature norm, DTW/kNN, ONNX, Mock, smoother
│   │   ├── tts/                    # speechSynthesis manager, best voice picker, visual/haptic fallback
│   │   ├── packs/                  # Context packs (healthcare, banking, travel, govt) & sign pack loader
│   │   ├── db/                     # Dexie schema & sync queue + Supabase optional client
│   │   ├── transport/              # RealtimeTransport (Supabase Realtime, BroadcastChannel, PeerJS)
│   │   ├── i18n/                   # 11 language JSON dictionaries + lookup hook
│   │   └── utils/                  # Haptics, Wake Lock, PDF/text export, analytics logger
│   ├── store/
│   │   └── useMudraStore.ts        # Zustand store (session, language prefs, UI state, accessibility)
│   └── types/
│       └── index.ts                # Shared strict TypeScript domain models
├── tests/
│   ├── gloss.test.ts
│   ├── confidence.test.ts
│   ├── voice-commands.test.ts
│   ├── recognizer-smoothing.test.ts
│   └── nlp-hinglish.test.ts
├── PLAN.md
├── ASSUMPTIONS.md
├── PROGRESS.md
├── README.md
├── .env.example
├── capacitor.config.ts             # Added in Phase 5
├── next.config.mjs                 # Serwist PWA integration
└── vitest.config.ts
```

---

## 3. Data Models

### 3.1 Core TypeScript Domain Models (`src/types/index.ts`)

```ts
export type LanguageCode =
  | 'hi-IN' | 'en-IN' | 'mr-IN' | 'ta-IN' | 'te-IN' | 'bn-IN'
  | 'gu-IN' | 'kn-IN' | 'ml-IN' | 'pa-IN' | 'or-IN';

export type ConversationState = 'idle' | 'listening' | 'thinking' | 'signing' | 'speaking';

export interface TranscriptMessage {
  id: string;
  conversationId: string;
  speaker: 'hearing' | 'deaf';
  rawText: string;
  normalizedText: string;
  glossTokens: string[];
  language: LanguageCode;
  confidence: number;          // 0..1
  provider: 'wispr' | 'webspeech' | 'typed' | 'knn' | 'onnx' | 'mock' | 'phrase';
  needsConfirmation: boolean;
  wasCorrected: boolean;
  correctedText?: string;
  createdAt: number;
}

export interface LandmarkFrame {
  t: number;                   // ms offset
  hands: number[][][];         // up to 2 hands x 21 x [x,y,z]
  pose?: number[][];           // upper body keypoints [x,y,z]
  face?: number[][];           // optional facial expression anchors
}

export interface SignKeyframeAsset {
  gloss: string;
  fps: number;
  demoData: boolean;
  frames: LandmarkFrame[];
}

export interface Guess {
  gloss: string;
  confidence: number;          // 0..1
  source: 'knn' | 'onnx' | 'mock';
}

export interface SignPackManifest {
  id: 'isl' | 'asl' | 'bsl' | 'auslan';
  name: string;
  version: string;
  twoHanded: boolean;
  experimental?: boolean;
  vocabSize: number;
  vocab: string[];
  licence: string;
  source: string;
}

export interface ContextPack {
  id: 'healthcare' | 'banking' | 'travel' | 'government';
  titleKey: string;
  phrases: { id: string; textByLang: Record<LanguageCode, string>; gloss: string[] }[];
  suggestedReplies: { id: string; textByLang: Record<LanguageCode, string>; gloss: string[] }[];
  priorityVocab: string[];
}
```

### 3.2 Dexie Local Database (`src/lib/db/dexie.ts`)
- `conversations`: `id, mode ('single' | 'split' | 'call'), contextPack, inputLang, ttsLang, createdAt, updatedAt, syncedAt`
- `messages`: `id, conversationId, speaker, createdAt, syncedAt`
- `customSigns`: `id, label, gloss, packId, templates (LandmarkFrame[][]), createdAt, syncedAt`
- `wordCorrections`: `id, language, heardWord, correctedWord, count, updatedAt` (feeds speech tap-correction reuse)
- `reports`: `id, messageId, original, output, language, confidence, correctedValue, consentToShare, createdAt, syncedAt`
- `analyticsEvents`: `id, type, payload, isOffline, createdAt, syncedAt`

### 3.3 Supabase Postgres Schema (`supabase/migrations/0001_initial_schema.sql`)
Tables:
- `profiles (id uuid PK references auth.users, phone, preferred_input_lang, preferred_tts_lang, created_at)`
- `rooms (id uuid PK, code text unique, host_id uuid, active_pack text, status text, created_at)`
- `messages (id uuid PK, room_id uuid FK, speaker text, text text, gloss text[], lang text, confidence real, created_at)`
- `custom_signs (id uuid PK, owner_id uuid, pack_id text, label text, gloss text, templates jsonb, upvotes int, approved bool, created_at)`
- `reports (id uuid PK, user_id uuid, original text, output text, lang text, confidence real, corrected_value text, consent bool, created_at)`
- `analytics_events (id uuid PK, event_type text, metadata jsonb, is_offline bool, created_at)`

Row Level Security (RLS):
- `profiles`, `reports`, `custom_signs`: users read/write their own rows (`custom_signs` with `approved = true` readable by all).
- `rooms` & `messages`: readable/insertable by room participants (via room code/session token for guest call mode).
- `analytics_events`: insert-only for clients (`WITH CHECK (true)`), no client `SELECT` on raw events (dashboard aggregates via local Dexie + optional safe RPC/view).

---

## 4. Module List

| Module | Responsibility | Key Interfaces / Files |
|---|---|---|
| **Speech Chain** | Unified STT with Wispr Flow -> Web Speech -> Typed fallback, VAD hands-free toggle, tap-to-correct | `lib/speech/{types,wispr,webspeech,typed,vad,manager}.ts` |
| **Voice Command Grammar** | Multilingual fuzzy intent matcher (`repeat`, `slower`, `emergency`, `switch_lang`, `new_conv`, `didnt_understand`) | `lib/speech/commands.ts` |
| **NLP / Hinglish** | Unicode script + word-list detector, offline phrase normalizer, optional `/api/normalize` | `lib/nlp/{hinglish,normalize}.ts`, `app/api/normalize/route.ts` |
| **Text-to-Gloss** | Deterministic ISL SOV/time/question/negation rules + fingerspell fallback + optional `/api/gloss` | `lib/gloss/{rules,fingerspell,index}.ts`, `app/api/gloss/route.ts` |
| **2D Skeleton Avatar** | Canvas upper-body + hand renderer, keyframe interpolator, A-Z/0-9 procedural fingerspeller, speed/pause/repeat | `lib/avatar/{renderer,fingerspeller,loader}.ts`, `components/avatar/SignAvatar.tsx` |
| **Vision Pipeline** | Lazy MediaPipe Hand+Pose+Face landmarker, GPU delegate with CPU fallback, FPS auto-downscale, lighting/framing checks | `lib/vision/{mediapipe,quality}.ts` |
| **Sign Recognizer** | `Recognizer` interface, wrist-relative/scale-norm/mirror-aware features, DTW/kNN, ONNX loader, Mock (Demo), 400ms hold + cooldown | `lib/recognizer/{types,features,knn,onnx,mock,smoother}.ts` |
| **Language & Context Packs** | ISL/ASL/BSL/Auslan pack manifests + Healthcare/Banking/Travel/Govt JSON context packs | `packs/*`, `lib/packs/{signPacks,contextPacks}.ts` |
| **TTS & Visual Feedback** | `speechSynthesis` best-voice selector per 11 langs, missing-voice banner, visual + haptic confirmations | `lib/tts/speaker.ts`, `lib/utils/haptics.ts` |
| **Persistence & Sync** | Dexie store, Supabase optional adapter, offline sync queue, text/PDF export | `lib/db/{dexie,supabase,sync}.ts`, `lib/utils/export.ts` |
| **Realtime Call Transport** | Room code generator, `/join/[code]`, Supabase Realtime + BroadcastChannel fallback + optional PeerJS landmarks/audio | `lib/transport/{types,realtime,broadcast,peer}.ts` |
| **Safety, Coach & Analytics** | Confidence gates (<85% chips, <50% repeat), report flow, 3rd-exchange coach tip, `/dashboard` Recharts | `components/coach/*`, `app/dashboard/page.tsx` |

---

## 5. Build Phases & Estimates (2-Day Sprint)

| Phase | Scope & Tasks | Estimate | Gate / Done Criteria |
|---|---|---|---|
| **Phase 1: Foundation + Hearing-to-Deaf** | Next.js 14 strict TS + Tailwind + Zustand + Vitest setup; mobile-first 360x800 thumb-zone shell (`dvh`, safe areas, Wake Lock, theme, 11-lang i18n); `SpeechProvider` chain (Wispr Flow adapter, Web Speech, Typed) + VAD + voice commands + tap-to-correct; Hinglish detector + `lib/gloss` rules engine; lazy 2D Canvas Skeleton Avatar + procedural A-Z/0-9 + ~60 ISL demo glosses + `/scripts/extract_landmarks.py`; live transcript. | **6 hrs** | Saying *"Where is your pain?"* in Hindi or English on a 360x800 viewport signs it on the 2D avatar with highlighted captions. Typecheck, lint, gloss/command tests pass. |
| **Phase 2: Deaf-to-Hearing** | Lazy `@mediapipe/tasks-vision` (hand+pose+face, GPU->CPU, FPS downscaler, low-light/out-of-frame hints, denied-permission recovery); feature normalization + `KNNRecognizer` (DTW/sliding window seeded with ISL A-Z, 0-9, demo words) + `OnnxRecognizer` + `MockRecognizer` (Demo toggle); 400ms hold + cooldown + smoothing; top-3 tap chips, >=85% auto-accept, <50% "Please repeat"; sentence builder + TTS in 11 langs + missing-voice fallback; `/scripts/train_pack.py` & `packs/{isl,asl,bsl,auslan}`. | **6 hrs** | Signing/fingerspelling a word + 5+ demo words (or demo mode) produces a spoken sentence with confidence gates verified by unit tests. |
| **Phase 3: Offline + Safety** | Serwist PWA manifest + service worker caching (offline assets, app shell, sign JSONs); Split-screen mode with 180° flip; Emergency screen (6 offline phrases in 11 langs, avatar+TTS, `tel:112`, `sms:` + Maps link, honest web-SMS disclaimer); 4 Context packs (Healthcare, Banking, Travel, Govt); Language switching (separate input/TTS); "Didn't understand" + "Report wrong translation" + one-time safety notice. | **4 hrs** | Airplane mode still runs the full clinic reception demo end-to-end (speech/typed -> avatar, sign/demo -> TTS, emergency phrases). |
| **Phase 4: Rooms + Persistence** | Dexie history (search, delete, export text/PDF); Custom signs (3-rep capture, label, instant KNN injection, local + sync); Call mode (room code, `/join/[code]` no-login guest join, Supabase Realtime + BroadcastChannel local fallback, optional PeerJS landmarks/audio with consent toggle, reconnect UI); Supabase SQL migration + RLS. | **4 hrs** | Two browser tabs/devices join via room code/link (locally via BroadcastChannel or via Supabase if configured), exchange transcripts & consented landmarks, and persist history/custom signs. |
| **Phase 5: Polish + Packaging** | `/dashboard` lazy Recharts analytics; Conversation coach (every 3rd exchange micro-tip); Low-bandwidth mode; Accessibility audit (high contrast, large text, screen flash, reduced motion, ARIA); Icon-led animated onboarding; Capacitor config (`capacitor.config.ts`); Lighthouse PWA audit; README (architecture diagram, Wispr Flow wiring, pack guide, dataset licences, Android/iOS checklist, 3-min clinic demo script). | **4 hrs** | All tests, lint, typecheck pass; Lighthouse PWA check clean; 3-minute clinic-reception demo rehearsed cleanly at 360, 412, 768, and desktop. |

---

## 6. Risk Register & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| **Wispr Flow API availability / browser auth** | High | Medium | Implement `WisprFlowProvider` as a clean env-configured adapter + optional `/api/speech/wispr` server proxy so no key leaks client-side. If credentials/endpoint are absent or unreachable, automatically mark unavailable and fall through to `WebSpeechProvider` / `TypedProvider` with the active provider chip visible. |
| **ISL Sign Dataset & Keyframe Availability** | High | High | Ship ~60 handcrafted/synthesized demo gloss JSONs (`/public/signs/isl/*.json`, flagged `demoData: true`) covering clinic reception, banking, and greetings, plus procedural A-Z/0-9 fingerspelling so unknown words never fail. Include `/scripts/extract_landmarks.py` and clear licence notices for AI4Bharat INCLUDE, WLASL, and ISLRTC. |
| **TTS Voice Gaps across 11 Indian Languages** | High | Medium | On Android/iOS/desktop, some regional voices (e.g. `or-IN`, `pa-IN`, `ml-IN`) may not be installed locally. Detect available `speechSynthesis.getVoices()` per language; when missing, display a non-blocking warning badge, trigger haptic/visual emphasis, and keep large high-contrast on-screen text as primary fallback. |
| **iOS Safari Camera & Audio Quirks** | High | High | iOS Safari requires user gesture to unlock `AudioContext`/`speechSynthesis`, enforces `playsInline muted` on `<video>`, may lack Web Speech API in certain contexts, and throttles WebGL/MediaPipe. Mitigate by unlocking audio on the giant Mic/Sign tap, keeping `TypedProvider` 1 tap away, adding CPU fallback + automatic resolution downscaling, and documenting iOS checks in README. |
| **MediaPipe FPS Drop on Mid-Range Android** | Medium | Medium | Target 15–24 fps; lazy-load WASM/GPU delegates only on camera open; monitor frame delta and auto-downscale input resolution (480p -> 320p -> 240p) or drop face/pose landmarks while keeping hands active if FPS < 12. |
| **Web Speech API Network / Browser Variance** | Medium | Medium | `SpeechRecognition` is Chrome/Edge-reliant and requires internet on some devices. Always show active provider chip, handle `no-speech` / `network` errors gracefully with spoken + visual prompts, and ensure `TypedProvider` + Quick Phrases are instantly usable offline. |

---

## 7. Test Strategy

1. **Unit Tests (Vitest):**
   - `tests/gloss.test.ts`: SOV reordering, article/copula removal, time-first, question-last, negation-after-verb, filler stripping, exact cases (`"Where are you going?"` -> `YOU GO WHERE`, `"Do you have pain?"` -> `YOU PAIN?`, `"I will come tomorrow"` -> `TOMORROW I COME`), fingerspelling fallback.
   - `tests/confidence.test.ts`: >=0.85 auto-accept, 0.50–0.84 top-3 chip gating, <0.50 repeat trigger, speech <0.60 editable prompt trigger.
   - `tests/voice-commands.test.ts`: English & Hindi/Hinglish intent grammar & fuzzy matching (`repeat`, `slower`, `emergency`, `switch to Hindi`, `new conversation`, `didn't understand`).
   - `tests/recognizer-smoothing.test.ts`: ~400ms hold window, cooldown enforcement, DTW/kNN wrist-relative & scale/mirror invariance.
   - `tests/nlp-hinglish.test.ts`: Script detection + Hinglish word-list heuristic.
2. **Responsive & Viewport Verification:**
   - Playwright / browser DevTools emulation at **360x800** (primary), **412x915**, **768x1024**, and **1280x800** desktop; verify >=48px tap targets, no horizontal overflow, bottom thumb-zone reachability, and landscape call layout.
3. **Offline & Lighthouse PWA Pass:**
   - Run production build (`npm run build && npm run start`), verify offline mode via DevTools Network Offline / Airplane mode simulation, and run Lighthouse PWA + Accessibility + Performance checks.
4. **Real Device Checklist (in `README.md`):**
   - Step-by-step manual verification script for **Android Chrome** (camera, Web Speech, TTS voices, vibration, Wake Lock, install prompt) and **iOS Safari** (gesture audio unlock, `playsInline`, typed fallback, Add to Home Screen).

---

## 8. Zero-API-Key Mode (Runs Out of the Box)

With `npm install && npm run dev` and **no `.env` keys configured**:
- **Speech Input:** `WisprFlowProvider` cleanly reports unavailable -> falls through to browser `WebSpeechProvider` (online) and `TypedProvider` + Context Quick Phrases (100% offline).
- **Normalization & Gloss:** Deterministic Hinglish word-list/script normalizer and `lib/gloss` rules engine run 100% locally.
- **Avatar & Recognition:** 2D Skeleton Avatar + ~60 demo ISL glosses + A-Z/0-9 procedural fingerspelling + `KNNRecognizer` run 100% on-device. `MockRecognizer` is explicitly gated behind a visible **"Demo mode"** badge/toggle.
- **TTS:** Browser `speechSynthesis` + visible missing-voice warning + high-contrast text/haptics.
- **Rooms, History, Custom Signs, Reports, Analytics:** Stored locally in **Dexie (IndexedDB)**; multi-tab/split-device Call Mode demo works locally via **`BroadcastChannel`** when Supabase keys are absent.
