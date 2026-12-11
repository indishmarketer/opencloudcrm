"use client";

import { useEffect, useRef } from "react";

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number };

/** Decorative only: the hero's text and actions remain server-rendered. */
export default function HeroSparks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = canvas?.closest("section");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !section || !ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = matchMedia("(pointer: fine)");
    let sparks: Spark[] = [];
    let frame = 0;
    let previousTime = 0;
    let lastEmission = 0;
    let width = 0;
    let height = 0;
    let visible = true;

    const clear = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
      sparks = [];
      ctx.clearRect(0, 0, width, height);
    };
    const resize = () => {
      clear();
      const bounds = section.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const draw = (time: number) => {
      const dt = previousTime ? Math.min((time - previousTime) / 1000, 0.04) : 1 / 60;
      previousTime = time;
      ctx.clearRect(0, 0, width, height);
      sparks = sparks.filter((spark) => spark.age < spark.life);
      ctx.lineCap = "round";
      for (const spark of sparks) {
        spark.age += dt;
        spark.vy += 100 * dt;
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        const fade = Math.max(0, 1 - spark.age / spark.life);
        ctx.strokeStyle = `rgba(245, 200, 117, ${fade * 0.65})`;
        ctx.lineWidth = 1.4 * fade;
        ctx.beginPath();
        ctx.moveTo(spark.x, spark.y);
        ctx.lineTo(spark.x - spark.vx * 0.035, spark.y - spark.vy * 0.035);
        ctx.stroke();
      }
      if (sparks.length) frame = requestAnimationFrame(draw);
      else { frame = 0; previousTime = 0; }
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || motion.matches || !pointer.matches || !visible || document.hidden) return;
      const now = performance.now();
      if (now - lastEmission < 24) return;
      lastEmission = now;
      const bounds = section.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      for (let i = 0; i < 4; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 20 + Math.random() * 65;
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 25, age: 0, life: 0.3 + Math.random() * 0.4 });
      }
      sparks = sparks.slice(-90);
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const preferenceChanged = () => { if (motion.matches || !pointer.matches) clear(); };
    const visibilityChanged = () => { if (document.hidden) clear(); };
    const observer = new ResizeObserver(resize);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) clear();
    });
    resize();
    observer.observe(section);
    intersection.observe(section);
    section.addEventListener("pointermove", move, { passive: true });
    motion.addEventListener("change", preferenceChanged);
    pointer.addEventListener("change", preferenceChanged);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      clear();
      observer.disconnect();
      intersection.disconnect();
      section.removeEventListener("pointermove", move);
      motion.removeEventListener("change", preferenceChanged);
      pointer.removeEventListener("change", preferenceChanged);
      document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
