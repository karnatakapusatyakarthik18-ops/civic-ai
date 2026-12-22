import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Building2,
  ShieldAlert,
  Siren,
  Languages,
  Camera,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
  Film,
  Mic,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';
import { SLIDE_TRANSLATIONS, getDeptShortName } from '../data/i18n';

const SLIDE_DURATION_MS = 6000;
const TICK_MS = 60;

const SLIDE_STYLES = [
  { accent: 'from-blue-700 via-blue-800 to-slate-950', bar: 'bg-blue-400', icon: Sparkles },
  { accent: 'from-indigo-700 via-indigo-900 to-slate-950', bar: 'bg-indigo-400', icon: Building2 },
  { accent: 'from-amber-600 via-amber-800 to-slate-950', bar: 'bg-amber-400', icon: ShieldAlert },
  { accent: 'from-red-700 via-red-900 to-slate-950', bar: 'bg-red-400', icon: Siren },
  { accent: 'from-cyan-700 via-cyan-900 to-slate-950', bar: 'bg-cyan-400', icon: Languages },
  { accent: 'from-emerald-700 via-emerald-900 to-slate-950', bar: 'bg-emerald-400', icon: Camera },
];

export function FeatureIntroPage() {
  const { t, language, currentUser, departments } = useApp();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0); // 0..100 for current slide
  const [playing, setPlaying] = useState(true);

  const slides = SLIDE_TRANSLATIONS[language] || SLIDE_TRANSLATIONS.en;
  const slide = slides[index];
  const style = SLIDE_STYLES[index];
  const isFirst = index === 0;
  const isLast = index === slides.length - 1;

  const getTargetRoute = () => {
    if (!currentUser) return '/citizen';
    if (currentUser.role === 'citizen') return '/citizen';
    if (currentUser.role === 'officer') return `/department/${currentUser.departmentId || 'maud'}`;
    if (currentUser.role === 'super_admin') return '/admin';
    if (currentUser.role === 'emergency_coordinator') return '/emergency';
    return '/citizen';
  };

  const getRoleLabel = () => {
    if (!currentUser || currentUser.role === 'citizen') return t.navCitizen;
    if (currentUser.role === 'officer') {
      const dept = departments.find((d) => d.id === currentUser.departmentId);
      return getDeptShortName(language, dept?.code || 'maud', dept?.shortName);
    }
    if (currentUser.role === 'super_admin') return t.navAdmin;
    if (currentUser.role === 'emergency_coordinator') return t.navEmergency;
    return t.navCitizen;
  };

  const targetRoute = getTargetRoute();

  const goToSlide = (nextIdx) => {
    setIndex(Math.max(0, Math.min(slides.length - 1, nextIdx)));
    setProgress(0);
  };

  const restartReel = () => {
    setIndex(0);
    setProgress(0);
    setPlaying(true);
  };

  // Auto-advance timer like a short video story reel
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setProgress((prev) => {
        const next = prev + (TICK_MS / SLIDE_DURATION_MS) * 100;
        if (next >= 100) {
          if (index < slides.length - 1) {
            setIndex((i) => i + 1);
            return 0;
          }
          setPlaying(false);
          return 100;
        }
        return next;
      });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [playing, index, slides.length]);

  // Keyboard shortcuts: Left/Right to seek, Space to Play/Pause
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') goToSlide(index + 1);
      if (e.key === 'ArrowLeft') goToSlide(index - 1);
      if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [index, slides.length]);

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto py-3 space-y-4">
        {/* Step Progress Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" /> {t.step1Done}
            </span>
            <span className="text-slate-300">→</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B1F3A] text-white">
              <Film className="w-3.5 h-3.5" /> {t.step2Slides} ({index + 1}/{slides.length})
            </span>
            <span className="text-slate-300">→</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
              {t.step3}
            </span>
          </div>
          <button
            onClick={() => navigate(targetRoute)}
            className="text-xs font-semibold text-slate-600 hover:text-[#0B1F3A] hover:underline cursor-pointer"
          >
            {t.skipIntro}
          </button>
        </div>

        {/* Short Video Reel Player Card */}
        <div className="bg-slate-950 rounded-2xl border border-slate-800 shadow-xl overflow-hidden text-white">
          {/* Story Progress Bars (Top) */}
          <div className="px-4 pt-3.5 pb-2 flex items-center gap-1.5 bg-black/30">
            {slides.map((s, i) => {
              const fill = i < index ? 100 : i === index ? progress : 0;
              return (
                <button
                  key={s.step}
                  onClick={() => goToSlide(i)}
                  aria-label={`${t.slideOf} ${i + 1}`}
                  className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden cursor-pointer hover:bg-white/30 transition"
                >
                  <div
                    className={`h-full ${style.bar} transition-[width] duration-75 ease-linear`}
                    style={{ width: `${fill}%` }}
                  />
                </button>
              );
            })}
          </div>

          {/* Video Header Bar */}
          <div className="px-5 pb-3 flex items-center justify-between text-xs bg-black/30 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold bg-white/15 border border-white/20`}>
                <span className={`w-2 h-2 rounded-full ${playing ? 'bg-red-500 animate-pulse' : 'bg-slate-400'}`} />
                {playing ? 'PLAYING' : 'PAUSED'}
              </span>
              <span className="text-white/75 font-semibold">{slide.badge}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-semibold cursor-pointer"
                title="Spacebar to Play/Pause"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>
              <button
                onClick={restartReel}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                title="Restart video slides"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Animated Video Stage */}
          <div key={`${language}-${index}`} className={`bg-gradient-to-br ${style.accent} p-6 sm:p-9 grid md:grid-cols-12 gap-6 items-center min-h-[340px] animate-slide-in`}>
            {/* Left Copy */}
            <div className="md:col-span-7 space-y-4">
              <div className="text-[11px] font-mono uppercase tracking-widest text-white/65">
                {t.slideOf} {slide.step} / 0{slides.length} · 0:0{index * 6}s
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                {slide.title}
              </h1>
              <p className="text-sm text-white/85 leading-relaxed">{slide.subtitle}</p>
              <ul className="space-y-2 pt-1">
                {slide.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-white/90 leading-snug">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Right Animated Motion Visual */}
            <div className="md:col-span-5 flex items-center justify-center">
              <SlideMotionVisual index={index} />
            </div>
          </div>

          {/* Tip Bar */}
          <div className="px-6 py-3 bg-slate-900/90 border-t border-white/10 text-xs text-blue-200 flex flex-wrap items-center justify-between gap-2">
            <span><strong className="text-white">{t.slideTip}</strong> {slide.demoTip}</span>
          </div>

          {/* Bottom Controls */}
          <div className="px-5 py-4 bg-black/50 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => goToSlide(index - 1)}
              disabled={isFirst}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> {t.prevSlide}
            </button>

            <span className="text-xs font-mono text-white/60">
              {index + 1} / {slides.length}
            </span>

            {isLast ? (
              <button
                onClick={() => navigate(targetRoute)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-lg transition cursor-pointer"
              >
                <span>{t.launchLabel} {getRoleLabel()}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => goToSlide(index + 1)}
                className="inline-flex items-center gap-1 px-5 py-2 rounded-lg bg-white text-[#0B1F3A] hover:bg-slate-200 text-xs font-bold transition cursor-pointer"
              >
                <span>{t.nextSlide}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-[11px] text-slate-500">{t.keyboardTip}</p>
      </div>
    </AppShell>
  );
}

function SlideMotionVisual({ index }) {
  if (index === 0) {
    // AI Classification Scan Visual
    return (
      <div className="w-full max-w-[260px] rounded-xl bg-black/35 border border-white/15 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-200">
          <Sparkles className="w-4 h-4 animate-spin" style={{ animationDuration: '4s' }} />
          <span>AI Classifier Active</span>
        </div>
        {[
          { label: 'MA&UD · Drainage', pct: 91, color: 'bg-blue-400' },
          { label: 'Health (Secondary)', pct: 48, color: 'bg-emerald-400' },
          { label: 'Priority: HIGH', pct: 84, color: 'bg-amber-400' },
        ].map((item) => (
          <div key={item.label} className="space-y-1 text-[11px]">
            <div className="flex justify-between text-white/85">
              <span>{item.label}</span>
              <span className="font-mono">{item.pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div className={`h-full ${item.color} animate-pulse rounded-full`} style={{ width: `${item.pct}%` }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (index === 1) {
    // 15 Department Grid Pulse Visual
    return (
      <div className="w-full max-w-[260px] rounded-xl bg-black/35 border border-white/15 p-4 space-y-3">
        <div className="text-xs font-semibold text-indigo-200 flex items-center gap-1.5">
          <Building2 className="w-4 h-4" /> 15 Connected Departments
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: 15 }).map((_, i) => (
            <div
              key={i}
              className="h-8 rounded-md bg-indigo-400/25 border border-indigo-300/30 flex items-center justify-center text-[10px] font-mono text-indigo-100 animate-pulse"
              style={{ animationDelay: `${(i % 5) * 200}ms` }}
            >
              {String(i + 1).padStart(2, '0')}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (index === 2) {
    // 3-Tier SLA Escalation Tower Visual
    return (
      <div className="w-full max-w-[260px] rounded-xl bg-black/35 border border-white/15 p-4 space-y-2.5 text-xs">
        <div className="font-semibold text-amber-200 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4" /> Auto-Escalation Chain
        </div>
        <div className="p-2 rounded-lg bg-red-600/35 border border-red-400/50 font-bold text-white animate-pulse">
          L2 · Apex Authority (Collector / SP)
        </div>
        <div className="text-center text-amber-300 text-[10px] font-bold">↑ SLA Breach Auto-Redirect</div>
        <div className="p-2 rounded-lg bg-amber-500/25 border border-amber-300/40 font-semibold text-amber-100">
          L1 · Supervisor / Domain Head
        </div>
        <div className="text-center text-amber-300 text-[10px] font-bold">↑ SLA Breach Auto-Redirect</div>
        <div className="p-2 rounded-lg bg-white/10 border border-white/20 text-white/85">
          L0 · Field Officer
        </div>
      </div>
    );
  }

  if (index === 3) {
    // Emergency Radar Ping Visual
    return (
      <div className="relative w-44 h-44 flex items-center justify-center">
        <span className="absolute w-20 h-20 rounded-full bg-red-500/40 animate-radar" />
        <span className="absolute w-20 h-20 rounded-full bg-red-500/30 animate-radar" style={{ animationDelay: '0.8s' }} />
        <div className="relative z-10 w-20 h-20 rounded-full bg-red-600 border-2 border-white/80 flex flex-col items-center justify-center shadow-xl">
          <Siren className="w-7 h-7 text-white" />
          <span className="text-[9px] font-extrabold mt-0.5 tracking-wider">112 OPS</span>
        </div>
      </div>
    );
  }

  if (index === 4) {
    // Voice Waveform + Language Pills Visual
    return (
      <div className="w-full max-w-[260px] rounded-xl bg-black/35 border border-white/15 p-5 flex flex-col items-center gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
          <Mic className="w-4 h-4" /> Voice + Multilingual
        </div>
        <div className="flex items-end gap-1.5 h-14">
          {[40, 75, 55, 100, 65, 90, 45, 80, 50].map((h, i) => (
            <span
              key={i}
              className="w-2.5 rounded-full bg-cyan-400 animate-wave-bar"
              style={{ height: `${h}%`, animationDelay: `${i * 110}ms` }}
            />
          ))}
        </div>
        <div className="flex gap-1.5 text-[11px] font-bold">
          <span className="px-2.5 py-1 rounded bg-white/15 border border-white/25">తెలుగు</span>
          <span className="px-2.5 py-1 rounded bg-white/15 border border-white/25">हिन्दी</span>
          <span className="px-2.5 py-1 rounded bg-white/15 border border-white/25">EN</span>
        </div>
      </div>
    );
  }

  // Slide 6: Verified Completion Photo Visual
  return (
    <div className="w-full max-w-[260px] rounded-xl bg-black/35 border border-emerald-400/40 p-5 flex flex-col items-center text-center gap-3">
      <div className="w-16 h-16 rounded-full bg-emerald-500/25 border-2 border-emerald-400 flex items-center justify-center animate-pulse">
        <CheckCircle2 className="w-9 h-9 text-emerald-300" />
      </div>
      <div className="text-sm font-bold text-white">Verified With Proof</div>
      <div className="text-xs text-emerald-200">Before / After Photos · 5★ Citizen Rating</div>
    </div>
  );
}
