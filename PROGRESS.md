# Mudra — Build Progress

- [x] Phase 1: Foundation + Hearing-to-Deaf — Mobile-first Next.js 14 shell, 11-lang i18n, SpeechProvider chain (Wispr/WebSpeech/Typed + VAD + commands), Hinglish/gloss rules engine, 2D skeleton avatar + 65 demo ISL glosses, 15 tests + lint + typecheck + build green.
- [x] Phase 2: Deaf-to-Hearing + Recognizer — Lazy MediaPipe (GPU->CPU + FPS auto-downscale + low-light/framing hints), wrist/scale/mirror-aware DTW KNNRecognizer + OnnxRecognizer + Demo MockRecognizer, 400ms hold + confidence gates (>=85% auto / 50-84% tap / <50% repeat), sentence builder + TTS, packs/{isl,asl,bsl,auslan}, train_pack.py, 22 tests + build green.
- [x] Phase 3: Offline PWA + Safety — Serwist PWA service worker + manifest + icons, 6 emergency phrases in 11 langs + tel:112 + sms:+Maps + honest web-SMS notice, 4 context packs, 180° split-screen mode, Report wrong translation feeding local overrides, 22 tests + build green.
- [x] Phase 4: Rooms + Persistence — Supabase schema+RLS migration + optional sync, Call Mode (/join/[code] no-login guest join, BroadcastChannel/Supabase Realtime, optional PeerJS audio, landmark consent toggle), History (search, delete, TXT/PDF export), 3-rep Custom Signs trainer, 22 tests + build green.
- [ ] Phase 5: Polish + Packaging
