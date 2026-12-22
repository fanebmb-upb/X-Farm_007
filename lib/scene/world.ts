// The playable greenhouse. It has no farm logic of its own: callers pass in the
// simulation state and the scene shows it (hour, soil, tank, lights, fans, plants).
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { PlantSpeciesId } from "@/lib/mock-data";
import { buildDevice, DEVICE_IDS, type DeviceId, type DeviceModel } from "@/lib/scene/devices";
import { plantGeometry, seeded } from "@/lib/scene/plants";

export type WorldPlant = { id: string; speciesId: PlantSpeciesId; growthProgress: number; attention: boolean };
export type WorldState = { hour: number; soil: number; reservoir: number; lights: boolean; fans: boolean; plants: WorldPlant[] };
export type ViewName = "hero" | "soil" | "air" | "light" | "water" | "wide" | "aisle" | "farm" | "crop" | "hardware" | "node-place" | "flow-place" | "climate-place" | "fleet";
export type Anchor = { id: string; x: number; y: number; visible: boolean };

type View = { stage: "greenhouse" | "studio"; position: [number, number, number]; target: [number, number, number]; fov: number; shift: [number, number]; narrowShift?: [number, number]; narrowBack?: number };

// `shift` moves the subject across the screen (fractions of the viewport) to leave room for text.
const VIEWS: Record<ViewName, View> = {
  hero: { stage: "greenhouse", position: [3.5, 2.15, 9.6], target: [0, 1.45, 0], fov: 38, shift: [0.2, 0], narrowShift: [0, -0.17], narrowBack: 1.3 },
  soil: { stage: "greenhouse", position: [-0.35, 1.18, 4.7], target: [1.1, 0.82, 2.75], fov: 38, shift: [0.2, 0], narrowShift: [0, -0.2], narrowBack: 1.25 },
  air: { stage: "greenhouse", position: [-0.2, 1.75, 2.6], target: [0.1, 2.0, -4.6], fov: 46, shift: [0.14, 0], narrowShift: [0, -0.16] },
  light: { stage: "greenhouse", position: [0.15, 0.95, 4.4], target: [-0.9, 1.75, -0.6], fov: 48, shift: [0.16, 0], narrowShift: [0, -0.16] },
  water: { stage: "greenhouse", position: [-5.6, 1.7, 6.4], target: [-3.35, 1.0, 2.7], fov: 34, shift: [0.18, 0], narrowShift: [0, -0.18], narrowBack: 1.25 },
  wide: { stage: "greenhouse", position: [-8.5, 5.4, 13.5], target: [0, 1.4, 0], fov: 36, shift: [0, -0.16], narrowShift: [0, -0.2], narrowBack: 1.35 },
  aisle: { stage: "greenhouse", position: [0, 1.5, 4.1], target: [0, 1.62, -4], fov: 50, shift: [0, 0], narrowBack: 1.05 },
  farm: { stage: "greenhouse", position: [0.5, 2.35, 5.9], target: [0.05, 0.85, 1], fov: 50, shift: [0, 0], narrowBack: 1.1 },
  crop: { stage: "studio", position: [0, 0.8, 3.5], target: [0, 0.5, 0], fov: 34, shift: [0, -0.03], narrowShift: [0, -0.17], narrowBack: 1.45 },
  "node-place": { stage: "greenhouse", position: [0.25, 1.32, 4.75], target: [1.0, 0.93, 3.1], fov: 30, shift: [0.16, 0], narrowShift: [0, -0.18], narrowBack: 1.35 },
  "flow-place": { stage: "greenhouse", position: [-2.5, 1.25, 5.3], target: [-3.35, 0.98, 3.1], fov: 32, shift: [0.16, 0], narrowShift: [0, -0.18], narrowBack: 1.35 },
  "climate-place": { stage: "greenhouse", position: [0.35, 1.55, -0.1], target: [0, 2.3, -4.4], fov: 40, shift: [0.16, 0], narrowShift: [0, -0.18], narrowBack: 1.2 },
  fleet: { stage: "studio", position: [0, 0.15, 11.4], target: [0, -0.5, 0], fov: 34, shift: [0, 0.05], narrowShift: [0, -0.1], narrowBack: 1.7 },
  hardware: { stage: "studio", position: [0, 0.1, 7.6], target: [0, -0.55, 0], fov: 34, shift: [0.2, 0], narrowShift: [0, -0.19], narrowBack: 1.5 },
};

const BED_X = 1.25;
const BED_TOP = 0.56;
const SPOTS: Array<[number, number]> = [[BED_X, 2.6], [-BED_X, 2.6], [BED_X, 1.2], [-BED_X, 1.2], [BED_X, -0.2], [-BED_X, -0.2], [BED_X, -1.6], [-BED_X, -1.6], [BED_X, -3], [-BED_X, -3]];
const LENGTH = 9;
const HALF_WIDTH = 2.5;
const WALL = 1.35;
const LIME = "#c6ff3d";
const MAGENTA = "#ff4fa8";
const CYAN = "#35d6ff";
const DROPS = 420;

const damp = THREE.MathUtils.damp;

function wallProfile(inset = 0) {
  const width = HALF_WIDTH - inset;
  const points = [new THREE.Vector3(width, 0, 0), new THREE.Vector3(width, WALL, 0)];
  for (let index = 1; index < 16; index += 1) {
    const angle = (index / 16) * Math.PI;
    points.push(new THREE.Vector3(Math.cos(angle) * width, WALL + Math.sin(angle) * (1.75 - inset), 0));
  }
  points.push(new THREE.Vector3(-width, WALL, 0), new THREE.Vector3(-width, 0, 0));
  return points;
}

