/**
 * Brand logo combining a radar signal emitter with an ascending market price curve.
 * Uses CSS theme tokens so it adapts cleanly across dark and light modes.
 */

export function RadarLogo() {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 32 32"
        className="size-8 shrink-0"
        fill="none"
        aria-hidden="true"
      >
        {/* Concentric radar arcs */}
        <circle
          cx="11"
          cy="19"
          r="9"
          stroke="var(--primary)"
          strokeOpacity="0.28"
          strokeWidth="1.5"
        />
        <circle
          cx="11"
          cy="19"
          r="5"
          stroke="var(--primary)"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
        {/* Radar emitter pulse */}
        <circle cx="11" cy="19" r="2.2" fill="var(--primary)" />
        {/* Radar signal transitioning into an ascending market price curve */}
        <path
          d="M11 19 L16 14 L19.5 16.5 L28 7"
          stroke="var(--radar-bull)"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="28" cy="7" r="2" fill="var(--radar-bull)" />
      </svg>

      <span className="text-xl font-bold tracking-tight">
        <span className="text-foreground">Radar</span>{' '}
        <span className="bg-gradient-to-r from-primary to-radar-bull bg-clip-text text-transparent">
          AI
        </span>
      </span>
    </span>
  )
}
