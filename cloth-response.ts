import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RGBAFormat,
  DoubleSide,
  Vector3,
} from 'three';
import { flagSurface, hoistPivot } from './flag-surface';

const columns = 27;
const rows = 21;
const count = columns * rows;
const timeStep = 1 / 120;
const solverPasses = 6;
const fringeLength = 0.13;
const down = new Vector3(0, -1, 0);

type Binding = {
  corners: number[];
  weights: number[];
};
type Grip = Binding & { target: Vector3; goal: Vector3 };

function binding(u: number, v: number): Binding {
  const x = Math.max(0, Math.min(1, u)) * (columns - 1);
  const y = Math.max(0, Math.min(1, v)) * (rows - 1);
  const col = Math.min(columns - 2, Math.floor(x));
  const row = Math.min(rows - 2, Math.floor(y));
  const a = row * columns + col;
  const tx = x - col,
    ty = y - row;
  return {
    corners: [a, a + 1, a + columns, a + columns + 1],
    weights: [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty],
  };
}

function sample(
  points: Float32Array,
  { corners, weights }: Binding,
  out: Vector3,
) {
  out.set(0, 0, 0);
  for (let j = 0; j < 4; j++) {
    const i = corners[j] * 3,
      w = weights[j];
    out.x += points[i] * w;
    out.y += points[i + 1] * w;
    out.z += points[i + 2] * w;
  }
  return out;
}

const vector = new Vector3();

// The lattice simulates the silk. Both the flag and its sewn detail sample
// the same deformation, while the collider uses the current lattice positions.
export const clothShader = `
attribute vec3 _cloth;
attribute vec3 clothOffset;
uniform sampler2D clothDelta;
uniform sampler2D clothRotation;
uniform sampler2D fringeRotation;

vec4 mixClothRotation(vec4 a, vec4 b, float t) {
  // q and -q are the same orientation. Blend the shortest arc across a fold.
  return mix(a, dot(a, b) < 0. ? -b : b, t);
}

vec4 sampleCloth(sampler2D field, bool rotations) {
  vec2 p = clamp(_cloth.xy, 0., 1.) * vec2(${columns - 1}., ${rows - 1}.);
  ivec2 a = min(ivec2(p), ivec2(${columns - 2}, ${rows - 2}));
  vec2 t = p - vec2(a);
  vec4 q00 = texelFetch(field, a, 0);
  vec4 q10 = texelFetch(field, a + ivec2(1, 0), 0);
  vec4 q01 = texelFetch(field, a + ivec2(0, 1), 0);
  vec4 q11 = texelFetch(field, a + ivec2(1, 1), 0);
  if (rotations) {
    return normalize(mixClothRotation(
      mixClothRotation(q00, q10, t.x),
      mixClothRotation(q01, q11, t.x), t.y));
  }
  return mix(mix(q00, q10, t.x), mix(q01, q11, t.x), t.y);
}

vec4 sampleFringe(vec4 clothFrame) {
  float x = clamp(_cloth.x, 0., 1.) * ${columns - 1}.;
  int a = min(int(x), ${columns - 2});
  vec4 hanging = mixClothRotation(
    texelFetch(fringeRotation, ivec2(a, 0), 0),
    texelFetch(fringeRotation, ivec2(a + 1, 0), 0), x - float(a));
  return normalize(mixClothRotation(clothFrame, hanging, smoothstep(0., .47, _cloth.z)));
}

vec3 rotateWithCloth(vec3 v, vec4 q) {
  return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
`;

export class ClothSimulation {
  readonly rest = new Float32Array(count * 3);
  readonly positions = new Float32Array(count * 3);
  readonly delta = new DataTexture(
    new Float32Array(count * 4),
    columns,
    rows,
    RGBAFormat,
    FloatType,
  );
  readonly rotation = new DataTexture(
    new Float32Array(count * 4),
    columns,
    rows,
    RGBAFormat,
    FloatType,
  );
  readonly fringe = new DataTexture(
    new Float32Array(columns * 4),
    columns,
    1,
    RGBAFormat,
    FloatType,
  );
  readonly collider: Mesh<BufferGeometry, MeshBasicMaterial>;

