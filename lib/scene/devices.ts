// Concept models of the X_Farm hardware family, described in docs/hardware.md.
import * as THREE from "three";

export type DeviceId = "node" | "flow" | "climate";
export const DEVICE_IDS: DeviceId[] = ["node", "flow", "climate"];
export const DEVICE_COLORS: Record<DeviceId, string> = { node: "#c6ff3d", flow: "#35d6ff", climate: "#ff4fa8" };

export type DeviceModel = {
  group: THREE.Group;
  /** 0 is assembled, 1 is taken apart. */
  explode: (amount: number) => void;
  tick: (time: number) => void;
  /** Named parts, so the page can pin a label to each one. */
  parts: Record<string, THREE.Object3D>;
};

function hexShape(radius: number, corner: number) {
  const shape = new THREE.Shape();
  const points = Array.from({ length: 6 }, (_, index) => {
    const angle = (index / 6) * Math.PI * 2 + Math.PI / 6;
    return new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });
  points.forEach((point, index) => {
    const before = points[(index + 5) % 6];
    const after = points[(index + 1) % 6];
    const enter = point.clone().add(before.clone().sub(point).setLength(corner));
    const leave = point.clone().add(after.clone().sub(point).setLength(corner));
    if (index === 0) shape.moveTo(enter.x, enter.y); else shape.lineTo(enter.x, enter.y);
    shape.quadraticCurveTo(point.x, point.y, leave.x, leave.y);
  });
  shape.closePath();
  return shape;
}

function slab(radius: number, depth: number, corner: number, bevel: number, hole?: number) {
  const shape = hexShape(radius - bevel, corner);
  if (hole) shape.holes.push(new THREE.Path(hexShape(hole, corner * 0.8).getPoints(10).reverse()));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 14 });
  geometry.translate(0, 0, -depth / 2 + bevel);
  return geometry;
}

function screenTexture(id: DeviceId) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const context = canvas.getContext("2d");
  const color = DEVICE_COLORS[id];
  if (context) {
    context.fillStyle = "#020403";
    context.fillRect(0, 0, 512, 512);
    context.strokeStyle = context.fillStyle = color;
    context.lineWidth = 16;
    context.lineCap = context.lineJoin = "round";
    context.textAlign = "center";
    if (id === "node") {
      // The plant face from the brief: two eyes, a smile, and a sprout on top.
      for (const x of [196, 316]) { context.beginPath(); context.roundRect(x - 15, 214, 30, 58, 15); context.fill(); }
      context.beginPath(); context.arc(256, 278, 62, 0.25 * Math.PI, 0.75 * Math.PI); context.stroke();
      context.beginPath(); context.moveTo(256, 172); context.lineTo(256, 138); context.bezierCurveTo(200, 140, 190, 104, 192, 88); context.bezierCurveTo(240, 88, 256, 110, 256, 138); context.bezierCurveTo(258, 112, 284, 96, 318, 98); context.bezierCurveTo(316, 130, 290, 142, 256, 138); context.stroke();
      context.font = "700 54px sans-serif"; context.fillText("52%", 256, 420);
    } else if (id === "flow") {
      context.beginPath(); context.moveTo(256, 120); context.bezierCurveTo(256, 120, 168, 210, 168, 268); context.arc(256, 268, 88, Math.PI, 0, true); context.bezierCurveTo(344, 210, 256, 120, 256, 120); context.stroke();
      context.font = "700 54px sans-serif"; context.fillText("78%", 256, 440);
    } else {
      for (let blade = 0; blade < 3; blade += 1) {
        context.save(); context.translate(256, 236); context.rotate((blade / 3) * Math.PI * 2);
        context.beginPath(); context.moveTo(0, -14); context.bezierCurveTo(-60, -50, -40, -116, 14, -112); context.bezierCurveTo(50, -84, 34, -40, 0, -14); context.stroke(); context.restore();
      }
      context.font = "700 54px sans-serif"; context.fillText("24°", 262, 430);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function boardTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#07180f";
    context.fillRect(0, 0, 512, 512);
    context.strokeStyle = "#1f5a37";
    context.lineWidth = 4;
    for (let index = 0; index < 46; index += 1) {
      let x = (index * 83) % 512;
      let y = (index * 137) % 512;
      context.beginPath(); context.moveTo(x, y);
      for (let step = 0; step < 4; step += 1) {
        const long = 24 + ((index * 31 + step * 47) % 70);
        if ((index + step) % 3 === 0) { x += long; y += long; } else if ((index + step) % 2) x += long; else y -= long;
        context.lineTo(x, y);
      }
      context.stroke();
      context.fillStyle = "#c9a64a"; context.beginPath(); context.arc(x, y, 6, 0, 7); context.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

type Finish = { shell: THREE.Material; dark: THREE.Material; metal: THREE.Material; glow: THREE.MeshStandardMaterial; clear: THREE.Material };

function solid(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function screw(metal: THREE.Material, x: number, y: number, z: number) {
  const group = new THREE.Group();
  group.add(solid(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20).rotateX(Math.PI / 2), metal));
  group.position.set(x, y, z);
  return group;
}

/** Light that travels along a hose, so it reads as moving water. */
function flowMaterial(color: string, time: { value: number }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color(color) }, time },
    vertexShader: "varying vec2 at; void main(){ at = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec2 at; uniform vec3 color; uniform float time; void main(){ float pulse = pow(.5+.5*sin(at.x*22. - time*7.), 5.); gl_FragColor = vec4(color*(.10 + pulse*.8), 1.); }",
  });
}

