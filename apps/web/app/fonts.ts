/**
 * Every font the app ships. Each sets a `--ff-<key>` CSS variable named after
 * its theme font key (THEME_FONTS in @app/shared/themes), which never changes;
 * globals.css points the app's tokens (--font-heading, --font-body, …) at
 * them and a theme re-points --font-heading / --font-body.
 *
 * The first four are used across the app and are preloaded. The theme-only
 * fonts are not: a browser downloads one only when a theme actually uses it.
 */
import {
  Bebas_Neue,
  Cormorant_Garamond,
  DM_Serif_Display,
  Fredoka,
  Great_Vibes,
  Inter,
  Lora,
  Nunito_Sans,
  Pacifico,
  Playfair_Display,
  Poppins,
  Space_Grotesk,
} from "next/font/google";

const fredoka = Fredoka({ subsets: ["latin"], variable: "--ff-fredoka", display: "swap" });
const nunitoSans = Nunito_Sans({ subsets: ["latin"], variable: "--ff-nunito-sans", display: "swap" });
const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  variable: "--ff-playfair-display",
  display: "swap",
});
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--ff-cormorant",
  style: ["normal", "italic"],
  display: "swap",
});

// next/font needs literal options here (no spreading or shared objects).
const greatVibes = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--ff-great-vibes",
  display: "swap",
  preload: false,
});
const dmSerif = DM_Serif_Display({
  subsets: ["latin"],
  weight: "400",
  variable: "--ff-dm-serif",
  display: "swap",
  preload: false,
});
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--ff-poppins",
  display: "swap",
  preload: false,
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--ff-inter",
  display: "swap",
  preload: false,
});
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--ff-space-grotesk",
  display: "swap",
  preload: false,
});
const bebasNeue = Bebas_Neue({
  subsets: ["latin"],
  weight: "400",
  variable: "--ff-bebas-neue",
  display: "swap",
  preload: false,
});
const pacifico = Pacifico({
  subsets: ["latin"],
  weight: "400",
  variable: "--ff-pacifico",
  display: "swap",
  preload: false,
});
const lora = Lora({
  subsets: ["latin"],
  variable: "--ff-lora",
  display: "swap",
  preload: false,
});

/** Classes that declare every font variable; put on <html>. */
export const fontVariables = [
  fredoka,
  nunitoSans,
  playfairDisplay,
  cormorant,
  greatVibes,
  dmSerif,
  poppins,
  inter,
  spaceGrotesk,
  bebasNeue,
  pacifico,
  lora,
]
  .map((font) => font.variable)
  .join(" ");
