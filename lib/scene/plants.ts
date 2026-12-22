// Procedural crop models. Every plant is generated from its species and growth
// progress, so the 3D greenhouse always shows the same state as the simulation.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { PlantSpeciesId } from "@/lib/mock-data";

type Part = THREE.BufferGeometry;
type Parts = { foliage: Part[]; fruit: Part[] };

const UP = new THREE.Vector3(0, 1, 0);

/** Small deterministic generator, so a plant looks the same on every visit. */
export function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let next = Math.imul(value ^ (value >>> 15), 1 | value);
    next = (next + Math.imul(next ^ (next >>> 7), 61 | next)) ^ next;
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

/** Vertex colours running from `base` (y or length start) to `tip`. */
function paint(geometry: Part, base: string, tip = base, amount?: (index: number) => number) {
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const from = new THREE.Color(base);
  const to = new THREE.Color(tip);
  const mixed = new THREE.Color();
  for (let index = 0; index < count; index += 1) {
    mixed.copy(from).lerp(to, amount ? amount(index) : 0);
    colors.set([mixed.r, mixed.g, mixed.b], index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute("uv");
  return geometry;
}

type LeafOptions = { length: number; width: number; droop?: number; fold?: number; ruffle?: number; lobes?: number; base: string; tip: string; taper?: number };

/** A leaf growing along +z from the origin, folded at the midrib and drooping towards the tip. */
function leaf({ length, width, droop = 0.35, fold = 0.25, ruffle = 0, lobes = 0, base, tip, taper = 0.75 }: LeafOptions) {
  const along = lobes || ruffle ? 11 : 7;
  const across = 4;
  const geometry = new THREE.PlaneGeometry(1, 1, across, along);
  const position = geometry.attributes.position;
  for (let index = 0; index < position.count; index += 1) {
    const side = position.getX(index) * 2;
    const t = position.getY(index) + 0.5;
    let half = Math.sin(Math.PI * Math.pow(t, taper)) * width * 0.5 + 0.002;
    if (lobes) half *= 0.72 + 0.28 * Math.abs(Math.sin(t * Math.PI * lobes));
    const wave = ruffle * Math.sin(t * 26 + side * 3) * Math.abs(side) * width;
    position.setXYZ(index, side * half, Math.abs(side) * half * fold - droop * length * t * t + wave + Math.sin(t * Math.PI) * length * 0.1, t * length);
  }
  geometry.computeVertexNormals();
  return paint(geometry, base, tip, (index) => {
    const row = Math.floor(index / (across + 1)) / along;
    const middle = Math.abs((index % (across + 1)) / across - 0.5) < 0.02;
    return Math.min(1, (1 - row) * 0.8 + (middle ? 0.35 : 0));
  });
}

function place(geometry: Part, at: THREE.Vector3Like, yaw: number, pitch = 0, scale = 1, roll = 0) {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(at.x, at.y, at.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, roll, "YXZ")),
    new THREE.Vector3(scale, scale, scale),
  );
  return geometry.applyMatrix4(matrix);
}

function tube(points: THREE.Vector3[], radius: number, color: string, tip = color) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segments = Math.max(4, points.length * 4);
  const geometry = new THREE.TubeGeometry(curve, segments, radius, 6);
  return paint(geometry, color, tip, (index) => Math.floor(index / 7) / segments);
}

function ball(radius: number, stretch: number, color: string, shade: string) {
  const geometry = new THREE.SphereGeometry(radius, 18, 14);
  geometry.scale(1, stretch, 1);
  const y = geometry.attributes.position;
  return paint(geometry, shade, color, (index) => THREE.MathUtils.clamp(y.getY(index) / (radius * stretch) * 0.5 + 0.6, 0, 1));
}

/** Long fruit hanging down from its stalk, slightly curved. */
function pod(length: number, radius: number, color: string, shade: string, bulge = 0) {
  const geometry = new THREE.CapsuleGeometry(radius, length, 6, 14);
  const position = geometry.attributes.position;
  const total = length + radius * 2;
  for (let index = 0; index < position.count; index += 1) {
    const t = 0.5 - position.getY(index) / total;
    const swell = 1 + bulge * (t - 0.35);
    position.setXYZ(index, position.getX(index) * swell + Math.sin(t * 1.6) * radius * 0.7, position.getY(index) - total / 2, position.getZ(index) * swell);
  }
  geometry.computeVertexNormals();
  return paint(geometry, color, shade, (index) => THREE.MathUtils.clamp(-position.getY(index) / total, 0, 1));
}

