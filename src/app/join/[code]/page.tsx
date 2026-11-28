'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Camera,
  Copy,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { RoomTransport, type RoomConnectionState } from '@/lib/transport/roomTransport';
import { PeerCallHelper } from '@/lib/transport/peerAudio';
import { SignAvatar } from '@/components/avatar/SignAvatar';
import { TranscriptList } from '@/components/conversation/TranscriptList';
import { useMudraStore } from '@/store/useMudraStore';
import { textToGloss } from '@/lib/gloss/rules';
import { speakText } from '@/lib/tts/speaker';
import { speechManager } from '@/lib/speech/manager';
import type { LandmarkFrame, TranscriptMessage } from '@/types';

const SignCameraPanel = dynamic(
  () => import('@/components/camera/SignCameraPanel').then((m) => m.SignCameraPanel),
  { ssr: false }
);

export default function JoinRoomPage() {
  const params = useParams<{ code: string }>();
  const roomCode = (params?.code ?? 'MUDRA1').toUpperCase();

  const inputLang = useMudraStore((s) => s.inputLang);
  const ttsLang = useMudraStore((s) => s.ttsLang);
  const lowBandwidth = useMudraStore((s) => s.accessibility.lowBandwidth);

  const [role, setRole] = useState<'hearing' | 'deaf'>('hearing');
  const [connState, setConnState] = useState<RoomConnectionState>('connecting');
  const [transportMode, setTransportMode] = useState<'supabase' | 'broadcast'>('broadcast');
  const [roomMessages, setRoomMessages] = useState<TranscriptMessage[]>([]);
  const [activeGloss, setActiveGloss] = useState<string[]>([]);
  const [typedText, setTypedText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [consentLandmarks, setConsentLandmarks] = useState(false);
  const [enablePeerAudio, setEnablePeerAudio] = useState(false);
  const [copied, setCopied] = useState(false);

  const transportRef = useRef<RoomTransport | null>(null);
  const peerRef = useRef<PeerCallHelper | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastLandmarkSentRef = useRef(0);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return `/join/${roomCode}`;
    return `${window.location.origin}/join/${roomCode}`;
  }, [roomCode]);

  useEffect(() => {
    const transport = new RoomTransport(roomCode);
    transportRef.current = transport;
    transport.connect({
      onStateChange: (st) => {
        setConnState(st);
        setTransportMode(transport.transportMode);
      },
      onPacket: (packet) => {
        if (packet.kind === 'transcript') {
          const msg = packet.message;
          setRoomMessages((prev) => [...prev, msg]);
          if (msg.glossTokens.length > 0) {
            setActiveGloss(msg.glossTokens);
          }
          if (msg.speaker === 'deaf') {
            speakText(msg.normalizedText, ttsLang);
          }
        }
      },
    });

    return () => {
      transport.disconnect();
    };
  }, [roomCode, ttsLang]);

  useEffect(() => {
    if (!enablePeerAudio || lowBandwidth) {
      peerRef.current?.stop();
      peerRef.current = null;
      return;
    }

    const helper = new PeerCallHelper();
    peerRef.current = helper;
    const myPeerId = `mudra-${roomCode}-${role}`;
    const otherPeerId = `mudra-${roomCode}-${role === 'hearing' ? 'deaf' : 'hearing'}`;

    void helper.start(myPeerId, {
      enableAudio: true,
      onReady: () => {
        helper.connectToPeer(otherPeerId, true, (stream) => {
          if (remoteAudioRef.current) {
            remoteAudioRef.current.srcObject = stream;
            remoteAudioRef.current.play().catch(() => undefined);
          }
        });
      },
      onRemoteAudioStream: (stream) => {
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = stream;
          remoteAudioRef.current.play().catch(() => undefined);
        }
      },
    });

    return () => {
      helper.stop();
    };
  }, [enablePeerAudio, lowBandwidth, role, roomCode]);

  const sendTranscript = useCallback(
    async (text: string, speaker: 'hearing' | 'deaf', glossOverride?: string[], confidence = 1) => {
      const clean = text.trim();
      if (!clean) return;
      const gloss = glossOverride ?? textToGloss(clean).glossTokens;

      const msg: TranscriptMessage = {
        id: `call-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        conversationId: `room-${roomCode}`,
        speaker,
        rawText: clean,
        normalizedText: clean,
        glossTokens: gloss,
        language: speaker === 'hearing' ? inputLang : ttsLang,
        confidence,
        provider: speaker === 'hearing' ? 'typed' : 'knn',
        needsConfirmation: false,
        wasCorrected: false,
        createdAt: Date.now(),
      };

      setRoomMessages((prev) => [...prev, msg]);
      if (gloss.length > 0) setActiveGloss(gloss);
      await transportRef.current?.send({ kind: 'transcript', message: msg });
    },
    [inputLang, roomCode, ttsLang]
  );

  const toggleMic = async () => {
    if (isListening) {
      speechManager.stop();
      setIsListening(false);
      return;
    }
    setIsListening(true);
    await speechManager.startListening(inputLang, {
      onProviderSelected: () => undefined,
      onPartial: () => undefined,
      onFinal: (ev) => {
        setIsListening(false);
        void sendTranscript(ev.text, 'hearing', undefined, ev.confidence);
      },
      onError: () => setIsListening(false),
    });
  };

  const handleLandmarkFrame = (frame: LandmarkFrame) => {
    if (!consentLandmarks) return;
    const now = performance.now();
    const minInterval = lowBandwidth ? 250 : 90;
    if (now - lastLandmarkSentRef.current < minInterval) return;
    lastLandmarkSentRef.current = now;
    void transportRef.current?.send({ kind: 'landmarks', frame, sender: role });
  };

  return (
    <div className="min-h-dvh bg-[#F6F7F9] dark:bg-[#121417] text-slate-900 dark:text-slate-100 flex flex-col">
      <audio ref={remoteAudioRef} autoPlay className="hidden" />

      <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#171B21]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center gap-1 text-xs font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              Leave
            </Link>
            <div>
              <h1 className="text-sm font-extrabold">Room {roomCode}</h1>
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                {connState === 'connected' ? (
                  <Wifi className="w-3 h-3 text-teal-600" />
                ) : (
                  <WifiOff className="w-3 h-3 text-amber-500" />
                )}
                {connState} · {transportMode === 'supabase' ? 'Supabase' : 'Local Room'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRole((r) => (r === 'hearing' ? 'deaf' : 'hearing'))}
              className="min-h-[44px] px-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs font-bold text-blue-700 dark:text-blue-200"
            >
              {role === 'hearing' ? 'Hearing' : 'Deaf (ISL)'}
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-3 grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="space-y-3">
          <SignAvatar
            compact
            glossTokens={activeGloss}
            captionText={roomMessages[roomMessages.length - 1]?.normalizedText}
          />

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#171B21] p-3 space-y-2 text-xs">
            <label className="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer">
              <span className="flex items-center gap-2 font-medium">
                <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
                Share anonymized sign landmarks (never raw video)
              </span>
              <input
                type="checkbox"
                checked={consentLandmarks}
                onChange={(e) => setConsentLandmarks(e.target.checked)}
                className="w-5 h-5 accent-teal-600"
              />
            </label>

            <label className="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer">
              <span className="font-medium">
                Optional PeerJS call audio {lowBandwidth ? '(disabled in low-bandwidth)' : ''}
              </span>
              <input
                type="checkbox"
                disabled={lowBandwidth}
                checked={enablePeerAudio && !lowBandwidth}
                onChange={(e) => setEnablePeerAudio(e.target.checked)}
                className="w-5 h-5 accent-blue-600"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3">
          <TranscriptList
            messages={roomMessages}
            onReplaySign={(m) => setActiveGloss(m.glossTokens)}
            onSpeakMessage={(m) => speakText(m.normalizedText, ttsLang)}
            onDidntUnderstand={() => void sendTranscript('Please repeat', role)}
          />

          <div className="space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendTranscript(typedText, role);
                setTypedText('');
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder="Send message to room..."
                className="flex-1 min-h-[44px] px-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#171B21] text-base"
              />
              <button
                type="submit"
                aria-label="Send"
                className="min-h-[44px] min-w-[44px] px-4 rounded-2xl bg-blue-600 text-white font-bold flex items-center justify-center"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void toggleMic()}
                className={`min-h-[52px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 ${
                  isListening ? 'bg-rose-600 text-white' : 'bg-blue-600 text-white'
                }`}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                {isListening ? 'Stop' : 'Speak'}
              </button>
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="min-h-[52px] rounded-2xl bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <Camera className="w-5 h-5" />
                Sign
              </button>
            </div>
            <Link
              href="/"
              className="min-h-[44px] w-full rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <PhoneOff className="w-4 h-4" />
              End Call
            </Link>
          </div>
        </div>
      </main>

      <SignCameraPanel
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onLandmarkFrame={handleLandmarkFrame}
        onSentenceReady={(glossTokens, sentence, confidence) => {
          void sendTranscript(sentence, 'deaf', glossTokens, confidence);
        }}
      />
    </div>
  );
}
