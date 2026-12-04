import { useEffect, useRef, useState, type PointerEvent } from "react";
import { drawPoster, POSTER_FONTS, type PosterGeometry, type PosterModel } from "@/lib/poster";
import { cn } from "@/lib/utils";

// Wide enough to stay sharp when the preview is zoomed in.
const PREVIEW_WIDTH = 1600;

export async function loadPosterFonts() {
  await Promise.all(POSTER_FONTS.map((f) => document.fonts.load(f)));
}

export function PosterCanvas({
  model,
  ratio,
  label,
  className,
  zoom = 1,
  focus = null,
}: {
  model: PosterModel;
  /** Height divided by width. */
  ratio: number;
  label: string;
  /** Limits on the fitted size, such as a max height. */
  className?: string;
  /** 1 fits the whole poster; above that the poster can be dragged or scrolled. */
  zoom?: number;
  /** Split to bring into view; a new `key` asks again for the same split. */
  focus?: { split: number; key: number } | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const geometry = useRef<PosterGeometry>({ rows: [] });
  const lastZoom = useRef(1);
  const lastFocus = useRef<number | null>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const height = Math.round(PREVIEW_WIDTH * ratio);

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
    if (ref.current) geometry.current = drawPoster(ref.current, PREVIEW_WIDTH, height, model);
  }, [model, height, fontsReady]);

  // Keeps the same spot in the middle when zooming, or brings the asked-for split into view.
  useEffect(() => {
    const v = viewport.current;
    if (!v) return;
    const previous = lastZoom.current;
    lastZoom.current = zoom;
    const row = focus ? geometry.current.rows[focus.split] : undefined;
    if (focus && focus.key !== lastFocus.current && row && zoom > 1) {
      lastFocus.current = focus.key;
      v.scrollTo({
        left: row.x * v.clientWidth * zoom - v.clientWidth * 0.1,
        top: row.y * v.clientHeight * zoom - v.clientHeight / 2,
        behavior: previous === zoom ? "smooth" : "auto",
      });
    } else if (previous !== zoom) {
      const k = zoom / previous;
      v.scrollLeft = (v.scrollLeft + v.clientWidth / 2) * k - v.clientWidth / 2;
      v.scrollTop = (v.scrollTop + v.clientHeight / 2) * k - v.clientHeight / 2;
    }
  }, [zoom, focus, model, height]);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (zoom <= 1 || e.pointerType !== "mouse" || e.button !== 0) return;
    const v = e.currentTarget;
    drag.current = { x: e.clientX, y: e.clientY, left: v.scrollLeft, top: v.scrollTop };
    v.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    e.currentTarget.scrollLeft = d.left - (e.clientX - d.x);
    e.currentTarget.scrollTop = d.top - (e.clientY - d.y);
  }

  return (
    <div className="relative max-w-full">
      {/* Invisible stand-in with the poster's shape: it sets the fitted size the view below fills. */}
      <svg
        aria-hidden
        viewBox={`0 0 ${PREVIEW_WIDTH} ${height}`}
        width={PREVIEW_WIDTH}
        height={height}
        className={cn("block h-auto w-auto max-w-full", className ?? "max-h-[calc(100vh-10rem)]")}
      />
      <div
        ref={viewport}
        tabIndex={zoom > 1 ? 0 : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        className={cn(
          "absolute inset-0 shadow-poster",
          zoom > 1 ? "cursor-grab overflow-auto active:cursor-grabbing" : "overflow-hidden",
          model.transparent && "poster-checker",
        )}
      >
        <canvas
          ref={ref}
          role="img"
          aria-label={label}
          data-ready={fontsReady ? "true" : "false"}
          width={PREVIEW_WIDTH}
          height={height}
          style={{ width: `${zoom * 100}%` }}
          className="block h-auto max-w-none"
        />
      </div>
    </div>
  );
}
