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
import { ClothContact } from './cloth-contact';

const columns = 27;
const rows = 21;
const count = columns * rows;
export const clothGrid = { columns, rows, count };
const timeStep = 1 / 120;
const solverPasses = 8;
const fringeLength = 0.154;
const down = new Vector3(0, -1, 0);

type Binding = {
  corners: [number, number, number];
  weights: [number, number, number];
};
type Grip = Binding & {
  target: Vector3;
  goal: Vector3;
  patch: { node: number; influence: number }[];
};

function binding(u: number, v: number): Binding {
  const x = Math.max(0, Math.min(1, u)) * (columns - 1);
  const y = Math.max(0, Math.min(1, v)) * (rows - 1);
  const col = Math.min(columns - 2, Math.floor(x));
  const row = Math.min(rows - 2, Math.floor(y));
  const a = row * columns + col;
  const tx = x - col,
    ty = y - row;
  // Same triangles as the collider and the constrained Blender tessellation.
  return tx + ty <= 1
    ? { corners: [a + 1, a + columns, a], weights: [tx, ty, 1 - tx - ty] }
    : {
        corners: [a + 1, a + columns, a + columns + 1],
        weights: [1 - ty, 1 - tx, tx + ty - 1],
      };
}

function sample(
  points: Float32Array,
  { corners, weights }: Binding,
  out: Vector3,
) {
  out.set(0, 0, 0);
  for (let j = 0; j < corners.length; j++) {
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
attribute vec3 clothRest;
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
  vec4 q10 = texelFetch(field, a + ivec2(1, 0), 0);
  vec4 q01 = texelFetch(field, a + ivec2(0, 1), 0);
  bool first = t.x + t.y <= 1.;
  vec4 q = texelFetch(field, first ? a : a + ivec2(1, 1), 0);
  vec3 weights = first ? vec3(t.x, t.y, 1. - t.x - t.y)
                       : vec3(1. - t.y, 1. - t.x, t.x + t.y - 1.);
  if (rotations) {
    // Anchor both halves to a shared corner to keep the diagonal continuous.
    if (dot(q10, q01) < 0.) q01 = -q01;
    if (dot(q10, q) < 0.) q = -q;
    return normalize(q10 * weights.x + q01 * weights.y + q * weights.z);
  }
  return q10 * weights.x + q01 * weights.y + q * weights.z;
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
  private gust = 0;
  private readonly airPressure = new Float32Array(count * 3);
  private readonly restFrames = new Float32Array(count * 4);
  private readonly frame = new Quaternion();
  private readonly inverseRest = new Quaternion();
  private readonly basis = new Matrix4();
  private readonly along = new Vector3();
  private readonly up = new Vector3();
  private readonly normal = new Vector3();
  private readonly contact: ClothContact;

  private readonly constraints: {
    a: number;
    b: number;
    wa: number;
    wb: number;
    totalMass: number;
    distance: number;
    stretch: number;
    compression: number;
  }[] = [];
  private readonly tautConstraints: typeof this.constraints = [];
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

  constructor(surface?: (u: number, v: number, point: Vector3) => Vector3) {
    const uv = new Float32Array(count * 2);
    const triangles: number[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const i = row * columns + col;
        const u = col / (columns - 1),
          v = row / (rows - 1);
        const point = surface
          ? surface(u, v, vector)
          : flagSurface(u, v, vector).sub(hoistPivot);
        point.toArray(this.rest, i * 3);
        uv.set([u, v], i * 2);
        // A fixed line through the model's origin is the hoist constraint.
        const hemWeight = row === 0 ? 0.32 : row === rows - 1 ? 0.19 : 0;
        this.mass[i] =
          col === 0
            ? 0
            : 1 / (1 + hemWeight + (col === columns - 1 ? 0.12 : 0));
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
        if (col + 1 < columns) this.connect(i, i + 1, 0.98, 0.57);
        if (row + 1 < rows) this.connect(i, i + columns, 0.96, 0.62);
        if (row + 1 < rows && col + 1 < columns)
          this.connect(i, i + columns + 1, 0.59, 0.42);
        if (row + 1 < rows && col > 0)
          this.connect(i, i + columns - 1, 0.59, 0.42);
        if (col + 2 < columns) this.connect(i, i + 2, 0.18, 0.11);
        if (row + 2 < rows) this.connect(i, i + columns * 2, 0.18, 0.11);
      }
    }
    this.contact = new ClothContact(columns, triangles);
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
    const wa = this.mass[a], wb = this.mass[b];
    const totalMass = wa + wb;
    if (totalMass === 0) return;
    const p = this.rest,
      i = a * 3,
      j = b * 3;
    const distance = Math.hypot(
      p[i] - p[j],
      p[i + 1] - p[j + 1],
      p[i + 2] - p[j + 2],
    );
    const edge = { a: i, b: j, wa, wb, totalMass, distance, stretch, compression };
    this.constraints.push(edge);
    if (stretch >= 0.5) this.tautConstraints.push(edge);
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
    // A fingertip has a finite contact patch. Limit the impulse when the
    // pointer outruns the silk so the grabbed yarns can pass load to neighbors.
    vector.clampLength(0, 0.065).multiplyScalar(strength);
    for (const { node, influence } of grip.patch) {
      const offset = node * 3;
      this.positions[offset] -= vector.x * influence;
      this.positions[offset + 1] -= vector.y * influence;
      this.positions[offset + 2] -= vector.z * influence;
    }
  }

  private step() {
    const p = this.positions,
      old = this.previous,
      rest = this.rest;
    this.time += timeStep;
    this.applyAirPressure();
    for (let node = 0; node < count; node++) {
      if (this.mass[node] === 0) continue;
      const i = node * 3;
      const free = (node % columns) / (columns - 1);
      // Keep the studio's tensioned pose under steady load. The cloth can
      // still sag, bend and carry momentum under gravity and air resistance.
      for (let axis = 0; axis < 3; axis++) {
        const j = i + axis;
        const recovery = axis === 1 ? 27 : axis === 0 ? 18 : 14;
        const acc =
          (rest[j] - p[j]) * recovery +
          this.airPressure[j] -
          (axis === 1 ? 1.36 * free : 0);
        const current = p[j];
        p[j] += (p[j] - old[j]) * 0.958 + acc * timeStep ** 2;
        old[j] = current;
      }
    }
    if (this.grip) {
      // Limit the speed of a fast reversal before feeding it to the solver.
      vector.subVectors(this.grip.goal, this.grip.target).multiplyScalar(0.34);
      this.grip.target.add(vector.clampLength(0, 0.091));
    }
    const edges = this.constraints;
    for (let pass = 0; pass < solverPasses; pass++) {
      if (this.grip && pass < 2) this.constrainGrip(this.grip, 0.72);
      const forward = pass % 2 === 0;
      const end = forward ? edges.length : -1;
      const stride = forward ? 1 : -1;
      for (let n = forward ? 0 : edges.length - 1; n !== end; n += stride) {
        const { a, b, wa, wb, totalMass, distance, stretch, compression } = edges[n];
        const x = p[a] - p[b],
          y = p[a + 1] - p[b + 1],
          z = p[a + 2] - p[b + 2];
        const length = Math.sqrt(x * x + y * y + z * z);
        if (length < 0.0001) continue;
        const stiffness = length > distance ? stretch : compression;
        const scale = ((1 - distance / length) * stiffness) / totalMass;
        p[a] -= x * scale * wa;
        p[a + 1] -= y * scale * wa;
        p[a + 2] -= z * scale * wa;
        p[b] += x * scale * wb;
        p[b + 1] += y * scale * wb;
        p[b + 2] += z * scale * wb;
      }
    }
    if (!this.isOpenSheet(old) || !this.isOpenSheet(p)) {
      // A separating impulse in a tight fold can pull the neighboring yarns
      // taut. Relax that strain, then validate the corrected sweep again.
      this.contact.solve(old, p, this.mass);
      for (let iteration = 0; iteration < 2; iteration++) {
        if (!this.relaxTautYarns()) break;
        this.contact.solve(old, p, this.mass);
      }
    }
    this.swingFringe();
  }

  private relaxTautYarns() {
    const p = this.positions;
    let changed = false;
    // Two-step bending constraints can shorten freely.
    for (const { a, b, wa, wb, totalMass, distance } of this.tautConstraints) {
      const dx = p[a] - p[b],
        dy = p[a + 1] - p[b + 1],
        dz = p[a + 2] - p[b + 2];
      const lengthSq = dx * dx + dy * dy + dz * dz;
      if (lengthSq <= (1.06 * distance) ** 2) continue;
      const scale =
        (1 - (1.045 * distance) / Math.sqrt(lengthSq)) / totalMass;
      p[a] -= dx * wa * scale;
      p[a + 1] -= dy * wa * scale;
      p[a + 2] -= dz * wa * scale;
      p[b] += dx * wb * scale;
      p[b + 1] += dy * wb * scale;
      p[b + 2] += dz * wb * scale;
      changed = true;
    }
    return changed;
  }

  // In a single-valued drape, separated folds cannot touch. Certify that
  // the XY projection expands every material direction by at least 0.07
  // units per grid step. Disjoint grid edges and triangles start at least
  // 1/sqrt(2) steps apart. This bound also holds throughout a linear sweep
  // when it holds at both ends, so idle cloth can skip collision searches.
  private isOpenSheet(points: Float32Array) {
    const row = columns * 3;
    for (let y = 0; y < rows - 1; y++) {
      for (let x = 0; x < columns - 1; x++) {
        const a = y * row + x * 3;
        for (let half = 0; half < 2; half++) {
          const u = a + half * row,
            v = a + half * 3;
          const xx = points[u + 3] - points[u] - 0.07;
          const yy = points[v + row + 1] - points[v + 1] - 0.07;
          const shear =
            (points[u + 4] - points[u + 1] + points[v + row] - points[v]) * 0.5;
          if (xx <= 0 || xx * yy <= shear * shear) return false;
        }
      }
    }
    return true;
  }

  private applyAirPressure() {
    const p = this.positions;
    const steadyWind = 0.85 + this.gust + 0.42 * Math.sin(this.time * 0.74);
    for (let i = 0; i < count; i++) {
      if (this.mass[i] === 0) continue;
      const col = i % columns,
        row = Math.floor(i / columns);
      const left = (i - 1) * 3;
      const right = (col === columns - 1 ? i : i + 1) * 3;
      const lower = (row === 0 ? i : i - columns) * 3;
      const upper = (row === rows - 1 ? i : i + columns) * 3;
      this.along.fromArray(p, right).sub(this.normal.fromArray(p, left));
      this.up.fromArray(p, upper).sub(this.normal.fromArray(p, lower));
      this.normal.crossVectors(this.along, this.up).normalize();
      const j = i * 3;
      const free = col / (columns - 1);
      const wind =
        free * Math.sqrt(free) *
        (steadyWind +
          2.65 *
            Math.sin(
              this.time * 2 - this.rest[j] * 1.6 + this.rest[j + 1] * 0.62,
            ));
      const speed =
        this.along
          .fromArray(p, j)
          .sub(this.up.fromArray(this.previous, j))
          .dot(this.normal) / timeStep;
      const relativeAir = this.normal.z * wind - speed * 0.68;
      const pressure =
        relativeAir * Math.abs(relativeAir) * 0.72 * this.mass[i];
      this.normal.multiplyScalar(pressure).toArray(this.airPressure, j);
    }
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

  bindMesh(geometry: BufferGeometry) {
    const coords = geometry.getAttribute('_cloth');
    const position = geometry.getAttribute('position');
    const offsets = new Float32Array(position.count * 3);
    const rest = new Float32Array(position.count * 3);
    const base = new Vector3();
    for (let i = 0; i < position.count; i++) {
      const u = coords.getX(i),
        v = coords.getY(i);
      sample(this.rest, binding(u, v), base).toArray(rest, i * 3);
      flagSurface(u, v, base).sub(hoistPivot);
      vector
        .fromBufferAttribute(position, i)
        .sub(base)
        .toArray(offsets, i * 3);
    }
    geometry.setAttribute('clothRest', new BufferAttribute(rest, 3));
    geometry.setAttribute('clothOffset', new BufferAttribute(offsets, 3));
  }

  surfacePoint(u: number, v: number, out: Vector3) {
    return sample(this.positions, binding(u, v), out);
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
    const materialPoint = sample(this.rest, bind, new Vector3());
    const patch: Grip['patch'] = [];
    for (let node = 0; node < count; node++) {
      if (!this.mass[node]) continue;
      const r2 =
        vector.fromArray(this.rest, node * 3).distanceToSquared(materialPoint) /
        0.32 ** 2;
      if (r2 < 1)
        patch.push({ node, influence: (1 - r2) ** 2 * this.mass[node] });
    }
    this.grip = {
      ...bind,
      patch,
      origin,
      target: origin.clone(),
      goal: origin.clone(),
      anchor,
      reach,
      travel: Math.min(2.65, u * 3.6),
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
    this.grip = null;
  }
  advance(seconds: number, gust = 0) {
    this.gust = gust;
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
    this.accumulator = this.time = 0;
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
