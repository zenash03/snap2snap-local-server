/**
 * 12 s loop, on a fixed 256×200 stage (scaled down on small screens)
 *  0–20 %  photos fly in and fan out above the folder
 * 30–44 %  photos drop into the folder, folder bumps
 * 50–68 %  zip bar fills
 * 68–90 %  "album.zip · ready" chip replaces the bar
 * 96–100 % fade out, loop
 */
export function DigitalAlbumVisual() {
  const photos = [
    { id: "p1", grad: ["#f6b3c8", "#c9a7ff"] },
    { id: "p2", grad: ["#ffd9a8", "#f59ab0"] },
    { id: "p3", grad: ["#a8d8ff", "#b9a4ff"] },
  ];

  return (
    <div
      aria-hidden="true"
      className="da pointer-events-none absolute inset-x-0 top-0 flex h-[50%] items-center justify-center"
    >
      <style>{`
        .da-photo, .da-folder, .da-zip, .da-zip-fill, .da-chip {
          animation-duration: 12s;
          animation-iteration-count: infinite;
          animation-fill-mode: both;
          animation-timing-function: cubic-bezier(.22,.9,.3,1);
        }
        .da-folder   { animation-name: da-folder; transform-origin: center bottom; }
        .da-zip      { animation-name: da-zip; }
        .da-zip-fill { animation-name: da-zip-fill; animation-timing-function: linear; transform-origin: left center; }
        .da-chip     { animation-name: da-chip; }
        .da-p1 { animation-name: da-p1; }
        .da-p2 { animation-name: da-p2; }
        .da-p3 { animation-name: da-p3; }
        .da-bob { animation: da-bob 1.1s ease-in-out infinite; }

        @keyframes da-p1 {
          0%,5%   { opacity:0; transform:translate(-120px,-50px) rotate(-30deg) scale(.6); }
          14%,30% { opacity:1; transform:translate(-34px,-4px) rotate(-14deg) scale(1); }
          36%     { opacity:1; transform:translate(-4px,38px) rotate(-2deg) scale(.7); }
          37%,100%{ opacity:0; transform:translate(-4px,38px) rotate(-2deg) scale(.7); }
        }
        @keyframes da-p2 {
          0%,8%   { opacity:0; transform:translate(120px,-40px) rotate(28deg) scale(.6); }
          17%,33% { opacity:1; transform:translate(34px,-2px) rotate(12deg) scale(1); }
          39%     { opacity:1; transform:translate(4px,38px) rotate(2deg) scale(.7); }
          40%,100%{ opacity:0; transform:translate(4px,38px) rotate(2deg) scale(.7); }
        }
        @keyframes da-p3 {
          0%,11%  { opacity:0; transform:translate(0,-80px) rotate(8deg) scale(.6); }
          20%,36% { opacity:1; transform:translate(0,-16px) rotate(-3deg) scale(1); }
          42%     { opacity:1; transform:translate(0,36px) rotate(0deg) scale(.7); }
          43%,100%{ opacity:0; transform:translate(0,36px) rotate(0deg) scale(.7); }
        }

        @keyframes da-folder {
          0%,2%   { opacity:0; transform:translateY(10px) scale(.92); }
          9%,44%  { opacity:1; transform:none; }
          46.5%   { opacity:1; transform:translateY(-3px) scale(1.06); }
          51%,90% { opacity:1; transform:none; }
          96%,100%{ opacity:0; transform:translateY(6px) scale(.95); }
        }

        @keyframes da-zip {
          0%,50%  { opacity:0; transform:translateY(6px); }
          53%,66% { opacity:1; transform:none; }
          69%,100%{ opacity:0; transform:translateY(-4px); }
        }
        @keyframes da-zip-fill {
          0%,52%  { transform:scaleX(0); }
          66%,100%{ transform:scaleX(1); }
        }

        @keyframes da-chip {
          0%,67%  { opacity:0; transform:translateY(8px) scale(.92); }
          72%,90% { opacity:1; transform:none; }
          95%,100%{ opacity:0; transform:translateY(4px) scale(.96); }
        }

        @keyframes da-bob {
          0%,100% { transform:translateY(0); }
          50%     { transform:translateY(2px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .da-photo, .da-zip { display:none; }
          .da-folder, .da-chip, .da-zip-fill, .da-bob { animation:none; opacity:1; transform:none; }
        }
      `}</style>

      {/* Stage: fixed size so every position below is predictable */}
      <div className="relative h-[200px] w-[256px] shrink-0 scale-[.8] sm:scale-100">
        {/* 1. Folder back */}
        <svg
          className="da-folder absolute left-[68px] top-[56px] z-10"
          width="120" height="88" viewBox="0 0 120 88" fill="none"
        >
          <path
            d="M8 0H44L54 10H112a8 8 0 0 1 8 8V80a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z"
            fill="rgba(255,255,255,0.26)"
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="1.5"
          />
        </svg>

        {/* 2. Photos (between back and front, so they drop *into* the folder) */}
        {photos.map((p) => (
          <div
            key={p.id}
            className={`da-photo da-${p.id} absolute left-[102px] top-[44px] z-20 h-[68px] w-[52px] overflow-hidden rounded-lg shadow-[0_8px_20px_-6px_rgba(0,0,0,0.45)] will-change-transform`}
          >
            <div
              className="absolute inset-0"
              style={{ background: `linear-gradient(145deg, ${p.grad[0]}, ${p.grad[1]})` }}
            />
            <div className="absolute bottom-0 left-1/2 h-[52%] w-[55%] -translate-x-1/2 rounded-t-full bg-white/20" />
            <div className="absolute bottom-[44%] left-1/2 aspect-square w-[30%] -translate-x-1/2 rounded-full bg-white/30" />
            <div className="absolute inset-x-0 bottom-0 flex h-4 items-center bg-white/80 px-1.5">
              <div className="h-1 w-3/4 rounded-full bg-black/20" />
            </div>
          </div>
        ))}

        {/* 3. Folder front */}
        <svg
          className="da-folder absolute left-[68px] top-[56px] z-30"
          width="120" height="88" viewBox="0 0 120 88" fill="none"
        >
          <rect
            x="0.75" y="28.75" width="118.5" height="58.5" rx="9"
            fill="rgba(255,255,255,0.34)"
            stroke="rgba(255,255,255,0.5)"
            strokeWidth="1.5"
          />
        </svg>

        {/* Status slot: zip bar and ready chip share the same spot */}
        <div className="absolute inset-x-0 top-[158px] z-30 grid place-items-center">
          <div className="da-zip col-start-1 row-start-1 flex items-center gap-2 text-[11px] font-semibold text-white/90">
            <span>Zipping…</span>
            <div className="h-1 w-16 overflow-hidden rounded-full bg-white/20">
              <div className="da-zip-fill h-full w-full rounded-full bg-white" />
            </div>
          </div>

          <span className="da-chip col-start-1 row-start-1 flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm">
            <svg
              viewBox="0 0 24 24"
              className="da-bob h-3.5 w-3.5 shrink-0"
              fill="none" stroke="currentColor" strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round"
            >
              <path d="M12 4v12M6 11l6 6 6-6" />
            </svg>
            album.zip · ready
          </span>
        </div>
      </div>
    </div>
  );
}