function ripe(progress: number, green: string, full: string) {
  return `#${new THREE.Color(green).lerp(new THREE.Color(full), THREE.MathUtils.smoothstep(progress, 0.5, 0.85)).getHexString()}`;
}

type VineOptions = {
  height: number;
  nodes: number;
  leaf: LeafOptions;
  leaflets?: number;
  petiole: number;
  fruit?: (progress: number, random: () => number) => Part;
  cluster?: number;
  stake?: boolean;
  bush?: number;
};

/** Upright fruiting crops: a stem with spiralling leaves and hanging fruit. */
function vine(options: VineOptions, progress: number, random: () => number): Parts {
  const foliage: Part[] = [];
  const fruit: Part[] = [];
  const height = options.height;
  const points = Array.from({ length: 6 }, (_, index) => new THREE.Vector3(index ? (random() - 0.5) * 0.05 : 0, (index / 5) * height, index ? (random() - 0.5) * 0.05 : 0));
  const spine = new THREE.CatmullRomCurve3(points);
  foliage.push(tube(points, 0.014, "#3f6b2c", "#74a845"));
  if (options.stake) foliage.push(paint(new THREE.CylinderGeometry(0.007, 0.007, height * 1.12, 6).translate(0.035, height * 0.56, -0.02), "#7b6547"));
  const stems = options.bush ?? 1;
  const nodes = Math.max(3, Math.round(options.nodes * (0.4 + progress * 0.6)));
  for (let index = 0; index < nodes * stems; index += 1) {
    const t = 0.12 + (Math.floor(index / stems) / nodes) * 0.88;
    const yaw = index * 2.39996 + random() * 0.4;
    const base = spine.getPointAt(Math.min(1, t));
    const size = (1.05 - t * 0.55) * (0.85 + random() * 0.3);
    const reach = options.petiole * size;
    const rise = 0.35 + t * 0.5;
    const end = new THREE.Vector3(Math.sin(yaw) * reach, reach * rise, Math.cos(yaw) * reach).add(base);
    foliage.push(tube([base, base.clone().lerp(end, 0.5).add(new THREE.Vector3(0, reach * 0.12, 0)), end], 0.005, "#6d9a42"));
    if (options.leaflets) {
      for (let pair = 0; pair < options.leaflets; pair += 1) {
        const along = 0.35 + (pair / options.leaflets) * 0.55;
        const joint = base.clone().lerp(end, along);
        for (const side of [-1, 1]) foliage.push(place(leaf(options.leaf), joint, yaw + side * 1.15, 0.12 - random() * 0.2, size * (0.5 + pair * 0.16)));
      }
    }
    foliage.push(place(leaf(options.leaf), end, yaw, 0.15 - random() * 0.25, size));
    if (options.fruit && progress > 0.45 && t > 0.25 && t < 0.85 && index % 3 === 0) {
      const count = options.cluster ?? 1;
      const outward = yaw + 1.3;
      const hang = new THREE.Vector3(Math.sin(outward) * 0.15, -0.015, Math.cos(outward) * 0.15).add(base);
      foliage.push(tube([base, hang.clone().add(new THREE.Vector3(0, 0.03, 0)), hang], 0.004, "#5d8a3a"));
      for (let item = 0; item < count; item += 1) {
        const offset = new THREE.Vector3((random() - 0.5) * 0.07, -item * 0.055, (random() - 0.5) * 0.07).add(hang);
        fruit.push(options.fruit(progress - item * 0.07, random).translate(offset.x, offset.y, offset.z));
      }
    }
  }
  return { foliage, fruit };
}

type RosetteOptions = { count: number; leaf: LeafOptions; open: number; heart?: string; rows?: number };

/** Leafy heads: rings of leaves, upright in the middle and open at the edge. */
function rosette(options: RosetteOptions, random: () => number): Parts {
  const foliage: Part[] = [];
  const fruit: Part[] = [];
  for (let index = 0; index < options.count; index += 1) {
    const t = index / options.count;
    const pitch = THREE.MathUtils.lerp(1.35, options.open, Math.sqrt(t));
    const size = 0.5 + t * 0.6;
    const tone = new THREE.Color(options.leaf.tip).lerp(new THREE.Color("#d9f59a"), (1 - t) * 0.45);
    foliage.push(place(leaf({ ...options.leaf, tip: `#${tone.getHexString()}` }), { x: 0, y: 0.015 + (1 - t) * 0.03, z: 0 }, index * 2.39996, pitch + (random() - 0.5) * 0.15, size));
  }
  if (options.heart) fruit.push(ball(0.1, 0.92, options.heart, "#6f9b58").translate(0, 0.1, 0));
  return { foliage, fruit };
}

