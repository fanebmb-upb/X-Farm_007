// Silent background loops, animated with Higgsfield from our own product pictures.
// A clip opens on the exact picture beneath it, so the page looks finished before, and without, the video.

export const CLIP_HOST = "https://d8j0ntlcm91z4.cloudfront.net";
const clip = (file: string) => `${CLIP_HOST}/user_3Nogolc04tzMS5FqCFM8Mg0qzI5/${file}.mp4`;

export type ClipId = "hero" | "hero-tall" | "water" | "light" | "node" | "flow" | "climate";

export const clips: Partial<Record<ClipId, string>> = {
  hero: clip("hf_20261230_163519_4222a0a9-1146-45fd-892d-026bf35ed38f"),
  "hero-tall": clip("hf_20261230_165028_9cef3c94-f955-47e8-aa8f-b79e1014e153"),
  water: clip("hf_20261230_165555_47a0009a-d012-4651-a2cc-dbc48e8af71f"),
  light: clip("hf_20261230_170129_5897dff1-c39d-4318-93b1-7194d394ca09"),
  node: clip("hf_20261230_163519_4222a0a9-1146-45fd-892d-026bf35ed38f"),
  climate: clip("hf_20261230_164113_cfb1a3fe-8b7c-4fcd-910d-5b6fa92c3eca"),
  flow: clip("hf_20261230_164452_b403ffef-8190-40da-9aa4-92aabcabb248"),
};