  private readonly fringeTips = new Float32Array(columns * 3);
  private readonly previousTips = new Float32Array(columns * 3);
  private readonly fringeDirection = new Vector3();
  private readonly previous = new Float32Array(count * 3);
  private readonly mass = new Float32Array(count);
  private readonly restFrames = new Float32Array(count * 4);
  private readonly frame = new Quaternion();
  private readonly inverseRest = new Quaternion();
  private readonly basis = new Matrix4();
  private readonly along = new Vector3();
  private readonly up = new Vector3();
  private readonly normal = new Vector3();
  private readonly foldHeads = new Int16Array(8192);
  private readonly foldNext = new Int16Array(count);
  private foldGrace = 0;
  private readonly constraints: {
    a: number;
    b: number;
    distance: number;
    stretch: number;
    compression: number;
  }[] = [];
  private grip:
    | (Grip & {
        origin: Vector3;
        anchor: Vector3;
        reach: number;
        travel: number;
      })
    | null = null;
  private accumulator = 0;
  private time = 0;

  constructor() {
    const uv = new Float32Array(count * 2);
    const triangles: number[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const i = row * columns + col;
        const u = col / (columns - 1),
          v = row / (rows - 1);
        flagSurface(u, v, vector)
          .sub(hoistPivot)
          .toArray(this.rest, i * 3);
        uv.set([u, v], i * 2);
        // A fixed line through the model's origin is the hoist constraint.
        this.mass[i] = col === 0 ? 0 : 1;
        if (col < columns - 1 && row < rows - 1)
          triangles.push(
            i,
            i + 1,
            i + columns,
            i + columns,
            i + 1,
            i + columns + 1,
          );
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const i = row * columns + col;
        this.surfaceFrame(this.rest, i)!.toArray(this.restFrames, i * 4);
        if (col + 1 < columns) this.connect(i, i + 1, 0.96, 0.74);
        if (row + 1 < rows) this.connect(i, i + columns, 0.96, 0.74);
        if (row + 1 < rows && col + 1 < columns)
          this.connect(i, i + columns + 1, 0.63, 0.52);
        if (row + 1 < rows && col > 0)
          this.connect(i, i + columns - 1, 0.63, 0.52);
        if (col + 2 < columns) this.connect(i, i + 2, 0.24, 0.16);
        if (row + 2 < rows) this.connect(i, i + columns * 2, 0.24, 0.16);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(this.positions, 3));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    geometry.setIndex(triangles);
    this.positions.set(this.rest);
    geometry.computeBoundingSphere();
    geometry.boundingSphere!.radius += 2;
    this.collider = new Mesh(
      geometry,
      new MeshBasicMaterial({ side: DoubleSide }),
    );
    this.reset();
  }

  private connect(a: number, b: number, stretch: number, compression: number) {
    const p = this.rest,
      i = a * 3,
      j = b * 3;
    const distance = Math.hypot(
      p[i] - p[j],
      p[i + 1] - p[j + 1],
      p[i + 2] - p[j + 2],
    );
    this.constraints.push({ a, b, distance, stretch, compression });
  }

  private surfaceFrame(points: Float32Array, i: number) {
    const col = i % columns,
      row = Math.floor(i / columns);
    const left = (col === 0 ? i : i - 1) * 3;
    const right = (col === columns - 1 ? i : i + 1) * 3;
    const bottom = (row === 0 ? i : i - columns) * 3;
    const top = (row === rows - 1 ? i : i + columns) * 3;
    this.along
      .fromArray(points, right)
      .sub(this.normal.fromArray(points, left))
      .normalize();
    this.up.fromArray(points, top).sub(this.normal.fromArray(points, bottom));
    this.normal.crossVectors(this.along, this.up);
    if (this.normal.lengthSq() < 0.000025) return null;
    this.normal.normalize();
    this.up.crossVectors(this.normal, this.along);
    return this.frame.setFromRotationMatrix(
      this.basis.makeBasis(this.along, this.up, this.normal),
    );
  }

  private updateField() {
    const offset = this.delta.image.data as Float32Array;
    const rotation = this.rotation.image.data as Float32Array;
    for (let i = 0; i < count; i++) {
      const xyz = i * 3,
        rgba = i * 4;
      for (let axis = 0; axis < 3; axis++)
        offset[rgba + axis] =
          this.positions[xyz + axis] - this.rest[xyz + axis];
      this.inverseRest.fromArray(this.restFrames, rgba).invert();
      const face = this.surfaceFrame(this.positions, i);
      if (!face) continue;
      const q = face.multiply(this.inverseRest).normalize();
      if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      q.toArray(rotation, rgba);
    }
    const fringeFrames = this.fringe.image.data as Float32Array;
    for (let i = 0; i < columns; i++) {
      this.directionFromHem(i * 3).normalize();
      this.frame
        .setFromUnitVectors(down, this.fringeDirection)
        .toArray(fringeFrames, i * 4);
    }
    this.delta.needsUpdate =
      this.rotation.needsUpdate =
      this.fringe.needsUpdate =
        true;
  }

