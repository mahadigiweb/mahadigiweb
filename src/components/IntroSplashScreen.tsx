import React, { useEffect, useRef, useState } from 'react';
import { Lang } from '../data/digiwebStore';

interface IntroSplashScreenProps {
  lang: Lang;
  onComplete: () => void;
}

type IntroPhase = 'loading' | 'welcome' | 'exiting';

const LOADING_DURATION_MS = 2000;
const WELCOME_DURATION_MS = 1750;
const EXIT_DURATION_MS = 550;

export const IntroSplashScreen: React.FC<IntroSplashScreenProps> = ({
  lang,
  onComplete,
}) => {
  const isMr = lang === 'mr';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [phase, setPhase] = useState<IntroPhase>('loading');
  const [progress, setProgress] = useState(0);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setPhase('exiting');
    window.setTimeout(() => {
      onCompleteRef.current();
    }, EXIT_DURATION_MS);
  };

  // Phase timer & smooth 0% -> 100% progress animation
  useEffect(() => {
    const startTime = performance.now();
    let progressRaf = 0;

    const tickProgress = (now: number) => {
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / LOADING_DURATION_MS);
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      setProgress(Math.round(eased * 100));
      if (ratio < 1) {
        progressRaf = requestAnimationFrame(tickProgress);
      }
    };
    progressRaf = requestAnimationFrame(tickProgress);

    const welcomeTimer = window.setTimeout(() => {
      if (completedRef.current) return;
      setProgress(100);
      setPhase('welcome');
    }, LOADING_DURATION_MS);

    const exitTimer = window.setTimeout(() => {
      if (completedRef.current) return;
      completedRef.current = true;
      setPhase('exiting');
    }, LOADING_DURATION_MS + WELCOME_DURATION_MS);

    const doneTimer = window.setTimeout(() => {
      onCompleteRef.current();
    }, LOADING_DURATION_MS + WELCOME_DURATION_MS + EXIT_DURATION_MS);

    return () => {
      cancelAnimationFrame(progressRaf);
      window.clearTimeout(welcomeTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  // Exact 3D Wireframe Icosahedron + Constellation Mesh Canvas from Next-Gen 3D HTML
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const phi = (1 + Math.sqrt(5)) / 2;
    const icoVertices: [number, number, number][] = [
      [-1, phi, 0],
      [1, phi, 0],
      [-1, -phi, 0],
      [1, -phi, 0],
      [0, -1, phi],
      [0, 1, phi],
      [0, -1, -phi],
      [0, 1, -phi],
      [phi, 0, -1],
      [phi, 0, 1],
      [-phi, 0, -1],
      [-phi, 0, 1],
    ];

    let w = window.innerWidth;
    let h = window.innerHeight;
    let mouseX = 0;
    let mouseY = 0;
    let angle = 0;
    let rafId = 0;
    let nodes: { x: number; y: number; vx: number; vy: number }[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const n = Math.min(72, Math.floor((w * h) / 17000));
      nodes = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.55,
        vy: (Math.random() - 0.5) * 0.55,
      }));
    };

    const handlePointerMove = (e: PointerEvent) => {
      mouseX = (e.clientX / (w || 1) - 0.5) * 2;
      mouseY = (e.clientY / (h || 1) - 0.5) * 2;
    };

    const project3D = (
      v: [number, number, number],
      rotX: number,
      rotY: number,
      scale: number,
      cx: number,
      cy: number
    ): [number, number] => {
      const [x, y, z] = v;
      const x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
      const z1 = x * Math.sin(rotY) + z * Math.cos(rotY);
      const y2 = y * Math.cos(rotX) - z1 * Math.sin(rotX);
      const z2 = y * Math.sin(rotX) + z1 * Math.cos(rotX);
      const fov = 4.2 / (4.2 + z2);
      return [cx + x1 * scale * fov, cy + y2 * scale * fov];
    };

    const render = () => {
      ctx.clearRect(0, 0, w, h);
      angle += 0.009;

      // Constellation mesh
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;
        ctx.fillStyle = 'rgba(0, 240, 255, 0.58)';
        ctx.fillRect(a.x - 1, a.y - 1, 2.2, 2.2);

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 125) {
            ctx.strokeStyle = `rgba(56, 189, 248, ${0.15 * (1 - d / 125)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Centered rotating 3D Icosahedron hologram behind loader/welcome
      const cx = w * 0.5 + mouseX * 22;
      const cy = h * 0.5 + mouseY * 18;
      const scale = Math.min(w, h) * 0.22;
      const pts = icoVertices.map((v) =>
        project3D(v, angle * 0.7 + mouseY * 0.45, angle + mouseX * 0.55, scale, cx, cy)
      );

      ctx.strokeStyle = 'rgba(0, 240, 255, 0.30)';
      ctx.lineWidth = 1.25;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dist3d = Math.hypot(
            icoVertices[i][0] - icoVertices[j][0],
            icoVertices[i][1] - icoVertices[j][1],
            icoVertices[i][2] - icoVertices[j][2]
          );
          if (dist3d < 2.1) {
            ctx.beginPath();
            ctx.moveTo(pts[i][0], pts[i][1]);
            ctx.lineTo(pts[j][0], pts[j][1]);
            ctx.stroke();
          }
        }
      }

      // Glowing vertices
      for (let i = 0; i < pts.length; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 179, 71, 0.75)' : 'rgba(0, 240, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(pts[i][0], pts[i][1], 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('resize', resize);
    resize();
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={phase === 'loading' ? 'Loading MahaDigiWeb Solutions' : 'Welcome to MahaDigiWeb Solutions'}
      className={`fixed inset-0 z-[100] bg-[#020617] text-white overflow-hidden flex items-center justify-center transition-opacity duration-500 ${
        phase === 'exiting' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Ambient Volumetric Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-[120px] -left-[120px] w-[420px] h-[420px] rounded-full bg-[#0284c7] opacity-35 blur-[110px] animate-intro-orb-1"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-[120px] -right-[100px] w-[380px] h-[380px] rounded-full bg-[#7c3aed] opacity-35 blur-[110px] animate-intro-orb-2"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[45%] left-[55%] w-[260px] h-[260px] rounded-full bg-[#ea580c] opacity-20 blur-[110px] animate-intro-orb-3"
      />

      {/* Full-screen 3D Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 w-full h-full"
      />

      {/* Centered Stage: Only Loading -> Welcome to MahaDigiWeb Solutions */}
      <div className="relative z-10 px-6 text-center max-w-3xl mx-auto">
        {phase === 'loading' ? (
          <div className="flex flex-col items-center gap-5">
            {/* Glowing Loader Ring */}
            <div className="relative w-20 h-20 flex items-center justify-center">
              <div className="w-20 h-20 rounded-full border-2 border-cyan-400/20" />
              <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#00f0ff] border-r-[#8b5cf6] animate-intro-spin shadow-[0_0_24px_rgba(0,240,255,0.45)]" />
              <span className="absolute font-num text-sm font-bold text-cyan-200 tracking-wide">
                {progress}%
              </span>
            </div>

            {/* Minimal Progress Bar */}
            <div className="w-56 sm:w-72 h-1.5 rounded-full bg-white/10 overflow-hidden backdrop-blur-xs border border-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] via-[#8b5cf6] to-[#ffb347] shadow-[0_0_16px_rgba(0,240,255,0.65)] transition-[width] duration-75"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="text-xs sm:text-sm font-medium tracking-[0.22em] uppercase text-cyan-200/90">
              {isMr ? 'लोडिंग...' : 'Loading...'}
            </p>
          </div>
        ) : (
          <div className="animate-intro-welcome space-y-2.5">
            <p className="text-sm sm:text-lg font-medium tracking-[0.28em] uppercase text-cyan-300/90 font-en">
              Welcome to
            </p>
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.08] font-en bg-gradient-to-r from-[#00f0ff] via-[#a78bfa] via-55% to-[#ffb347] bg-clip-text text-transparent drop-shadow-[0_0_28px_rgba(0,240,255,0.3)]">
              MahaDigiWeb
              <span className="block bg-gradient-to-r from-[#ff7a18] to-[#ffb347] bg-clip-text text-transparent">
                Solutions
              </span>
            </h1>
            <div className="mx-auto mt-4 w-28 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent opacity-80" />
          </div>
        )}
      </div>

      {/* Subtle Skip Button */}
      <button
        type="button"
        onClick={finishIntro}
        className="fixed bottom-5 right-5 z-20 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-medium text-slate-200 tracking-wide transition-colors cursor-pointer backdrop-blur-xs"
      >
        {isMr ? 'पुढे जा →' : 'Skip →'}
      </button>
    </div>
  );
};
