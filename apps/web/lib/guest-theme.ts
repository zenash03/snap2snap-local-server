/**
 * One place for the look of the guest pages (event page, upload popup,
 * camera, "My uploads"). Dark = landing-page style (near-black + violet + lime).
 *
 * The lime is written literally as #c6f432 / #d4ff4a (Tailwind needs full class
 * strings). If your landing page uses a slightly different lime, search & replace
 * those two hex values in this file only.
 */
export function guestTheme(light: boolean) {
  if (light) {
    return {
      page: "guest-welcome-shell text-foreground",
      muted: "text-muted-foreground",
      surface: "border-border bg-card",
      soft: "border-border bg-muted/60",
      divide: "divide-border",
      line: "border-border",
      tileBtn: "border-border bg-card text-foreground hover:bg-muted",
      cta: "bg-primary text-primary-foreground hover:bg-primary/90",
      dialog: "border-border bg-card text-foreground",
      input:
        "border-input bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary/20",
      progress: "bg-primary",
    };
  }

  return {
    page: "bg-[#0b0913] text-white",
    muted: "text-white/60",
    surface: "border-white/10 bg-white/[0.04]",
    soft: "border-white/10 bg-white/[0.06]",
    divide: "divide-white/10",
    line: "border-white/10",
    tileBtn: "border-white/10 bg-white/10 text-white hover:bg-white/15",
    cta: "bg-[#c6f432] text-neutral-950 hover:bg-[#d4ff4a]",
    dialog: "border-white/10 bg-[#14111f] text-white",
    input:
      "border-white/15 bg-white/10 text-white placeholder:text-white/40 focus:border-[#c6f432] focus:ring-[#c6f432]/25",
    progress: "bg-[#c6f432]",
  };
}

export type GuestTheme = ReturnType<typeof guestTheme>;