  private constrainGrip(grip: Grip, strength: number) {
    sample(this.positions, grip, vector).sub(grip.target);
    let total = 0;
    for (let j = 0; j < 4; j++)
      total += grip.weights[j] ** 2 * this.mass[grip.corners[j]];
    if (total < 0.025) return;
    for (let j = 0; j < 4; j++) {
      const node = grip.corners[j],
        offset = node * 3;
      const correction = (strength * grip.weights[j] * this.mass[node]) / total;
      this.positions[offset] -= vector.x * correction;
      this.positions[offset + 1] -= vector.y * correction;
      this.positions[offset + 2] -= vector.z * correction;
    }
  }

  private step() {
    const p = this.positions,
      old = this.previous,
      rest = this.rest;
    this.time += timeStep;
    for (let node = 0; node < count; node++) {
      if (this.mass[node] === 0) continue;
      const i = node * 3;
      const free = (node % columns) / (columns - 1);
      // The authored drape is the pre-tensioned equilibrium. Gravity and a
      // damped restoring force bring the displaced cloth back to that drape.
      const air =
        free *
        (1.15 * Math.sin(this.time * 2 - rest[i] * 1.7 + rest[i + 1] * 0.6));
      for (let axis = 0; axis < 3; axis++) {
        const j = i + axis;
        const acc =
          (rest[j] - p[j]) * (axis === 1 ? 31 : 22) +
          (axis === 1 ? -0.95 * free : axis === 2 ? air : 0);
        const current = p[j];
        p[j] += (p[j] - old[j]) * 0.95 + acc * timeStep ** 2;
        old[j] = current;
      }
    }
    if (this.grip) {
      // Limit the speed of a fast reversal before feeding it to the solver.
      vector.subVectors(this.grip.goal, this.grip.target).multiplyScalar(0.34);
      this.grip.target.add(vector.clampLength(0, 0.082));
    }
    for (let pass = 0; pass < solverPasses; pass++) {
      if (this.grip && pass < solverPasses - 2)
        this.constrainGrip(this.grip, 0.7);
      for (const edge of this.constraints) {
        const a = edge.a * 3,
          b = edge.b * 3;
        const wa = this.mass[edge.a],
          wb = this.mass[edge.b];
        if (wa + wb === 0) continue;
        const x = p[a] - p[b],
          y = p[a + 1] - p[b + 1],
          z = p[a + 2] - p[b + 2];
        const length = Math.sqrt(x * x + y * y + z * z);
        if (length < 0.0001) continue;
        const stiffness =
          length > edge.distance ? edge.stretch : edge.compression;
        const scale = ((1 - edge.distance / length) * stiffness) / (wa + wb);
        p[a] -= x * scale * wa;
        p[a + 1] -= y * scale * wa;
        p[a + 2] -= z * scale * wa;
        p[b] += x * scale * wb;
        p[b + 1] += y * scale * wb;
        p[b + 2] += z * scale * wb;
      }
    }
    if (this.grip || this.foldGrace > 0) {
      this.separateFold();
      if (!this.grip) this.foldGrace--;
    }
    this.swingFringe();
  }

  private directionFromHem(i: number) {
    return this.fringeDirection.set(
      this.fringeTips[i] - this.positions[i],
      this.fringeTips[i + 1] - this.positions[i + 1],
      this.fringeTips[i + 2] - this.positions[i + 2],
    );
  }

  private swingFringe() {
    const tip = this.fringeTips,
      old = this.previousTips,
      hem = this.positions;
    for (let col = 0; col < columns; col++) {
      const i = col * 3;
      for (let axis = 0; axis < 3; axis++) {
        const j = i + axis,
          current = tip[j];
        const acceleration =
          axis === 1
            ? -9.8
            : axis === 2
              ? 0.38 * Math.sin(this.time * 4 - col * 0.42)
              : 0;
        tip[j] += (current - old[j]) * 0.89 + acceleration * timeStep ** 2;
        old[j] = current;
      }
      const direction = this.directionFromHem(i);
      // Keep the threads below their hem so they bend instead of punching
      // through the silk when the attachment moves down faster than the tips.
      direction.y = Math.min(direction.y, -0.036);
      direction.setLength(fringeLength);
      tip[i] = hem[i] + direction.x;
      tip[i + 1] = hem[i + 1] + direction.y;
      tip[i + 2] = hem[i + 2] + direction.z;
    }
  }

