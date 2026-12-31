import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HarshaScene } from './HarshaScene';
import { FrameSequenceCanvas } from './FrameSequenceCanvas';
import { AudioEngine } from './AudioEngine';
import { getWhatsAppUrl } from './config';

gsap.registerPlugin(ScrollTrigger);

export default function HarshaExperience() {
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HarshaScene | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const lastStopRef = useRef<number>(0);

  const [loadPct, setLoadPct] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [floorLabel, setFloorLabel] = useState('G');
  const [progress, setProgress] = useState(0);
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    const container = canvasWrapRef.current;
    if (!container) return;

    const scene = new HarshaScene(container);
    sceneRef.current = scene;

    const frameSeq = new FrameSequenceCanvas(container, 240, (available) => {
      if (available) scene.setPaused(true);
    });

    const audio = new AudioEngine();
    audioRef.current = audio;

    // Real floor-by-floor loading sequence
    let pct = 0;
    const loadTimer = window.setInterval(() => {
      pct = Math.min(100, pct + 4);
      setLoadPct(pct);
      scene.setLoadProgress(pct / 100);
      if (pct >= 100) {
        window.clearInterval(loadTimer);
        window.setTimeout(() => setLoaded(true), 250);
      }
    }, 35);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lenis = reducedMotion
      ? null
      : new Lenis({
          duration: 1.25,
          smoothWheel: true,
        });

    if (lenis) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    }

    const trigger = ScrollTrigger.create({
      trigger: scrollWrapRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: reducedMotion ? false : 0.6,
      onUpdate: (self) => {
        const p = self.progress;
        setProgress(p);
        scene.setScrollProgress(p);
        frameSeq.setProgress(p);

        const floorNum = Math.round(p * 30);
        setFloorLabel(floorNum === 0 ? 'G' : String(floorNum));

        const stopIdx = Math.min(4, Math.floor(p * 5));
        if (stopIdx !== lastStopRef.current) {
          lastStopRef.current = stopIdx;
          audio.playStopTone();
        }
      },
    });

    const onVisibility = () => {
      const hidden = document.hidden;
      scene.setPaused(hidden);
      audio.setPaused(hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(loadTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      trigger.kill();
      if (lenis) lenis.destroy();
      frameSeq.dispose();
      scene.dispose();
      audio.dispose();
    };
  }, []);

  const handleToggleSound = () => {
    if (!audioRef.current) return;
    const next = audioRef.current.toggle();
    setSoundOn(next);
  };

  return (
    <div
      className="relative min-h-screen bg-[#0B0B0C] text-[#F2F0EB] selection:bg-[#D7261E] selection:text-[#F2F0EB]"
      style={{ fontFamily: '"Inter", sans-serif' }}
    >
      {/* Loading Overlay */}
      {!loaded && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-[#0B0B0C] p-8 md:p-14 transition-opacity duration-500">
          <div className="flex items-end justify-between border-t border-[#8A8F98]/25 pt-5">
            <span className="text-xs uppercase tracking-[0.25em] text-[#8A8F98]">
              Rohith Residences
            </span>
            <span
              className="text-4xl md:text-6xl font-semibold tracking-tight text-[#F2F0EB]"
              style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
            >
              {loadPct}%
            </span>
          </div>
        </div>
      )}

      {/* Fixed 3D Canvas */}
      <div
        ref={canvasWrapRef}
        className="fixed inset-0 z-0 h-screen w-screen pointer-events-none"
      />

      {/* Soft Vignette & Subtle Film Grain */}
      <div
        className="fixed inset-0 z-10 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, transparent 48%, rgba(11,11,12,0.78) 100%)',
        }}
      />

      {/* Persistent Top Bar */}
      <header className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-6 py-5 md:px-12">
        <span
          className="text-lg tracking-[0.18em] uppercase text-[#F2F0EB]"
          style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
        >
          Rohith Residences
        </span>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleToggleSound}
            aria-pressed={soundOn}
            className="text-xs uppercase tracking-[0.2em] text-[#8A8F98] hover:text-[#F2F0EB] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D7261E] px-2 py-1 transition-colors"
          >
            {soundOn ? 'Sound: On' : 'Sound: Off'}
          </button>

          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-[#D7261E] text-[#F2F0EB] text-xs font-medium uppercase tracking-[0.16em] px-4 py-2.5 transition-transform active:scale-[0.97] hover:bg-[#b91f18] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F2F0EB]"
          >
            Book a site visit
          </a>
        </div>
      </header>

      {/* Thin Red Floor Progress Line (G to 30) */}
      <aside
        aria-label="Floor progress"
        className="fixed right-5 md:right-10 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-3"
      >
        <span
          className="text-xs font-semibold tracking-widest text-[#F2F0EB]"
          style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
        >
          {floorLabel}
        </span>
        <div className="relative h-40 w-[2px] bg-[#8A8F98]/25">
          <div
            className="absolute bottom-0 left-0 w-full bg-[#D7261E] transition-all duration-150"
            style={{ height: `${Math.max(4, progress * 100)}%` }}
          />
        </div>
        <span className="text-[10px] tracking-widest text-[#8A8F98]">30</span>
      </aside>

      {/* Scroll Storytelling Container (5 Stops) */}
      <main ref={scrollWrapRef} className="relative z-10">
        {/* Stop 1: The Arrival */}
        <section className="min-h-screen flex items-end px-6 pb-20 md:px-16 md:pb-24">
          <div className="max-w-2xl">
            <h1
              className="text-5xl sm:text-6xl md:text-8xl font-semibold uppercase leading-[0.94] tracking-tight text-[#F2F0EB]"
              style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
            >
              Illu ante godalu kaadu. Oka jeevitham.
            </h1>
            <p className="mt-5 text-base md:text-lg text-[#8A8F98] max-w-md">
              Homes in Hyderabad. Come and see before you decide.
            </p>
          </div>
        </section>

        {/* Stop 2: The Podium */}
        <section className="min-h-screen flex items-center px-6 md:px-16">
          <div className="max-w-sm">
            <p className="text-xs uppercase tracking-[0.25em] text-[#D7261E] mb-2">
              The Podium
            </p>
            <p
              className="text-3xl md:text-5xl font-medium uppercase leading-[1.05] text-[#F2F0EB]"
              style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
            >
              No big promises. No hidden corners. Just concrete, light and a clear plan.
            </p>
          </div>
        </section>

        {/* Stop 3: Middle Floors */}
        <section className="min-h-screen flex items-center px-6 md:px-16">
          <div className="max-w-sm space-y-6">
            <p className="text-xs uppercase tracking-[0.25em] text-[#D7261E]">
              Middle Floors
            </p>
            <div className="space-y-4 border-l-2 border-[#D7261E] pl-5">
              <p className="text-base md:text-lg text-[#F2F0EB]">
                2 BHK. Room to begin. A home that is easy to run.
              </p>
              <p className="text-base md:text-lg text-[#F2F0EB]">
                3 BHK. Room to grow. Space for children, parents and work.
              </p>
              <p className="text-base md:text-lg text-[#F2F0EB]">
                Sky Homes. Top floors. More sky, more quiet.
              </p>
            </div>
            <div className="space-y-2 text-xs md:text-sm text-[#8A8F98]">
              <p>1. Book a site visit. 2. Walk the site with our team. 3. See the plan and price in writing.</p>
              <p className="text-[#F2F0EB]">10 AM to 6 PM. Every day.</p>
            </div>
          </div>
        </section>

        {/* Stop 4: Sky Floors */}
        <section className="min-h-screen flex items-center px-6 md:px-16">
          <div className="max-w-sm">
            <p className="text-xs uppercase tracking-[0.25em] text-[#D7261E] mb-2">
              Sky Floors
            </p>
            <h2
              className="text-4xl md:text-6xl font-semibold uppercase leading-none text-[#F2F0EB]"
              style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
            >
              Every home starts as a line.
            </h2>
          </div>
        </section>

        {/* Stop 5: The Crown */}
        <section className="min-h-screen flex flex-col justify-end px-6 pb-16 md:px-16 md:pb-20">
          <div className="max-w-sm">
            <p className="text-xs uppercase tracking-[0.25em] text-[#D7261E] mb-2">
              The Crown
            </p>
            <h2
              className="text-5xl md:text-7xl font-semibold uppercase leading-none text-[#F2F0EB]"
              style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
            >
              Come home.
            </h2>
            <div className="mt-8">
              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block bg-[#D7261E] text-[#F2F0EB] text-sm font-medium uppercase tracking-[0.18em] px-7 py-4 transition-transform active:scale-[0.97] hover:bg-[#b91f18] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F2F0EB]"
              >
                Book a site visit
              </a>
            </div>
          </div>

          <footer className="mt-16 border-t border-[#8A8F98]/20 pt-6 text-xs text-[#8A8F98]">
            Rohith Residences, Hyderabad. Concept website.
          </footer>
        </section>
      </main>
    </div>
  );
}
