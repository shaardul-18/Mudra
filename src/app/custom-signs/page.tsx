'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Camera, CheckCircle2, Plus, Sparkles, ThumbsUp, Trash2 } from 'lucide-react';
import { db, type CustomSignRecord } from '@/lib/db/dexie';
import { LazyMediaPipePipeline } from '@/lib/vision/mediapipe';
import { buildProceduralHand } from '@/lib/avatar/fingerspeller';
import type { LandmarkFrame } from '@/types';

const COMMUNITY_PREVIEW = [
  { id: 'comm-1', gloss: 'PHARMACY', pack: 'isl', upvotes: 42, approved: true },
  { id: 'comm-2', gloss: 'UPI-PAY', pack: 'isl', upvotes: 31, approved: true },
  { id: 'comm-3', gloss: 'X-RAY', pack: 'isl', upvotes: 14, approved: false },
];

export default function CustomSignsPage() {
  const [label, setLabel] = useState('');
  const [reps, setReps] = useState<LandmarkFrame[][]>([]);
  const [savedSigns, setSavedSigns] = useState<CustomSignRecord[]>([]);
  const [recordingRep, setRecordingRep] = useState(false);
  const [camStatus, setCamStatus] = useState<string>('Ready to record 3 repetitions');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pipelineRef = useRef<LazyMediaPipePipeline | null>(null);

  const loadCustomSigns = useCallback(async () => {
    if (!db) return;
    const rows = await db.customSigns.orderBy('createdAt').reverse().toArray();
    setSavedSigns(rows);
  }, []);

  useEffect(() => {
    void loadCustomSigns();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      pipelineRef.current?.dispose();
    };
  }, [loadCustomSigns]);

  const startCameraIfNeeded = async (): Promise<boolean> => {
    if (streamRef.current && pipelineRef.current) return true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 360 }, height: { ideal: 270 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const pipeline = new LazyMediaPipePipeline();
      const res = await pipeline.init();
      if (!res.ok) return false;
      pipelineRef.current = pipeline;
      return true;
    } catch {
      return false;
    }
  };

  const recordOneRepetition = async () => {
    if (reps.length >= 3 || recordingRep) return;
    setRecordingRep(true);
    setCamStatus(`Capturing repetition ${reps.length + 1}/3...`);

    const camReady = await startCameraIfNeeded();
    if (!camReady || !videoRef.current || !pipelineRef.current) {
      // Fallback synthetic repetition when offline/no-camera so workflow can still be demonstrated
      const syntheticHand = buildProceduralHand(
        [0.8, 0.2 + reps.length * 0.05, 0.9, 0.2, 0.9],
        [0.55, 0.48]
      );
      setReps((prev) => [...prev, [{ t: 0, hands: [syntheticHand] }]]);
      setRecordingRep(false);
      setCamStatus('Captured demo template repetition (camera/model offline)');
      return;
    }

    const frames: LandmarkFrame[] = [];
    const started = performance.now();
    const capture = () => {
      const now = performance.now();
      if (videoRef.current && pipelineRef.current) {
        const res = pipelineRef.current.detectFrame(videoRef.current, now, { downscaled: true });
        if (res && res.frame.hands.length > 0) {
          frames.push(res.frame);
        }
      }
      if (now - started < 700) {
        requestAnimationFrame(capture);
      } else {
        if (frames.length === 0) {
          setCamStatus('No hand seen in frame — center hand and try rep again');
        } else {
          setReps((prev) => [...prev, frames]);
          setCamStatus(`Captured rep ${reps.length + 1}/3 (${frames.length} frames)`);
        }
        setRecordingRep(false);
      }
    };
    requestAnimationFrame(capture);
  };

  const handleSaveSign = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = label.trim().toUpperCase();
    if (!clean || reps.length < 3 || !db) return;

    await db.customSigns.put({
      id: `custom-${Date.now()}`,
      label: label.trim(),
      gloss: clean,
      packId: 'isl',
      templates: reps,
      createdAt: Date.now(),
    });

    setLabel('');
    setReps([]);
    setCamStatus(`Saved "${clean}" — immediately active in Sign Camera recognizer!`);
    await loadCustomSigns();
  };

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-8">
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <Link
            href="/"
            className="min-h-[48px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center gap-1.5 text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <h1 className="text-base font-bold">Custom Signs (3-Rep Trainer)</h1>
          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            {savedSigns.length} saved
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-3 pt-3 space-y-4">
        <form
          onSubmit={(e) => void handleSaveSign(e)}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3"
        >
          <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-[16/9] max-h-[200px] flex items-center justify-center">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover -scale-x-100" />
            <span className="absolute bottom-2 left-2 right-2 text-center text-xs font-semibold bg-slate-950/75 text-white py-1 px-2 rounded-lg">
              {camStatus}
            </span>
          </div>

          <label className="block">
            <span className="block text-xs font-semibold mb-1">Sign label (e.g. WARD-3, X-RAY)</span>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Enter custom sign name..."
              required
              className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void recordOneRepetition()}
              disabled={reps.length >= 3 || recordingRep}
              className="min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Camera className="w-4 h-4" />
              Record Rep ({reps.length}/3)
            </button>
            <button
              type="submit"
              disabled={reps.length < 3 || !label.trim()}
              className="min-h-[48px] rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
              Save to Recognizer
            </button>
          </div>
        </form>

        {/* Local Custom Signs */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold">Your Local Custom Signs</h2>
          {savedSigns.length === 0 ? (
            <p className="text-xs text-slate-500">No custom signs recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {savedSigns.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-bold">{s.gloss}</p>
                    <p className="text-[11px] text-slate-500">
                      {s.templates.length} reps · Active in KNNRecognizer
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await db?.customSigns.delete(s.id);
                      await loadCustomSigns();
                    }}
                    aria-label="Delete custom sign"
                    className="min-h-[48px] min-w-[48px] rounded-xl text-rose-600 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Community Library Schema Preview */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Community Library (Supabase Schema Preview)
          </h2>
          <div className="space-y-2">
            {COMMUNITY_PREVIEW.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold">{item.gloss}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                      item.approved
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                    }`}
                  >
                    {item.approved && <CheckCircle2 className="w-3 h-3" />}
                    {item.approved ? 'Moderator approved' : 'Pending review'}
                  </span>
                </div>
                <span className="flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                  <ThumbsUp className="w-3.5 h-3.5" />
                  {item.upvotes}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