export class FarmWorld {
  onAnchors: ((anchors: Anchor[]) => void) | null = null;
  onParts: ((anchors: Anchor[]) => void) | null = null;
  onPick: ((plantId: string) => void) | null = null;

  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 160);
  private readonly greenhouse = new THREE.Group();
  private readonly studio = new THREE.Group();
  private readonly crops = new THREE.Group();
  private readonly pedestal = new THREE.Group();
  private readonly deviceStage = new THREE.Group();
  private readonly devices = {} as Record<DeviceId, DeviceModel>;
  private readonly smallDevices: DeviceModel[] = [];
  private readonly wind = { value: 0 };
  private readonly gust = { value: 0.4 };
  private readonly foliage: THREE.MeshStandardMaterial;
  private readonly fruit: THREE.MeshPhysicalMaterial;
  private readonly soilMaterial = new THREE.MeshStandardMaterial({ color: "#5b4028", roughness: 1, vertexColors: true });
  private readonly sky: THREE.ShaderMaterial;
  private readonly glass: THREE.ShaderMaterial;
  private readonly beams: THREE.ShaderMaterial;
  private readonly lampMaterial = new THREE.MeshStandardMaterial({ color: "#2a0d1c", emissive: MAGENTA, emissiveIntensity: 0 });
  private readonly lamps: THREE.PointLight[] = [];
  private readonly sun = new THREE.DirectionalLight("#fff", 1);
  private readonly ambient = new THREE.HemisphereLight("#8fb8ff", "#1b2412", 0.5);
  private readonly tankWater: THREE.Mesh;
  private readonly drops: THREE.Points;
  private readonly dropSeeds: Float32Array;
  private readonly motes: THREE.Points;
  private readonly markers: Array<{ mesh: THREE.Mesh; id: string; height: number }> = [];
  private readonly limeMarker = new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false });
  private readonly amberMarker = new THREE.MeshBasicMaterial({ color: "#ffb020", toneMapped: false });
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly look = new THREE.Vector3();
  private readonly resize: ResizeObserver;
  private readonly visibility: IntersectionObserver;
  private readonly reduced: boolean;

  private state: WorldState = { hour: 19, soil: 40, reservoir: 78, lights: true, fans: false, plants: [] };
  private shown = { hour: 19, soil: 40, reservoir: 78, lights: 0, fans: 0 };
  private plantKey = "";
  private view: ViewName = "hero";
  private shift = new THREE.Vector2(0, 0);
  private cropKey = "";
  private device: DeviceId = "node";
  private explode = 0;
  private explodeShown = 0;
  private turn = 0;
  private turnShown = 0;
  private spin = 0;
  private fade = 0;
  private watering = 0;
  private fanTime = 0;
  private frame = 0;
  private last = 0;
  private time = 0;
  private onScreen = true;
  private quality = 0;
  private slow = 0;
  private size = { width: 1, height: 1 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.foliage = this.swaying(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide })) as THREE.MeshStandardMaterial;
    this.fruit = this.swaying(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 })) as THREE.MeshPhysicalMaterial;

    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color() }, stars: { value: 1 }, time: this.wind },
      vertexShader: "varying vec3 dir; void main(){ dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: `varying vec3 dir; uniform vec3 top; uniform vec3 low; uniform vec3 sun; uniform vec3 sunColor; uniform float stars; uniform float time;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
        void main(){ vec3 d = normalize(dir); float h = clamp(d.y, 0., 1.);
          vec3 c = mix(low, top, pow(h, .36));
          float s = max(dot(d, normalize(sun)), 0.);
          c += sunColor * (pow(s, 900.)*6. + pow(s, 24.)*.35 + pow(s, 4.)*.12);
          vec3 cell = floor(d*170.); float r = hash(cell); vec3 f = fract(d*170.)-.5;
          float star = step(.9965, r) * smoothstep(.45, .0, length(f)) * (.55+.45*sin(time*(1.+r*3.)+r*90.));
          c += vec3(.8,.9,1.) * star * stars * smoothstep(.02,.3,d.y) * 1.4;
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.glass = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { tint: { value: new THREE.Color("#8fd6ff") }, lamp: { value: 0 }, time: this.wind },
      vertexShader: "varying vec3 n; varying vec3 v; varying vec3 p; void main(){ vec4 w = modelMatrix*vec4(position,1.); p = w.xyz; n = normalize(mat3(modelMatrix)*normal); v = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }",
      fragmentShader: `varying vec3 n; varying vec3 v; varying vec3 p; uniform vec3 tint; uniform float lamp; uniform float time;
        void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(v))), 2.6);
          float streak = smoothstep(.93, 1., sin(p.z*1.4 + p.y*2.1 + 1.))*.10;
          vec3 pink = vec3(1.,.31,.66) * lamp * (.004 + .13*f);
          gl_FragColor = vec4(tint*(f*.30 + streak*.35 + .004) + pink, 1.); }`,
    });
    this.beams = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { power: { value: 0 }, time: this.wind },
      vertexShader: "varying vec3 p; varying vec3 n; varying vec3 v; void main(){ vec4 w = modelMatrix*vec4(position,1.); p = position; n = normalize(mat3(modelMatrix)*normal); v = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }",
      fragmentShader: `varying vec3 p; varying vec3 n; varying vec3 v; uniform float power; uniform float time;
        void main(){ float fall = smoothstep(-.75, .75, p.y); float edge = pow(abs(dot(normalize(n), normalize(v))), 1.4);
          float dust = .85 + .15*sin(p.z*7. + time*.7)*sin(p.y*9. - time*.5);
          gl_FragColor = vec4(vec3(1.,.28,.62) * fall*fall * edge * dust * power * .20, 1.); }`,
    });

    const random = seeded(11);
    this.scene.fog = new THREE.FogExp2("#05080a", 0.028);
    this.buildLand(random);
    const parts = this.buildGreenhouse(random);
    this.tankWater = parts.tankWater;

    // Water falling from the drip lines.
    const dropGeometry = new THREE.BufferGeometry();
    dropGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
    this.dropSeeds = Float32Array.from({ length: DROPS }, () => random());
    this.drops = new THREE.Points(dropGeometry, new THREE.PointsMaterial({ color: "#8be9ff", size: 0.035, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: this.dot() }));
    this.drops.frustumCulled = false;
    const moteGeometry = new THREE.BufferGeometry();
    moteGeometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from({ length: 260 * 3 }, (_, index) => index % 3 === 0 ? (random() - 0.5) * 9 : index % 3 === 1 ? random() * 3.6 + 0.2 : (random() - 0.5) * 13), 3));
    this.motes = new THREE.Points(moteGeometry, new THREE.PointsMaterial({ color: "#eaffb0", size: 0.03, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, map: this.dot() }));
    this.greenhouse.add(this.drops, this.motes, this.crops);

    this.buildStudio();
    // Soft studio reflections, so metal and glass look like metal and glass.
    const room = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(room, 0.03).texture;
    room.dispose();
    pmrem.dispose();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
    this.scene.add(this.greenhouse, this.studio, this.ambient, this.sun, this.sun.target);
    this.studio.visible = false;

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.55, 0.86);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.resize = new ResizeObserver(() => this.measure());
    this.resize.observe(canvas);
    this.visibility = new IntersectionObserver(([entry]) => { this.onScreen = entry.isIntersecting; if (this.onScreen) this.start(); });
    this.visibility.observe(canvas);
    document.addEventListener("visibilitychange", this.start);
    canvas.addEventListener("click", this.click);
    this.measure();
    this.jump();
    this.start();
  }

  setState(state: WorldState) {
    if (state.soil - this.state.soil > 6) this.watering = 3.4;
    this.state = state;
    this.syncPlants();
  }

  setView(view: ViewName) {
    if (view === this.view) return;
    const cut = VIEWS[view].stage !== VIEWS[this.view].stage;
    this.view = view;
    if (cut || this.reduced) { this.fade = 1; this.jump(); }
  }

  setCrop(species: PlantSpeciesId) {
    if (this.cropKey === species) return;
    this.cropKey = species;
    this.pedestal.clear();
    const { foliage, fruit, height } = plantGeometry(species, 100, 1);
    const plant = new THREE.Group();
    plant.add(this.mesh(foliage, this.foliage));
    if (fruit) plant.add(this.mesh(fruit, this.fruit));
    const widest = Math.max(foliage.boundingBox?.max.x ?? 0.4, foliage.boundingBox?.max.z ?? 0.4, 0.3);
    plant.scale.setScalar(Math.min(0.98 / height, 0.52 / widest));
    plant.position.y = 0.09;
    this.pedestal.add(plant);
    this.pedestal.scale.setScalar(this.reduced ? 1 : 0.55);
  }

  /** `explode` takes the device apart (0–1); `turn` spins it, in radians. */
  setHardware(device: DeviceId, explode: number, turn = 0) {
    if (device !== this.device && !this.reduced) { this.spin = -1; this.fade = Math.max(this.fade, 0.75); }
    this.device = device;
    this.explode = explode;
    this.turn = turn;
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.frame = -1;
    this.resize.disconnect();
    this.visibility.disconnect();
    document.removeEventListener("visibilitychange", this.start);
    this.canvas.removeEventListener("click", this.click);
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if ("map" in material && material.map instanceof THREE.Texture) material.map.dispose();
          material.dispose();
        }
      }
    });
    this.scene.environment?.dispose();
    this.composer.dispose();
    this.bloom.dispose();
    this.renderer.dispose();
  }

  // ---- Building -----------------------------------------------------------

  private swaying(material: THREE.MeshStandardMaterial) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWind = this.wind;
      shader.uniforms.uGust = this.gust;
      shader.vertexShader = `uniform float uWind; uniform float uGust;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 swayAt = modelMatrix * vec4(position, 1.);
        float bend = position.y * position.y * uGust;
        transformed.x += sin(uWind * 1.7 + swayAt.x * 2. + swayAt.z * 1.3) * bend * .05;
        transformed.z += cos(uWind * 1.3 + swayAt.z * 2.) * bend * .04;`);
      // Leaves let some light through, so their shaded side never goes black.
      shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .07;");
    };
    return material;
  }

  private dot() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const context = canvas.getContext("2d");
    if (context) {
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, "#fff"); gradient.addColorStop(0.35, "rgba(255,255,255,.6)"); gradient.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = gradient; context.fillRect(0, 0, 64, 64);
    }
    return new THREE.CanvasTexture(canvas);
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material, shadow = true) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    return mesh;
  }

  private buildLand(random: () => number) {
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), this.sky));
    // Ploughed field: ridges running to the horizon, flat under the greenhouse.
    const field = new THREE.PlaneGeometry(90, 90, 300, 60).rotateX(-Math.PI / 2);
    const position = field.attributes.position;
    const colors = new Float32Array(position.count * 3);
    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index);
      const z = position.getZ(index);
      const near = THREE.MathUtils.smoothstep(Math.max(Math.abs(x) - 3.6, Math.abs(z) - 6), 0, 1.4);
      const ridge = Math.sin(x * Math.PI / 0.75) * 0.5 + 0.5;
      position.setY(index, near * (ridge * 0.15 - 0.05) + near * Math.sin(z * 0.21 + x * 0.13) * 0.12 - 0.02);
      const tone = 0.035 + ridge * near * 0.035;
      colors.set([tone * 1.25, tone * 1.1, tone * 0.8], index * 3);
    }
    field.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    field.computeVertexNormals();
    this.greenhouse.add(this.mesh(field, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));

    const tuft = plantGeometry("spinach", 60, 3).foliage;
    const tufts = new THREE.InstancedMesh(tuft, this.foliage, 900);
    const matrix = new THREE.Matrix4();
    let placed = 0;
    while (placed < 900) {
      const x = Math.round((random() - 0.5) * 44) * 0.75 * 1 + 0.1875;
      const z = -34 + random() * 46;
      if (Math.abs(x) < 4.6 && z > -7) continue;
      const size = 0.7 + random() * 0.6;
      matrix.compose(new THREE.Vector3(x, 0.1, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * 6.28), new THREE.Vector3(size, size, size));
      tufts.setMatrixAt(placed, matrix);
      placed += 1;
    }
    this.greenhouse.add(tufts);

    for (const [radius, height, color] of [[62, 9, "#0a1216"], [48, 5, "#070c0d"]] as const) {
      const hills = new THREE.CylinderGeometry(radius, radius, 1, 120, 1, true);
      const points = hills.attributes.position;
      for (let index = 0; index < points.count; index += 1) {
        const angle = Math.atan2(points.getZ(index), points.getX(index));
        const rise = (Math.sin(angle * 5 + radius) * 0.35 + Math.sin(angle * 11 + 2) * 0.2 + Math.sin(angle * 23) * 0.08 + 0.75) * height;
        points.setY(index, points.getY(index) > 0 ? rise : -2);
      }
      const ring = new THREE.Mesh(hills, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, fog: false }));
      ring.userData.hills = true;
      this.greenhouse.add(ring);
    }
  }

  private buildGreenhouse(random: () => number) {
    const frame = new THREE.MeshStandardMaterial({ color: "#c9d3d6", roughness: 0.35, metalness: 0.75 });
    const black = new THREE.MeshStandardMaterial({ color: "#101416", roughness: 0.6, metalness: 0.4 });
    const start = -LENGTH / 2;
    const profile = wallProfile();
    const curve = new THREE.CatmullRomCurve3(profile, false, "catmullrom", 0.02);
    const ribs: THREE.BufferGeometry[] = [];
    for (let index = 0; index <= 6; index += 1) ribs.push(new THREE.TubeGeometry(curve, 90, index % 6 === 0 ? 0.045 : 0.026, 8).translate(0, 0, start + (index / 6) * LENGTH));
    for (const index of [1, 5, 9, 13, 17]) ribs.push(new THREE.CylinderGeometry(0.018, 0.018, LENGTH, 6).rotateX(Math.PI / 2).translate(profile[index].x, profile[index].y, 0));
    this.greenhouse.add(this.mesh(mergeGeometries(ribs), frame));

    const steps = curve.getPoints(60);
    const skin = new THREE.PlaneGeometry(1, 1, 60, 12);
    const skinPosition = skin.attributes.position;
    for (let index = 0; index < skinPosition.count; index += 1) {
      const point = steps[index % 61];
      skinPosition.setXYZ(index, point.x, point.y, start + (Math.floor(index / 61) / 12) * LENGTH);
    }
    skin.computeVertexNormals();
    const panels = new THREE.Mesh(skin, this.glass);
    const back = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(steps.map((point) => new THREE.Vector2(point.x, point.y)))), this.glass);
    back.position.z = start;
    this.greenhouse.add(panels, back);

    const floor = this.mesh(new THREE.BoxGeometry(5.2, 0.06, LENGTH + 0.3), new THREE.MeshStandardMaterial({ color: "#15191a", roughness: 0.55, metalness: 0.2 }));
    this.greenhouse.add(floor);
    const strip = new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false });
    for (const x of [-0.55, 0.55]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, LENGTH), strip);
      line.position.set(x, 0.037, 0);
      this.greenhouse.add(line);
    }

    // Raised beds.
    const soil = new THREE.PlaneGeometry(1.06, 7.76, 44, 300).rotateX(-Math.PI / 2);
    const soilPosition = soil.attributes.position;
    const shades = new Float32Array(soilPosition.count * 3);
    for (let index = 0; index < soilPosition.count; index += 1) {
      const lump = random();
      soilPosition.setY(index, lump * 0.026 + Math.sin(soilPosition.getZ(index) * 5.1 + soilPosition.getX(index) * 4) * 0.014 + Math.cos(soilPosition.getX(index) * 2.6) * 0.045);
      const shade = 0.55 + lump * 0.75;
      shades.set([shade, shade, shade], index * 3);
    }
    soil.setAttribute("color", new THREE.BufferAttribute(shades, 3));
    soil.computeVertexNormals();
    const wood = new THREE.MeshStandardMaterial({ color: "#1c2122", roughness: 0.5, metalness: 0.35 });
    const drip = new THREE.MeshStandardMaterial({ color: "#0b0f10", roughness: 0.5 });
    for (const x of [-BED_X, BED_X]) {
      const bed: THREE.BufferGeometry[] = [];
      for (const side of [-0.54, 0.54]) bed.push(new THREE.BoxGeometry(0.06, 0.56, 7.8).translate(x + side, 0.3, -0.2));
      for (const end of [-4.1, 3.7]) bed.push(new THREE.BoxGeometry(1.14, 0.56, 0.06).translate(x, 0.3, end));
      this.greenhouse.add(this.mesh(mergeGeometries(bed), wood));
      const top = this.mesh(soil, this.soilMaterial);
      top.position.set(x, BED_TOP - 0.045, -0.2);
      this.greenhouse.add(top);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.02, 7.8), strip);
      edge.position.set(x - Math.sign(x) * 0.572, 0.5, -0.2);
      this.greenhouse.add(edge);
      for (const side of [-0.2, 0.2]) {
        const line = this.mesh(new THREE.CylinderGeometry(0.014, 0.014, 7.6, 8).rotateX(Math.PI / 2), drip);
        line.position.set(x + side, BED_TOP + 0.05, -0.2);
        this.greenhouse.add(line);
      }
      // Grow light with its hangers and visible beam.
      const lamp = new THREE.Group();
      lamp.add(this.mesh(new THREE.BoxGeometry(0.26, 0.06, 7.2), black));
      const diode = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 7.1), this.lampMaterial);
      diode.position.y = -0.036;
      lamp.add(diode);
      for (const z of [-3, 0, 3]) {
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 4), black);
        wire.position.set(0, 0.36, z);
        lamp.add(wire);
      }
      lamp.position.set(x, 2.02, -0.2);
      const beam = new THREE.CylinderGeometry(0.09, 0.62, 1.5, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, 6);
      const beamMesh = new THREE.Mesh(beam, this.beams);
      beamMesh.position.set(x, 1.24, -0.2);
      this.greenhouse.add(lamp, beamMesh);
      for (const z of [-2.3, 1.9]) {
        const light = new THREE.PointLight("#ff9ccf", 0, 6, 1.5);
        light.position.set(x, 1.85, z);
        this.lamps.push(light);
        this.greenhouse.add(light);
      }
    }

    // Water tank outside the door.
    const tank = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 1.7, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: "#bfefff", transparent: true, opacity: 0.16, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }));
    shell.position.y = 1.02;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 1.64, 48).translate(0, 0.82, 0), new THREE.MeshPhysicalMaterial({ color: "#0b7fb0", emissive: "#0a90c4", emissiveIntensity: 0.22, transparent: true, opacity: 0.82, roughness: 0.08 }));
    water.position.y = 0.2;
    tank.add(shell, water);
    for (const y of [0.16, 1.88]) {
      const cap = this.mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.1, 48), black);
      cap.position.y = y;
      tank.add(cap);
    }
    for (const y of [0.62, 1.04, 1.46]) {
      const mark = new THREE.Mesh(new THREE.TorusGeometry(0.527, 0.006, 6, 60).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false }));
      mark.position.y = y;
      tank.add(mark);
    }
    const pipe = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.45, 0.35, 0), new THREE.Vector3(0.9, 0.3, 0), new THREE.Vector3(1.5, 0.28, -0.1), new THREE.Vector3(1.95, 0.4, -0.35)]), 30, 0.035, 8), black);
    const tankLight = new THREE.PointLight(CYAN, 1.3, 4, 1.8);
    tankLight.position.set(0.3, 1.1, 0.9);
    tank.add(pipe, tankLight);
    tank.position.set(-3.45, 0, 2.7);
    this.greenhouse.add(tank);

    // The three devices, where they would work.
    const spots: Array<[DeviceId, [number, number, number], number, number]> = [["node", [0.98, 1.05, 3.32], -0.3, 0.165], ["flow", [-3.32, 1.2, 3.34], 0.1, 0.24], ["climate", [0, 2.28, -4.2], 0, 0.42]];
    for (const [id, at, turn, size] of spots) {
      const device = buildDevice(id);
      device.group.scale.setScalar(size);
      device.group.position.set(...at);
      device.group.rotation.y = turn;
      this.smallDevices.push(device);
      this.greenhouse.add(device.group);
    }
    return { tankWater: water };
  }

  private buildStudio() {
    const plinth = new THREE.MeshStandardMaterial({ color: "#0c0f10", roughness: 0.35, metalness: 0.5 });
    const base = new THREE.Group();
    const disc = this.mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.1, 96), plinth);
    disc.position.y = -0.02;
    const soil = this.mesh(new THREE.SphereGeometry(0.34, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.18, 1), new THREE.MeshStandardMaterial({ color: "#2a1c11", roughness: 1 }));
    soil.position.y = 0.03;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.008, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false }));
    ring.position.y = 0.035;
    base.add(disc, soil, ring);
    base.name = "crop-base";
    this.studio.add(base, this.pedestal, this.deviceStage);
    for (const id of DEVICE_IDS) {
      this.devices[id] = buildDevice(id);
      this.deviceStage.add(this.devices[id].group);
    }
    const key = new THREE.SpotLight("#fff4e2", 24, 14, 0.7, 0.8, 1.6);
    key.position.set(2.6, 3.6, 3.4);
    const rim = new THREE.SpotLight(MAGENTA, 70, 14, 0.9, 0.9, 1.6);
    rim.position.set(-3.6, 2.2, -2.4);
    const fill = new THREE.SpotLight(CYAN, 34, 14, 0.9, 1, 1.6);
    fill.position.set(3.8, 0.4, -2.6);
    const front = new THREE.PointLight("#e6f2ff", 3.2, 12, 1.4);
    front.position.set(-1.6, 0.6, 3.6);
    this.studio.add(key, rim, fill, front, key.target, rim.target, fill.target);
  }

  private syncPlants() {
    const shown = this.state.plants.slice(0, SPOTS.length);
    const key = shown.map((plant) => `${plant.id}:${plant.speciesId}:${Math.round(plant.growthProgress / 10)}:${plant.attention}`).join("|");
    if (key === this.plantKey) return;
    this.plantKey = key;
    this.crops.clear();
    this.markers.length = 0;
    if (shown.length === 0) return;
    SPOTS.forEach(([x, z], index) => {
      const plant = shown[index % shown.length];
      const { foliage, fruit, height } = plantGeometry(plant.speciesId, plant.growthProgress, index % 3);
      const group = new THREE.Group();
      group.userData.plantId = plant.id;
      group.add(this.mesh(foliage, this.foliage));
      if (fruit) group.add(this.mesh(fruit, this.fruit));
      group.position.set(x, BED_TOP, z);
      group.rotation.y = index * 1.9;
      this.crops.add(group);
      // A second plant of the same kind fills the row.
      const twin = group.clone();
      twin.position.set(x + (index % 4 < 2 ? 0.2 : -0.2), BED_TOP, z - 0.68);
      twin.rotation.y = index * 2.7 + 1;
      twin.scale.setScalar(0.88);
      group.position.x -= index % 4 < 2 ? 0.14 : -0.14;
      this.crops.add(twin);
      // The first plant of each profile carries its marker.
      if (index < shown.length) {
        const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.05).scale(0.8, 1.35, 0.8), plant.attention ? this.amberMarker : this.limeMarker);
        mesh.position.set(group.position.x, BED_TOP + height + 0.17, z);
        this.markers.push({ mesh, id: plant.id, height: mesh.position.y });
        this.crops.add(mesh);
      }
    });
  }

  // ---- Running ------------------------------------------------------------

  private click = (event: MouseEvent) => {
    if (!this.onPick || !this.greenhouse.visible) return;
    const box = this.canvas.getBoundingClientRect();
    this.pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    let hit: THREE.Object3D | null = this.raycaster.intersectObjects(this.crops.children, true)[0]?.object ?? null;
    while (hit && !hit.userData.plantId) hit = hit.parent;
    if (hit) this.onPick(hit.userData.plantId as string);
  };

  private measure() {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    this.size = { width, height };
    const cap = [1.75, 1.1, 0.85, 0.65][this.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(width, height);
    this.camera.aspect = width / height;
    if (this.frame > 0 || this.last) this.jump();
  }

  private goal() {
    const view = VIEWS[this.view];
    const narrow = this.camera.aspect < 0.95;
    const target = new THREE.Vector3(...view.target);
    const position = new THREE.Vector3(...view.position).sub(target).multiplyScalar(narrow ? view.narrowBack ?? 1.2 : 1).add(target);
    const [x, y] = narrow ? view.narrowShift ?? view.shift : view.shift;
    return { position, target, fov: narrow ? view.fov + 8 : view.fov, x, y };
  }

  private jump() {
    const goal = this.goal();
    this.camera.position.copy(goal.position);
    this.look.copy(goal.target);
    this.camera.fov = goal.fov;
    this.shift.set(goal.x, goal.y);
  }

  private start = () => {
    if (this.frame !== 0 || document.hidden || !this.onScreen) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.loop);
  };

  private loop = (now: number) => {
    if (this.frame === -1) return;
    if (document.hidden || !this.onScreen) { this.frame = 0; return; }
    const elapsed = this.last ? now - this.last : 16;
    this.last = now;
    this.judge(elapsed);
    this.step(Math.min(elapsed / 1000, 0.05));
    this.frame = requestAnimationFrame(this.loop);
  };

  /** Lowers the render cost when the device cannot keep up, instead of dropping frames. */
  private judge(elapsed: number) {
    if (elapsed > 400) return;
    this.slow = this.slow * 0.96 + (elapsed > 30 ? 1 : 0) * 0.04;
    if (this.slow < 0.6 || this.quality === 3) return;
    this.slow = 0;
    this.quality += 1;
    if (this.quality >= 2) { this.bloom.enabled = false; this.sun.castShadow = false; }
    this.measure();
  }

  private step(delta: number) {
    const { state, shown } = this;
    const calm = this.reduced;
    this.time += delta;
    this.wind.value = calm ? 0 : this.time;
    // The hour wraps at midnight, so ease along the shorter way round.
    const gap = ((state.hour - shown.hour + 36) % 24) - 12;
    shown.hour = (shown.hour + (calm ? gap : gap * (1 - Math.exp(-delta * 2.2))) + 24) % 24;
    shown.soil = calm ? state.soil : damp(shown.soil, state.soil, 0.9, delta);
    shown.reservoir = calm ? state.reservoir : damp(shown.reservoir, state.reservoir, 1.5, delta);
    shown.lights = calm ? Number(state.lights) : damp(shown.lights, Number(state.lights), 4, delta);
    shown.fans = calm ? 0 : damp(shown.fans, Number(state.fans), 1.2, delta);
    this.gust.value = 0.45 + shown.fans * 1.7;
    this.fade = Math.max(0, this.fade - delta * 2.4);

    const goal = this.goal();
    const pace = calm ? 60 : 1.9;
    const drift = calm ? 0 : 1;
    goal.position.x += Math.sin(this.time * 0.19) * 0.22 * drift;
    goal.position.y += Math.sin(this.time * 0.27) * 0.07 * drift;
    this.camera.position.set(damp(this.camera.position.x, goal.position.x, pace, delta), damp(this.camera.position.y, goal.position.y, pace, delta), damp(this.camera.position.z, goal.position.z, pace, delta));
    this.look.set(damp(this.look.x, goal.target.x, pace, delta), damp(this.look.y, goal.target.y, pace, delta), damp(this.look.z, goal.target.z, pace, delta));
    this.camera.fov = damp(this.camera.fov, goal.fov, pace, delta);
    this.shift.set(damp(this.shift.x, goal.x, pace, delta), damp(this.shift.y, goal.y, pace, delta));
    this.camera.lookAt(this.look);
    const { width, height } = this.size;
    this.camera.setViewOffset(width, height, -this.shift.x * width, -this.shift.y * height, width, height);

    const inStudio = VIEWS[this.view].stage === "studio";
    this.greenhouse.visible = !inStudio;
    this.studio.visible = inStudio;
    if (inStudio) this.stepStudio(delta); else this.stepGreenhouse(delta);
    this.renderer.toneMappingExposure = 1.15 * (1 - THREE.MathUtils.smoothstep(this.fade, 0, 1));
    this.composer.render(delta);
    if (this.onAnchors && !inStudio) this.reportAnchors();
  }

  private stepGreenhouse(delta: number) {
    const { shown } = this;
    const angle = ((shown.hour - 6) / 12) * Math.PI;
    const elevation = Math.sin(angle);
    const day = THREE.MathUtils.smoothstep(elevation, -0.05, 0.45);
    const dusk = Math.exp(-Math.pow(elevation / 0.22, 2));
    const mix = (night: string, twilight: string, noon: string, into: THREE.Color) => into.set(night).lerp(new THREE.Color(noon), day).lerp(new THREE.Color(twilight), dusk * 0.85);
    const sky = this.sky.uniforms;
    mix("#01030a", "#160f3a", "#0f4d86", sky.top.value as THREE.Color);
    mix("#0a1730", "#f0603f", "#9ccfd8", sky.low.value as THREE.Color);
    mix("#8fb4ff", "#ffb070", "#fff2d0", sky.sunColor.value as THREE.Color);
    sky.stars.value = 1 - day;
    const night = elevation < -0.05;
    const direction = night ? new THREE.Vector3(-0.45, 0.5, -0.75) : new THREE.Vector3(Math.cos(angle) * 0.9, Math.max(elevation, 0.06), -0.62);
    (sky.sun.value as THREE.Vector3).copy(direction);
    this.sun.position.copy(direction).normalize().multiplyScalar(18);
    this.sun.color.copy(sky.sunColor.value as THREE.Color);
    this.sun.intensity = night ? 0.9 : 0.8 + day * 3.1;
    this.scene.environmentIntensity = 0.05 + day * 0.22;
    this.bloom.strength = 0.4;
    this.ambient.intensity = 0.42 + day * 1.25 + dusk * 0.25;
    // The dashboard has to stay readable at two in the morning.
    if (this.view === "farm") { this.ambient.intensity += (1 - day) * 0.75; if (night) this.sun.intensity = 1.9; }
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(sky.low.value as THREE.Color).multiplyScalar(0.35 + day * 0.35);
    fog.density = 0.026;
    this.greenhouse.children.forEach((child) => { if (child.userData.hills) ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).color.copy(fog.color).multiplyScalar(0.42); });

    const flicker = this.reduced ? 1 : 0.97 + Math.sin(this.time * 31) * 0.03;
    this.lampMaterial.emissiveIntensity = shown.lights * 5 * flicker;
    this.beams.uniforms.power.value = shown.lights * (1 - day * 0.65);
    this.glass.uniforms.lamp.value = shown.lights * (1 - day * 0.7);
    (this.glass.uniforms.tint.value as THREE.Color).copy(sky.low.value as THREE.Color).lerp(new THREE.Color("#9fdcff"), 0.6);
    for (const lamp of this.lamps) lamp.intensity = shown.lights * 8 * flicker;
    this.soilMaterial.color.set("#7a5638").lerp(new THREE.Color("#22140b"), THREE.MathUtils.smoothstep(shown.soil, 22, 66));
    this.soilMaterial.roughness = 1 - THREE.MathUtils.smoothstep(shown.soil, 45, 75) * 0.45;
    this.tankWater.scale.y = Math.max(0.02, shown.reservoir / 100);
    // The devices animate with the farm: the climate fan only turns while ventilation runs.
    this.fanTime += delta * (0.05 + shown.fans * 2.4);
    this.smallDevices.forEach((device, index) => device.tick(DEVICE_IDS[index] === "climate" ? this.fanTime : DEVICE_IDS[index] === "flow" && this.watering <= 0 ? 0 : this.time));

    this.watering = Math.max(0, this.watering - delta);
    const dropMaterial = this.drops.material as THREE.PointsMaterial;
    dropMaterial.opacity = damp(dropMaterial.opacity, this.watering > 0 ? 1 : 0, 6, delta);
    this.drops.visible = dropMaterial.opacity > 0.02;
    if (this.drops.visible) {
      const position = this.drops.geometry.attributes.position as THREE.BufferAttribute;
      for (let index = 0; index < DROPS; index += 1) {
        const seed = this.dropSeeds[index];
        const life = (this.time * (0.9 + seed * 0.5) + seed * 17) % 1;
        const side = index % 2 ? 1 : -1;
        const spray = Math.sin(seed * 400) * 0.36;
        position.setXYZ(index, side * BED_X + (index % 4 < 2 ? 0.2 : -0.2) + spray * life, BED_TOP + 0.06 + Math.sin(life * Math.PI) * 0.3 * (0.5 + seed), -3.9 + ((seed * 971) % 1) * 7.4);
      }
      position.needsUpdate = true;
    }
    this.motes.rotation.y = this.reduced ? 0 : Math.sin(this.time * 0.05) * 0.12;
    this.motes.position.y = this.reduced ? 0 : Math.sin(this.time * 0.3) * 0.12;
    (this.motes.material as THREE.PointsMaterial).opacity = 0.7 * (1 - day * 0.8);
    for (const marker of this.markers) {
      marker.mesh.visible = this.view === "farm";
      marker.mesh.rotation.y = this.wind.value * 1.5;
      marker.mesh.position.y = marker.height + Math.sin(this.wind.value * 2 + marker.mesh.position.z) * 0.025;
    }
  }

  private stepStudio(delta: number) {
    const sky = this.sky.uniforms;
    (sky.top.value as THREE.Color).set("#000000");
    (sky.low.value as THREE.Color).set("#07100c");
    (sky.sunColor.value as THREE.Color).set("#000000");
    sky.stars.value = 0;
    (this.scene.fog as THREE.FogExp2).density = 0;
    this.sun.intensity = 0;
    this.ambient.intensity = 0.2;
    this.scene.environmentIntensity = 0.42;
    this.bloom.strength = 0.24;
    this.gust.value = 0.3;
    const crop = this.view === "crop";
    this.pedestal.visible = crop;
    const base = this.studio.getObjectByName("crop-base");
    if (base) base.visible = crop;
    this.deviceStage.visible = !crop;
    if (crop) {
      this.pedestal.rotation.y = this.reduced ? 0.4 : this.pedestal.rotation.y + delta * 0.35;
      this.pedestal.scale.setScalar(damp(this.pedestal.scale.x, 1, 7, delta));
      return;
    }
    this.explodeShown = this.reduced ? this.explode : damp(this.explodeShown, this.explode, 5, delta);
    this.turnShown = this.reduced ? this.turn : damp(this.turnShown, this.turn, 5, delta);
    this.spin = damp(this.spin, 0, 2.6, delta);
    const fleet = this.view === "fleet";
    const apart = fleet ? 0 : this.explodeShown;
    DEVICE_IDS.forEach((id, index) => {
      const { group, explode, tick } = this.devices[id];
      group.visible = fleet || id === this.device;
      if (!group.visible) return;
      explode(apart);
      tick(this.reduced ? 0 : this.time);
      const idle = this.reduced ? 0 : Math.sin(this.time * 0.5 + index) * 0.12;
      if (fleet) {
        const narrow = this.camera.aspect < 0.95;
        group.position.set((index - 1) * (narrow ? 1.9 : 3.1), 0, id === "node" ? 0 : -0.6);
        group.rotation.set(0.06, (1 - index) * 0.32 + idle, 0);
        group.scale.setScalar(id === "climate" ? 0.68 : 0.9);
        return;
      }
      group.position.set(0, 0, 0);
      group.rotation.set(0.1 + apart * 0.12, -0.42 - apart * 0.62 + this.turnShown + this.spin * 1.6 + idle * (1 - apart), 0);
      group.scale.setScalar((id === "climate" ? 0.82 : 1.05) * (1 - apart * 0.16));
    });
    if (this.onParts && !fleet) this.reportParts();
  }

  private reportParts() {
    const point = new THREE.Vector3();
    const { width, height } = this.size;
    this.onParts?.(Object.entries(this.devices[this.device].parts).map(([id, object]) => {
      object.getWorldPosition(point).project(this.camera);
      return { id, x: (point.x * 0.5 + 0.5) * width, y: (-point.y * 0.5 + 0.5) * height, visible: point.z < 1 };
    }));
  }

  private reportAnchors() {
    const point = new THREE.Vector3();
    const { width, height } = this.size;
    this.onAnchors?.(this.markers.map(({ mesh, id }) => {
      point.copy(mesh.position).project(this.camera);
      return { id, x: (point.x * 0.5 + 0.5) * width, y: (-point.y * 0.5 + 0.5) * height, visible: point.z < 1 && Math.abs(point.x) < 1.05 && Math.abs(point.y) < 1.05 };
    }));
  }
}
