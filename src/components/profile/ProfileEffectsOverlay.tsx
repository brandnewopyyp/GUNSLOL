import { useEffect, useRef, useState } from 'react';
import { isSafeExternalUrl } from '../../lib/constants';
import { EffectsConfig } from '../../types/void';

export function ProfileEffectsOverlay({
  effects,
  accentColor,
  contained = false,
}: {
  effects: EffectsConfig;
  accentColor: string;
  contained?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: -100, y: -100, active: false });
  const [customPointer, setCustomPointer] = useState<{ x: number; y: number; visible: boolean }>({
    x: -100,
    y: -100,
    visible: false,
  });

  const hasCustomCursor =
    !effects.reduceMotion &&
    effects.cursorEffect === 'custom' &&
    Boolean(effects.customCursorUrl && isSafeExternalUrl(effects.customCursorUrl));

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (effects.reduceMotion || prefersReduced) return;
    if (effects.particleEffect === 'none' && effects.cursorEffect === 'none') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const resize = () => {
      const parent = canvas.parentElement;
      canvas.width = contained && parent ? parent.clientWidth : window.innerWidth;
      canvas.height = contained && parent ? parent.clientHeight : window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = effects.particleEffect === 'rain' ? 76 : effects.particleEffect === 'none' ? 0 : 48;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: effects.particleEffect === 'stars' ? Math.random() * 1.8 + 0.6 : Math.random() * 2.2 + 0.8,
      vx: effects.particleEffect === 'rain' ? -0.6 : (Math.random() - 0.5) * 0.45,
      vy:
        effects.particleEffect === 'rain'
          ? 4.4 + Math.random() * 2.6
          : effects.particleEffect === 'snow'
          ? 0.7 + Math.random() * 1.1
          : effects.particleEffect === 'stars'
          ? 0.25 + Math.random() * 0.45
          : (Math.random() - 0.5) * 0.45,
      alpha: 0.22 + Math.random() * 0.65,
    }));

    const trail: Array<{ x: number; y: number; vx: number; vy: number; life: number }> = [];

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      pointerRef.current = { x, y, active: true };

      if (hasCustomCursor) {
        setCustomPointer({ x, y, visible: true });
      }

      if (effects.cursorEffect !== 'none') {
        trail.push({
          x,
          y,
          vx: effects.cursorEffect === 'spark' ? (Math.random() - 0.5) * 1.8 : 0,
          vy: effects.cursorEffect === 'spark' ? (Math.random() - 0.5) * 1.8 : 0,
          life: 1,
        });
        if (trail.length > 26) trail.shift();
      }
    };

    const onLeave = () => {
      if (hasCustomCursor) {
        setCustomPointer((prev) => ({ ...prev, visible: false }));
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseleave', onLeave);

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > canvas.height + 10) p.y = -10;
        if (p.y < -10) p.y = canvas.height + 10;
        if (p.x > canvas.width + 10) p.x = -10;
        if (p.x < -10) p.x = canvas.width + 10;

        ctx.globalAlpha = p.alpha;
        if (effects.particleEffect === 'rain') {
          ctx.strokeStyle = accentColor || '#9B87F5';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 1.5, p.y + 11);
          ctx.stroke();
        } else if (effects.particleEffect === 'sparkles') {
          ctx.fillStyle = accentColor || '#9B87F5';
          ctx.fillRect(p.x, p.y, p.r * 1.4, p.r * 1.4);
        } else {
          ctx.fillStyle = '#F5F5F7';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (effects.cursorEffect !== 'none' && trail.length > 0) {
        for (let i = trail.length - 1; i >= 0; i -= 1) {
          const t = trail[i];
          t.x += t.vx;
          t.y += t.vy;
          t.life -= 0.045;
          if (t.life <= 0) {
            trail.splice(i, 1);
            continue;
          }
          ctx.globalAlpha = t.life * 0.6;
          ctx.strokeStyle = accentColor || '#9B87F5';
          ctx.fillStyle = accentColor || '#9B87F5';
          if (effects.cursorEffect === 'ring') {
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(t.x, t.y, (1 - t.life) * 18 + 4, 0, Math.PI * 2);
            ctx.stroke();
          } else if (effects.cursorEffect === 'spark') {
            ctx.fillRect(t.x - t.life * 2, t.y - t.life * 2, t.life * 4.5, t.life * 4.5);
          } else {
            ctx.beginPath();
            ctx.arc(t.x, t.y, t.life * 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.globalAlpha = 1;
      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseleave', onLeave);
    };
  }, [effects.particleEffect, effects.cursorEffect, effects.reduceMotion, accentColor, contained, hasCustomCursor]);

  if (effects.reduceMotion || (effects.particleEffect === 'none' && effects.cursorEffect === 'none')) {
    return null;
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`${contained ? 'absolute' : 'fixed'} inset-0 pointer-events-none z-10`}
      />
      {hasCustomCursor && customPointer.visible && effects.customCursorUrl && (
        <img
          src={effects.customCursorUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`${contained ? 'absolute' : 'fixed'} z-40 w-7 h-7 object-contain pointer-events-none select-none`}
          style={{
            left: `${customPointer.x}px`,
            top: `${customPointer.y}px`,
            transform: 'translate(-25%, -25%)',
          }}
        />
      )}
    </>
  );
}