/** Fine-leaved crops: arching stalks carrying sprays of small leaflets. */
function feathery(stalks: number, height: number, spray: number, color: string, tip: string, random: () => number, leafSize = 0.045, leafWidth = 0.012): Parts {
  const foliage: Part[] = [];
  for (let index = 0; index < stalks; index += 1) {
    const yaw = index * 2.39996;
    const lean = 0.1 + random() * 0.55;
    const tall = height * (0.65 + random() * 0.4);
    const curve = [0, 0.4, 0.75, 1].map((t) => new THREE.Vector3(Math.sin(yaw) * lean * tall * t * t, tall * t * (1 - lean * 0.25 * t), Math.cos(yaw) * lean * tall * t * t));
    foliage.push(tube(curve, 0.005, color, tip));
    const path = new THREE.CatmullRomCurve3(curve);
    for (let item = 0; item < spray; item += 1) {
      const t = 0.42 + (item / spray) * 0.58;
      foliage.push(place(leaf({ length: leafSize * (1.5 - t * 0.6), width: leafWidth, base: color, tip, droop: 0.2 }), path.getPointAt(Math.min(1, t)), yaw + item * 1.9 + random(), 0.35 + random() * 0.4));
    }
  }
  return { foliage, fruit: [] };
}

const broad: LeafOptions = { length: 0.17, width: 0.12, base: "#2f6d2b", tip: "#8bc34f" };

const builders: Record<PlantSpeciesId, (progress: number, random: () => number) => Parts> = {
  tomato: (p, r) => vine({ height: 0.95, nodes: 21, petiole: 0.24, leaflets: 3, stake: true, cluster: 3, leaf: { length: 0.19, width: 0.115, lobes: 3, droop: 0.5, base: "#2c6129", tip: "#7fb548" }, fruit: (q) => ball(0.036, 0.9, ripe(q, "#8fb84a", "#ff3b1f"), ripe(q, "#5b8a35", "#a3120d")) }, p, r),
  pepper: (p, r) => vine({ height: 0.62, nodes: 15, petiole: 0.16, bush: 3, leaf: { ...broad, length: 0.19, width: 0.105, tip: "#6fb244" }, fruit: (q) => pod(0.075, 0.024, ripe(q, "#5fa03a", "#ff2f16"), ripe(q, "#3f7a2a", "#b30f0a"), -0.6) }, p, r),
  cucumber: (p, r) => vine({ height: 1.1, nodes: 24, petiole: 0.2, stake: true, leaf: { length: 0.17, width: 0.18, lobes: 2.5, ruffle: 0.05, droop: 0.45, base: "#2e6a2f", tip: "#86bd4e" }, fruit: () => pod(0.15, 0.019, "#4f9135", "#27591f") }, p, r),
  eggplant: (p, r) => vine({ height: 0.7, nodes: 13, petiole: 0.18, bush: 3, leaf: { length: 0.24, width: 0.17, lobes: 2, droop: 0.4, base: "#3c6640", tip: "#8fb36a" }, fruit: () => pod(0.1, 0.031, "#6a2a8c", "#2a0f3d", 0.9) }, p, r),
  zucchini: (p, r) => vine({ height: 0.2, nodes: 9, petiole: 0.36, bush: 2, leaf: { length: 0.28, width: 0.3, lobes: 3, ruffle: 0.04, droop: 0.4, base: "#2b6231", tip: "#7cae58" }, fruit: () => pod(0.17, 0.028, "#5e9c3b", "#24521f") }, p, r),
  lettuce: (_, r) => rosette({ count: 30, open: 0.25, leaf: { length: 0.23, width: 0.2, ruffle: 0.09, fold: 0.5, droop: 0.15, taper: 0.55, base: "#dff0a8", tip: "#7cc63f" } }, r),
  spinach: (_, r) => rosette({ count: 20, open: 0.4, leaf: { length: 0.24, width: 0.11, droop: 0.25, taper: 0.55, base: "#5e8f3c", tip: "#2f7a33" } }, r),
  cabbage: (_, r) => rosette({ count: 22, open: 0.15, heart: "#b9dc96", leaf: { length: 0.27, width: 0.26, fold: 0.5, ruffle: 0.04, droop: 0.1, taper: 0.55, base: "#cfe3c0", tip: "#6fa779" } }, r),
  carrot: (p, r) => {
    const parts = feathery(20, 0.42, 18, "#4f8f35", "#8fd14f", r, 0.06, 0.012);
    parts.fruit.push(paint(new THREE.CylinderGeometry(0.035 + p * 0.01, 0.028, 0.07, 14).translate(0, 0.015, 0), "#ff7a1a"));
    return parts;
  },
  "green-onion": (_, r) => {
    const foliage: Part[] = [];
    for (let index = 0; index < 26; index += 1) {
      const yaw = index * 2.39996;
      const spread = 0.04 + (index / 26) * 0.14;
      const tall = 0.34 + r() * 0.2;
      foliage.push(tube([new THREE.Vector3(Math.sin(yaw) * 0.02, 0, Math.cos(yaw) * 0.02), new THREE.Vector3(Math.sin(yaw) * spread * 0.5, tall * 0.6, Math.cos(yaw) * spread * 0.5), new THREE.Vector3(Math.sin(yaw) * spread * 1.3, tall, Math.cos(yaw) * spread * 1.3)], 0.008, "#e9f4d0", "#3f9440"));
    }
    return { foliage, fruit: [] };
  },
  beans: (p, r) => vine({ height: 0.78, nodes: 20, petiole: 0.17, leaflets: 1, bush: 2, stake: true, cluster: 2, leaf: { ...broad, length: 0.16, width: 0.13, tip: "#83c64d" }, fruit: () => pod(0.1, 0.008, "#9bd04f", "#5f9a34") }, p, r),
  strawberry: (p, r) => {
    const parts = vine({ height: 0.08, nodes: 11, petiole: 0.22, bush: 3, leaflets: 1, leaf: { length: 0.15, width: 0.13, lobes: 4, droop: 0.2, base: "#2b6d33", tip: "#6fbb4b" } }, p, r);
    if (p > 0.45) for (let index = 0; index < 7; index += 1) {
      const yaw = index * 2.39996 + 0.5;
      const at = new THREE.Vector3(Math.sin(yaw) * (0.15 + r() * 0.07), 0.045 + r() * 0.04, Math.cos(yaw) * (0.15 + r() * 0.07));
      parts.foliage.push(tube([new THREE.Vector3(0, 0.06, 0), at.clone().multiplyScalar(0.6).setY(0.17), at.clone().setY(at.y + 0.03)], 0.003, "#7ba84a"));
      const berry = ball(0.03, 1.25, ripe(p, "#dfe8a0", "#ff2433"), ripe(p, "#b9cf77", "#b80a1c"));
      const position = berry.attributes.position;
      for (let point = 0; point < position.count; point += 1) {
        const taper = THREE.MathUtils.clamp(0.75 + position.getY(point) * 9, 0.35, 1);
        position.setX(point, position.getX(point) * taper);
        position.setZ(point, position.getZ(point) * taper);
      }
      parts.fruit.push(berry.translate(at.x, at.y, at.z));
    }
    return parts;
  },
  basil: (p, r) => vine({ height: 0.42, nodes: 12, petiole: 0.11, bush: 6, leaf: { length: 0.13, width: 0.09, fold: 0.5, droop: 0.4, taper: 0.7, base: "#2f7d32", tip: "#8bd44c" } }, p, r),
  parsley: (_, r) => feathery(34, 0.34, 11, "#3b8a36", "#6cc24a", r, 0.055, 0.045),
  dill: (_, r) => feathery(20, 0.62, 26, "#5d9a45", "#b4d96a", r, 0.07, 0.006),
  custom: (p, r) => vine({ height: 0.5, nodes: 12, petiole: 0.14, bush: 3, leaf: { ...broad } }, p, r),
};