function circuitBoard({ dark, metal, glow }: Finish) {
  const board = new THREE.Group();
  board.add(solid(slab(0.8, 0.03, 0.16, 0), new THREE.MeshStandardMaterial({ color: "#0d3a22", roughness: 0.6 })));
  board.add(solid(new THREE.CircleGeometry(0.7, 6, Math.PI / 6), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.45, metalness: 0.3 }), 0, 0, 0.017));
  const chips: Array<[number, number, number, number, number, THREE.Material]> = [
    [0, 0.14, 0.34, 0.26, 0.05, metal], [-0.36, -0.12, 0.17, 0.17, 0.035, dark], [0.34, -0.14, 0.2, 0.12, 0.04, dark],
    [0.02, -0.28, 0.14, 0.14, 0.03, dark], [-0.32, 0.26, 0.1, 0.18, 0.06, metal], [0.38, 0.2, 0.05, 0.05, 0.03, glow],
    [0, -0.55, 0.2, 0.1, 0.07, metal], [-0.17, -0.44, 0.06, 0.04, 0.02, metal], [0.19, -0.42, 0.06, 0.04, 0.02, metal],
  ];
  for (const [x, y, width, height, depth, material] of chips) board.add(solid(new THREE.BoxGeometry(width, height, depth), material, x, y, 0.017 + depth / 2));
  for (let row = 0; row < 16; row += 1) board.add(solid(new THREE.BoxGeometry(0.025, 0.014, 0.012), metal, -0.52 + (row % 8) * 0.045, 0.02 + Math.floor(row / 8) * 0.05, 0.022));
  return board;
}

