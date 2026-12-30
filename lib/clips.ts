// Silent background loops, animated with Higgsfield from our own product pictures.
// A clip opens on the exact picture beneath it, so the page looks finished before, and without, the video.

const GENERATED = "https://d8j0ntlcm91z4.cloudfront.net";
const UPLOADED = "https://d2ol7oe51mr4n9.cloudfront.net";
/** The only outside addresses the Content-Security-Policy lets media load from. */
export const CLIP_HOSTS = [GENERATED, UPLOADED];
const clip = (file: string) => `${GENERATED}/user_3Nogolc04tzMS5FqCFM8Mg0qzI5/${file}.mp4`;
const edited = (file: string) => `${UPLOADED}/user_3Nogolc04tzMS5FqCFM8Mg0qzI5/${file}.mp4`;

export type ClipId = "hero" | "water" | "light" | "node" | "flow" | "climate" | "hero-tall" | "water-tall" | "light-tall" | "climate-tall" | "flight" | "flight-tall";

export const clips: Partial<Record<ClipId, string>> = {
  hero: clip("hf_20261230_163519_4222a0a9-1146-45fd-892d-026bf35ed38f"),
  water: clip("hf_20261230_165555_47a0009a-d012-4651-a2cc-dbc48e8af71f"),
  light: clip("hf_20261230_170129_5897dff1-c39d-4318-93b1-7194d394ca09"),
  node: clip("hf_20261230_163519_4222a0a9-1146-45fd-892d-026bf35ed38f"),
  climate: clip("hf_20261230_164113_cfb1a3fe-8b7c-4fcd-910d-5b6fa92c3eca"),
  flow: clip("hf_20261230_164452_b403ffef-8190-40da-9aa4-92aabcabb248"),
  // The camera flight between the stops of the home page, and narrow cuts for phones.
  flight: edited("77f30d5d-e2cb-4c15-81ba-4bef2660ad55"),
  "flight-tall": edited("2f20eaee-1962-4b04-ab64-7ad525c643f7"),
  "hero-tall": edited("a527bee7-9e38-4cbe-8bb6-8c6b239505b8"),
  "water-tall": edited("24768c45-7ead-40fb-9396-60a48d823835"),
  "climate-tall": edited("d48bacd9-8030-4c2c-acda-7d317803a627"),
  "light-tall": edited("14586c78-64fa-43f0-bcf0-1d1e93e5001f"),
};