export type PlantGeometry = { foliage: THREE.BufferGeometry; fruit: THREE.BufferGeometry | null; height: number };

const cache = new Map<string, PlantGeometry>();

export function plantGeometry(species: PlantSpeciesId, progress: number, variant: number): PlantGeometry {
  // Ten growth steps are enough to read as growing without rebuilding every hour.
  const step = Math.round(THREE.MathUtils.clamp(progress, 0, 100) / 10);
  const key = `${species}:${step}:${variant}`;
  const known = cache.get(key);
  if (known) return known;
  const parts = builders[species](step / 10, seeded(variant * 97 + species.length * 13 + 7));
  const size = 0.4 + (step / 10) * 0.75;
  const foliage = mergeGeometries(parts.foliage);
  foliage.scale(size, size, size);
  parts.foliage.forEach((part) => part.dispose());
  const fruit = parts.fruit.length ? mergeGeometries(parts.fruit) : null;
  fruit?.scale(size, size, size);
  parts.fruit.forEach((part) => part.dispose());
  foliage.computeBoundingBox();
  const result = { foliage, fruit, height: foliage.boundingBox?.max.y ?? size };
  cache.set(key, result);
  return result;
}

export function clearPlantCache() {
  for (const entry of cache.values()) { entry.foliage.dispose(); entry.fruit?.dispose(); }
  cache.clear();
}

export { UP };