export function buildDevice(id: DeviceId): DeviceModel {
  const color = DEVICE_COLORS[id];
  const group = new THREE.Group();
  const parts: Record<string, THREE.Object3D> = {};
  const layers: Array<{ object: THREE.Object3D; home: THREE.Vector3; travel: THREE.Vector3 }> = [];
  const spinning: Array<{ object: THREE.Object3D; axis: "x" | "z"; speed: number }> = [];
  const clock = { value: 0 };
  // Lime and cyan look brighter than pink at the same strength.
  const strength = id === "climate" ? 1.6 : id === "flow" ? 0.85 : 0.72;
  const finish: Finish = {
    shell: new THREE.MeshPhysicalMaterial({ color: "#0c0f10", roughness: 0.42, metalness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: "#0b0d0e", roughness: 0.65, metalness: 0.3 }),
    metal: new THREE.MeshStandardMaterial({ color: "#c3cbce", roughness: 0.22, metalness: 1 }),
    glow: new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: 0.4 }),
    clear: new THREE.MeshPhysicalMaterial({ color: "#dff8ff", transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  };
  const { shell, dark, metal, glow, clear } = finish;
  const add = (name: string, object: THREE.Object3D, z: number, travel: [number, number, number]) => {
    object.position.z += z;
    layers.push({ object, home: object.position.clone(), travel: new THREE.Vector3(...travel) });
    parts[name] = object;
    group.add(object);
  };

  // The shared front: glass, screen, light ring, hexagonal body, circuit board.
  const face = new THREE.Group();
  face.add(solid(slab(0.6, 0.03, 0.12, 0.008), new THREE.MeshPhysicalMaterial({ color: "#030404", roughness: 0.06, clearcoat: 1 })));
  const display = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74), new THREE.MeshBasicMaterial({ map: screenTexture(id) }));
  display.position.z = 0.0165;
  face.add(display);
  add("screen", face, 0.2, [0, 0, 1.75]);
  add("ring", solid(slab(0.72, 0.05, 0.15, 0.014, 0.61), glow), 0.19, [0, 0, 1.25]);
  const body = new THREE.Group();
  body.add(solid(slab(0.96, 0.2, 0.2, 0.05, 0.7), shell));
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2;
    const line = solid(new THREE.BoxGeometry(0.012, 0.3, 0.012), glow, Math.cos(angle) * 0.805, Math.sin(angle) * 0.805, -0.02);
    line.rotation.z = angle;
    if (index % 3 === 0) body.add(line);
  }
  add("body", body, 0.1, [0, 0, 0.75]);
  add("board", circuitBoard(finish), 0.02, [0, 0, 0.1]);

  if (id === "node") {
    const cell = new THREE.Group();
    cell.add(solid(new THREE.CylinderGeometry(0.13, 0.13, 0.86, 32).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: "#2b3236", roughness: 0.35, clearcoat: 0.6 })));
    cell.add(solid(new THREE.CylinderGeometry(0.132, 0.132, 0.1, 32).rotateZ(Math.PI / 2), glow, -0.22));
    cell.add(solid(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 20).rotateZ(Math.PI / 2), metal, 0.45));
    add("battery", cell, -0.14, [0, 0, -0.6]);
    const back = new THREE.Group();
    back.add(solid(slab(0.96, 0.22, 0.2, 0.05), shell));
    for (const [x, y] of [[0.6, 0.3], [-0.6, 0.3], [0.6, -0.3], [-0.6, -0.3]]) back.add(screw(metal, x, y, -0.115));
    add("back", back, -0.14, [0, 0, -1.35]);
    // Light and UV sensor under a clear dome.
    const dome = new THREE.Group();
    dome.add(solid(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 40), shell), solid(new THREE.SphereGeometry(0.17, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), clear, 0, 0.05), solid(new THREE.BoxGeometry(0.11, 0.02, 0.11), glow, 0, 0.065));
    dome.position.y = 0.92;
    add("dome", dome, -0.03, [0, 0.42, 0]);
    // Air sensors sit inside stacked rings: air passes, sun and rain do not.
    const shield = new THREE.Group();
    for (let ring = 0; ring < 5; ring += 1) shield.add(solid(new THREE.CylinderGeometry(0.3 - ring * 0.012, 0.36 - ring * 0.012, 0.035, 48), shell, 0, -ring * 0.085));
    shield.add(solid(new THREE.CylinderGeometry(0.17, 0.17, 0.36, 24), dark, 0, -0.17));
    shield.position.y = -0.95;
    add("shield", shield, -0.05, [0, -0.3, 0]);
    const stem = new THREE.Group();
    stem.add(solid(new THREE.CylinderGeometry(0.045, 0.045, 0.75, 20), metal, 0, -0.3));
    stem.add(solid(new THREE.BoxGeometry(0.44, 0.36, 0.15), shell, 0, -0.78));
    stem.add(solid(new THREE.BoxGeometry(0.44, 0.018, 0.155), glow, 0, -0.68));
    for (const x of [-0.15, -0.05, 0.05, 0.15]) stem.add(solid(new THREE.CylinderGeometry(0.015, 0.003, 0.78, 12), metal, x, -1.32));
    stem.position.y = -1.32;
    add("probe", stem, -0.05, [0, -0.62, 0]);
  } else if (id === "flow") {
    const pump = new THREE.Group();
    pump.add(solid(new THREE.CylinderGeometry(0.2, 0.2, 0.62, 40).rotateZ(Math.PI / 2), metal, -0.1), solid(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 40).rotateZ(Math.PI / 2), dark, 0.32));
    for (const x of [-0.3, -0.14, 0.02]) pump.add(solid(new THREE.TorusGeometry(0.203, 0.012, 8, 40).rotateY(Math.PI / 2), dark, x));
    add("pump", pump, -0.2, [0, 0, -0.75]);
    const back = new THREE.Group();
    back.add(solid(slab(0.96, 0.34, 0.2, 0.05), shell));
    for (const [x, y] of [[0.6, 0.3], [-0.6, 0.3], [0.6, -0.3], [-0.6, -0.3]]) back.add(screw(metal, x, y, -0.175));
    add("back", back, -0.2, [0, 0, -1.7]);
    // Clear chamber with a turbine: water turning it is what counts the litres.
    const meter = new THREE.Group();
    meter.add(solid(new THREE.CylinderGeometry(0.33, 0.33, 0.52, 56, 1, true), clear));
    for (const y of [-0.28, 0.28]) meter.add(solid(new THREE.CylinderGeometry(0.37, 0.37, 0.07, 56), shell, 0, y));
    meter.add(solid(new THREE.CylinderGeometry(0.31, 0.31, 0.5, 48), new THREE.MeshPhysicalMaterial({ color: "#0c8fc0", emissive: "#0aa7e0", emissiveIntensity: 0.22, transparent: true, opacity: 0.45, roughness: 0.05, depthWrite: false })));
    const turbine = new THREE.Group();
    for (let blade = 0; blade < 6; blade += 1) {
      const wing = solid(new THREE.BoxGeometry(0.08, 0.2, 0.02), metal, 0, 0.13);
      wing.rotation.y = 0.6;
      const arm = new THREE.Group();
      arm.add(wing);
      arm.rotation.z = (blade / 6) * Math.PI * 2;
      turbine.add(arm);
    }
    turbine.add(solid(new THREE.SphereGeometry(0.06, 20, 14), glow));
    spinning.push({ object: turbine, axis: "z", speed: 7 });
    meter.add(turbine);
    meter.position.y = -1.18;
    add("meter", meter, -0.08, [0, -0.32, 0]);
    const valves = new THREE.Group();
    const water = flowMaterial(color, clock);
    for (const side of [-1, 1]) {
      valves.add(solid(new THREE.BoxGeometry(0.26, 0.24, 0.24), shell, side * 0.42, 0), solid(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 28), metal, side * 0.42, 0.18), solid(new THREE.BoxGeometry(0.27, 0.016, 0.245), glow, side * 0.42, 0.04));
      const path = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 0.42, -0.1, 0), new THREE.Vector3(side * 0.44, -0.42, 0.03), new THREE.Vector3(side * 0.86, -0.72, 0.16), new THREE.Vector3(side * 1.35, -0.62, 0.05), new THREE.Vector3(side * 1.95, -0.86, -0.2)]);
      valves.add(solid(new THREE.TubeGeometry(path, 70, 0.07, 14), clear), new THREE.Mesh(new THREE.TubeGeometry(path, 70, 0.045, 10), water));
      valves.add(solid(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 16).rotateZ(Math.PI / 2), metal, side * 0.24, 0));
    }
    valves.position.y = -1.68;
    add("valves", valves, -0.08, [0, -0.62, 0]);
  } else {
    // One large fan around the hexagonal hub, and a grow light bar underneath.
    const fan = new THREE.Group();
    const rotor = new THREE.Group();
    for (let blade = 0; blade < 9; blade += 1) {
      const shape = new THREE.Shape();
      shape.moveTo(-0.1, 0.7); shape.bezierCurveTo(-0.28, 1, -0.2, 1.3, 0.02, 1.5); shape.lineTo(0.3, 1.44); shape.bezierCurveTo(0.16, 1.2, 0.12, 0.95, 0.16, 0.7); shape.closePath();
      const wing = solid(new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), shell);
      wing.rotation.y = 0.24;
      const arm = new THREE.Group();
      arm.add(wing);
      arm.rotation.z = (blade / 9) * Math.PI * 2;
      rotor.add(arm);
    }
    rotor.add(solid(new THREE.CylinderGeometry(0.76, 0.76, 0.1, 64).rotateX(Math.PI / 2), dark));
    spinning.push({ object: rotor, axis: "z", speed: -5 });
    fan.add(rotor);
    add("fan", fan, -0.22, [0, 0, -0.55]);
    const duct = new THREE.Group();
    duct.add(solid(new THREE.LatheGeometry([[1.56, -0.2], [1.72, -0.22], [1.78, -0.1], [1.78, 0.1], [1.7, 0.22], [1.6, 0.2], [1.56, 0.1], [1.56, -0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 120).rotateX(Math.PI / 2), shell));
    duct.add(solid(new THREE.TorusGeometry(1.65, 0.018, 12, 160), glow, 0, 0, 0.215));
    for (let spoke = 0; spoke < 3; spoke += 1) {
      const bar = solid(new THREE.BoxGeometry(0.09, 0.92, 0.05), shell, Math.sin((spoke / 3) * Math.PI * 2) * 1.16, Math.cos((spoke / 3) * Math.PI * 2) * 1.16, -0.14);
      bar.rotation.z = -(spoke / 3) * Math.PI * 2;
      duct.add(bar);
    }
    add("duct", duct, -0.18, [0, 0, -1.25]);
    const light = new THREE.Group();
    light.add(solid(new THREE.BoxGeometry(3.5, 0.13, 0.3), shell));
    for (let fin = 0; fin < 30; fin += 1) light.add(solid(new THREE.BoxGeometry(0.018, 0.08, 0.28), metal, -1.6 + fin * 0.11, 0.1));
    for (let diode = 0; diode < 26; diode += 1) light.add(solid(new THREE.BoxGeometry(0.075, 0.02, 0.1), glow, -1.56 + diode * 0.125, -0.07));
    for (const x of [-0.7, 0.7]) light.add(solid(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 12), metal, x, 0.24));
    light.position.y = -2.08;
    add("light", light, -0.18, [0, -0.45, 0]);
  }

  return {
    group,
    parts,
    explode(amount) { for (const { object, home, travel } of layers) object.position.copy(home).addScaledVector(travel, amount); },
    tick(time) {
      clock.value = time;
      glow.emissiveIntensity = strength * (1 + Math.sin(time * 2.2) * 0.18);
      for (const { object, axis, speed } of spinning) object.rotation[axis] = time * speed;
    },
  };
}
