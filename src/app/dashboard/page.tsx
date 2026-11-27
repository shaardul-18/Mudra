'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BarChart3, ShieldCheck, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { db } from '@/lib/db/dexie';

interface DashboardMetrics {
  totalConversations: number;
  totalMessages: number;
  avgTurns: number;
  top1AccuracyPct: number;
  correctionRatePct: number;
  dailySeries: Array<{ day: string; conversations: number; corrections: number }>;
  languageSeries: Array<{ lang: string; count: number }>;
  offlineVsOnline: Array<{ name: string; value: number }>;
  mostCorrectedSigns: Array<{ sign: string; count: number }>;
  topPhrases: Array<{ phrase: string; count: number }>;
  isDemoData: boolean;
}

const DEMO_METRICS: DashboardMetrics = {
  totalConversations: 28,
  totalMessages: 146,
  avgTurns: 5.2,
  top1AccuracyPct: 87,
  correctionRatePct: 13,
  dailySeries: [
    { day: 'Mon', conversations: 4, corrections: 2 },
    { day: 'Tue', conversations: 6, corrections: 3 },
    { day: 'Wed', conversations: 5, corrections: 1 },
    { day: 'Thu', conversations: 7, corrections: 3 },
    { day: 'Fri', conversations: 6, corrections: 2 },
  ],
  languageSeries: [
    { lang: 'hi-IN', count: 62 },
    { lang: 'en-IN', count: 54 },
    { lang: 'mr-IN', count: 16 },
    { lang: 'ta-IN', count: 14 },
  ],
  offlineVsOnline: [
    { name: 'Online', value: 94 },
    { name: 'Offline', value: 52 },
  ],
  mostCorrectedSigns: [
    { sign: 'MEDICINE', count: 5 },
    { sign: 'FEVER', count: 4 },
    { sign: 'DOCTOR', count: 2 },
  ],
  topPhrases: [
    { phrase: 'Where is your pain?', count: 19 },
    { phrase: 'I need a doctor', count: 15 },
    { phrase: 'Please wait', count: 11 },
  ],
  isDemoData: true,
};

const PIE_COLORS = ['#3730A3', '#10B981'];

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);

  useEffect(() => {
    async function load() {
      if (!db) {
        setMetrics(DEMO_METRICS);
        return;
      }
      const [convs, msgs, reports, events] = await Promise.all([
        db.conversations.toArray(),
        db.messages.toArray(),
        db.reports.toArray(),
        db.analyticsEvents.toArray(),
      ]);

      if (convs.length === 0 && msgs.length === 0) {
        setMetrics(DEMO_METRICS);
        return;
      }

      const correctedCount = msgs.filter((m) => m.wasCorrected).length + reports.length;
      const totalMsgs = Math.max(1, msgs.length);
      const correctionRatePct = Math.min(100, Math.round((correctedCount / totalMsgs) * 100));

      const langMap = new Map<string, number>();
      const phraseMap = new Map<string, number>();
      for (const m of msgs) {
        langMap.set(m.language, (langMap.get(m.language) ?? 0) + 1);
        const key = m.normalizedText.slice(0, 32);
        phraseMap.set(key, (phraseMap.get(key) ?? 0) + 1);
      }

      const dayMap = new Map<string, { conversations: number; corrections: number }>();
      for (const c of convs) {
        const d = new Date(c.createdAt).toLocaleDateString(undefined, { weekday: 'short' });
        const cur = dayMap.get(d) ?? { conversations: 0, corrections: 0 };
        cur.conversations += 1;
        dayMap.set(d, cur);
      }
      for (const r of reports) {
        const d = new Date(r.createdAt).toLocaleDateString(undefined, { weekday: 'short' });
        const cur = dayMap.get(d) ?? { conversations: 0, corrections: 0 };
        cur.corrections += 1;
        dayMap.set(d, cur);
      }

      const offlineCount = events.filter((e) => e.isOffline).length;
      const onlineCount = Math.max(1, events.length - offlineCount);

      const corrSignMap = new Map<string, number>();
      for (const r of reports) {
        const key = r.output.split(' ')[0] || 'UNKNOWN';
        corrSignMap.set(key, (corrSignMap.get(key) ?? 0) + 1);
      }

      setMetrics({
        totalConversations: convs.length,
        totalMessages: msgs.length,
        avgTurns: Number((msgs.length / Math.max(1, convs.length)).toFixed(1)),
        top1AccuracyPct: Math.max(0, 100 - correctionRatePct),
        correctionRatePct,
        dailySeries: Array.from(dayMap.entries()).map(([day, v]) => ({ day, ...v })),
        languageSeries: Array.from(langMap.entries()).map(([lang, count]) => ({ lang, count })),
        offlineVsOnline: [
          { name: 'Online', value: onlineCount },
          { name: 'Offline', value: offlineCount },
        ],
        mostCorrectedSigns: Array.from(corrSignMap.entries())
          .map(([sign, count]) => ({ sign, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5),
        topPhrases: Array.from(phraseMap.entries())
          .map(([phrase, count]) => ({ phrase, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5),
        isDemoData: false,
      });
    }

    void load();
  }, []);

  if (!metrics) return null;

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-10">
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <Link
            href="/"
            className="min-h-[48px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center gap-1.5 text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <h1 className="text-base font-bold flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            Mudra Analytics
          </h1>
          {metrics.isDemoData ? (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Demo data
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
              Live IndexedDB
            </span>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-3 pt-3 space-y-4">
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          Privacy-first telemetry: zero raw audio, zero camera video, and zero personal identifiers are stored.
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Conversations', value: String(metrics.totalConversations) },
            { label: 'Top-1 Accuracy', value: `${metrics.top1AccuracyPct}%` },
            { label: 'Correction Rate', value: `${metrics.correctionRatePct}%` },
            { label: 'Avg Turns / Conv', value: String(metrics.avgTurns) },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
            >
              <p className="text-[11px] font-semibold text-slate-500">{kpi.label}</p>
              <p className="text-2xl font-extrabold text-indigo-700 dark:text-indigo-300 mt-0.5">
                {kpi.value}
              </p>
            </div>
          ))}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
            <h2 className="text-sm font-bold mb-2">Conversations &amp; Corrections Over Time</h2>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="day" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="conversations" fill="#3730A3" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="corrections" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
            <h2 className="text-sm font-bold mb-2">Language Usage</h2>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.languageSeries}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="lang" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
            <h2 className="text-sm font-bold mb-2">Online vs Offline</h2>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={metrics.offlineVsOnline} dataKey="value" nameKey="name" outerRadius={62} label>
                    {metrics.offlineVsOnline.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
            <h2 className="text-sm font-bold">Most-Corrected Signs</h2>
            {metrics.mostCorrectedSigns.length === 0 ? (
              <p className="text-xs text-slate-500">No corrections recorded yet.</p>
            ) : (
              metrics.mostCorrectedSigns.map((s) => (
                <div key={s.sign} className="flex justify-between text-xs font-medium">
                  <span className="font-mono">{s.sign}</span>
                  <span className="font-bold">{s.count}</span>
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
            <h2 className="text-sm font-bold">Top Phrases</h2>
            {metrics.topPhrases.map((p) => (
              <div key={p.phrase} className="flex justify-between text-xs gap-2">
                <span className="truncate">{p.phrase}</span>
                <span className="font-bold shrink-0">{p.count}</span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