  private separateFold() {
    // Approximate fabric thickness in the low-resolution lattice. Adjacent
    // cloth points belong to the same patch and may compress into a crease.
    const heads = this.foldHeads,
      next = this.foldNext,
      p = this.positions;
    const spacing = 0.088;
    const slot = (x: number, y: number, z: number) =>
      ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (heads.length - 1);
    heads.fill(-1);
    for (let i = 0; i < count; i++) {
      const a = i * 3,
        wi = this.mass[i];
      const x = Math.floor(p[a] / spacing);
      const y = Math.floor(p[a + 1] / spacing);
      const z = Math.floor(p[a + 2] / spacing);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            for (
              let j = heads[slot(x + dx, y + dy, z + dz)];
              j !== -1;
              j = next[j]
            ) {
              const wj = this.mass[j];
              if (
                wi + wj === 0 ||
                (Math.abs((i % columns) - (j % columns)) <= 2 &&
                  Math.abs(Math.floor(i / columns) - Math.floor(j / columns)) <=
                    2)
              )
                continue;
              const b = j * 3;
              const ax = p[a] - p[b],
                ay = p[a + 1] - p[b + 1],
                az = p[a + 2] - p[b + 2];
              const d2 = ax * ax + ay * ay + az * az;
              if (d2 >= spacing * spacing || d2 <= 1e-10) continue;
              const scale = (spacing / Math.sqrt(d2) - 1) / (wi + wj);
              p[a] += ax * scale * wi;
              p[b] -= ax * scale * wj;
              p[a + 1] += ay * scale * wi;
              p[b + 1] -= ay * scale * wj;
              p[a + 2] += az * scale * wi;
              p[b + 2] -= az * scale * wj;
            }
          }
        }
      }
      const key = slot(
        Math.floor(p[a] / spacing),
        Math.floor(p[a + 1] / spacing),
        Math.floor(p[a + 2] / spacing),
      );
      next[i] = heads[key];
      heads[key] = i;
    }
  }

  bindMesh(geometry: BufferGeometry) {
    const coords = geometry.getAttribute('_cloth');
    const position = geometry.getAttribute('position');
    const offsets = new Float32Array(position.count * 3);
    const base = new Vector3();
    for (let i = 0; i < position.count; i++) {
      sample(this.rest, binding(coords.getX(i), coords.getY(i)), base);
      vector
        .fromBufferAttribute(position, i)
        .sub(base)
        .toArray(offsets, i * 3);
    }
    geometry.setAttribute('clothOffset', new BufferAttribute(offsets, 3));
  }

  grab(u: number, v: number) {
    const bind = binding(u, v);
    const origin = sample(this.positions, bind, new Vector3());
    const anchor = sample(this.rest, binding(0, v), new Vector3());
    const previous = anchor.clone();
    let reach = 0;
    for (let column = 1; column <= Math.ceil(u * (columns - 1)); column++) {
      sample(
        this.rest,
        binding(Math.min(u, column / (columns - 1)), v),
        vector,
      );
      reach += vector.distanceTo(previous);
      previous.copy(vector);
    }
    this.grip = {
      ...bind,
      origin,
      target: origin.clone(),
      goal: origin.clone(),
      anchor,
      reach,
      travel: Math.min(1.05, u * 2.35),
    };
    return origin.clone();
  }

  pull(target: Vector3) {
    if (!this.grip) return;
    const grip = this.grip;
    grip.goal
      .copy(target)
      .sub(grip.origin)
      .clampLength(0, grip.travel)
      .add(grip.origin)
      .sub(grip.anchor)
      .clampLength(0, grip.reach * 1.025)
      .add(grip.anchor);
  }
  release() {
    if (this.grip) this.foldGrace = 90;
    this.grip = null;
  }
  advance(seconds: number) {
    this.accumulator = Math.min(this.accumulator + seconds, timeStep * 5);
    if (this.accumulator < timeStep) return;
    while (this.accumulator >= timeStep) {
      this.step();
      this.accumulator -= timeStep;
    }
    this.updateField();
  }

  reset() {
    this.grip = null;
    this.accumulator = this.time = this.foldGrace = 0;
    this.positions.set(this.rest);
    this.previous.set(this.rest);
    this.fringeTips.set(this.rest.subarray(0, columns * 3));
    for (let i = 0; i < columns; i++)
      this.fringeTips[i * 3 + 1] -= fringeLength;
    this.previousTips.set(this.fringeTips);
    this.updateField();
  }

  dispose() {
    this.delta.dispose();
    this.rotation.dispose();
    this.fringe.dispose();
    this.collider.geometry.dispose();
    this.collider.material.dispose();
  }
}
