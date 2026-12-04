import { useEffect, useRef, useState } from "react";
import { drawPoster, POSTER_FONTS, type PosterModel } from "@/lib/poster";

const PREVIEW_WIDTH = 1200;

export async function loadPosterFonts() {
  await Promise.all(POSTER_FONTS.map((f) => document.fonts.load(f)));
}

export function PosterCanvas({
  model,
  ratio,
  label,
  className,
}: {
  model: PosterModel;
  /** Height divided by width. */
  ratio: number;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    let live = true;
    loadPosterFonts()
      .catch(() => undefined)
      .then(() => {
        if (live) setFontsReady(true);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (ref.current) drawPoster(ref.current, PREVIEW_WIDTH, Math.round(PREVIEW_WIDTH * ratio), model);
  }, [model, ratio, fontsReady]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      data-ready={fontsReady ? "true" : "false"}
      width={PREVIEW_WIDTH}
      height={Math.round(PREVIEW_WIDTH * ratio)}
      className={`block h-auto w-auto max-w-full shadow-poster ${className ?? "max-h-[calc(100vh-10rem)]"}`}
    />
  );
}
