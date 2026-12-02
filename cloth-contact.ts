import { Box3, Ray, Triangle, Vector3 } from 'three';

type Edge = readonly [number, number];
type Face = readonly [number, number, number];
type BoundedFace = { indices: Face; box: Box3 };
type Bounds = { box: Box3; faces: BoundedFace[] | null; children: Bounds[] };
const clearance = 0.034;
const epsilon = 0.0001;

function tree(faces: BoundedFace[], columns: number): Bounds {
  if (faces.length <= 8) return { box: new Box3(), faces, children: [] };
  let minCol = Infinity,
    maxCol = -Infinity,
    minRow = Infinity,
    maxRow = -Infinity;
  for (const face of faces) {
    minCol = Math.min(minCol, face.indices[0] % columns);
    maxCol = Math.max(maxCol, face.indices[0] % columns);
    minRow = Math.min(minRow, Math.floor(face.indices[0] / columns));
    maxRow = Math.max(maxRow, Math.floor(face.indices[0] / columns));
  }
  const key =
    maxCol - minCol >= maxRow - minRow
      ? (face: BoundedFace) => face.indices[0] % columns
      : (face: BoundedFace) => Math.floor(face.indices[0] / columns);
  faces.sort((a, b) => key(a) - key(b));
  const mid = faces.length >> 1;
  return {
    box: new Box3(),
    faces: null,
    children: [
      tree(faces.slice(0, mid), columns),
      tree(faces.slice(mid), columns),
    ],
  };
}

// Closest points between two finite segments, including parallel segments.
function segmentDistance(
  a: Vector3,
  b: Vector3,
  c: Vector3,
  d: Vector3,
  outA: Vector3,
  outB: Vector3,
  u: Vector3,
  v: Vector3,
  r: Vector3,
) {
  u.subVectors(b, a);
  v.subVectors(d, c);
  r.subVectors(a, c);
  const uu = u.lengthSq(),
    vv = v.lengthSq(),
    uv = u.dot(v);
  const ur = u.dot(r),
    vr = v.dot(r);
  const denominator = uu * vv - uv * uv;
  let s = denominator > 1e-12
    ? Math.max(0, Math.min(1, (uv * vr - ur * vv) / denominator))
    : 0;
  let t = vv > 1e-12 ? (uv * s + vr) / vv : 0;
  if (t < 0 || t > 1 || vv <= 1e-12) {
    t = Math.max(0, Math.min(1, t));
    s = uu > 1e-12 ? Math.max(0, Math.min(1, (uv * t - ur) / uu)) : 0;
  }
  outA.copy(a).addScaledVector(u, s);
  outB.copy(c).addScaledVector(v, t);
  return outA.distanceToSquared(outB);
}

export class ClothContact {
  private readonly edges: Edge[];
  private readonly bounds: Bounds;
  private readonly edgeBox = new Box3();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly tri = new Triangle();
  private readonly closestEdge = new Vector3();
  private readonly closestFace = new Vector3();
  private readonly scratchA = new Vector3();
  private readonly scratchB = new Vector3();
  private readonly u = new Vector3();
  private readonly v = new Vector3();
  private readonly r = new Vector3();
  private readonly ray = new Ray();
  private readonly scratch = new Vector3();
  private readonly normal = new Vector3();
  private readonly slip = new Vector3();
  private readonly bary = new Vector3();
  private readonly move = Array.from({ length: 5 }, () => new Vector3());
  private readonly points = [this.a, this.b, this.tri.a, this.tri.b, this.tri.c];
  private readonly indices = new Int32Array(5);
  private readonly weights = new Float64Array(5);
  private readonly sweepMin: Float32Array;
  private readonly sweepMax: Float32Array;
  private earliest = 1;

  constructor(columns: number, indices: ArrayLike<number>) {
    const faces: BoundedFace[] = [];
    const edges = new Map<string, Edge>();
    let lastVertex = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const face: Face = [indices[i], indices[i + 1], indices[i + 2]];
      lastVertex = Math.max(lastVertex, ...face);
      faces.push({ indices: face, box: new Box3() });
      for (let j = 0; j < 3; j++) {
        const a = face[j],
          b = face[(j + 1) % 3];
        edges.set(Math.min(a, b) + ':' + Math.max(a, b), [a, b]);
      }
    }
    this.edges = [...edges.values()];
    this.bounds = tree(faces, columns);
    this.sweepMin = new Float32Array((lastVertex + 1) * 3);
    this.sweepMax = new Float32Array(this.sweepMin.length);
  }

  private refit(node: Bounds) {
    node.box.makeEmpty();
    if (node.faces) {
      const min = this.sweepMin, max = this.sweepMax;
      for (const face of node.faces) {
        const a = face.indices[0] * 3, b = face.indices[1] * 3, c = face.indices[2] * 3;
        face.box.min.set(
          Math.min(min[a], min[b], min[c]),
          Math.min(min[a + 1], min[b + 1], min[c + 1]),
          Math.min(min[a + 2], min[b + 2], min[c + 2]),
        );
        face.box.max.set(
          Math.max(max[a], max[b], max[c]),
          Math.max(max[a + 1], max[b + 1], max[c + 1]),
          Math.max(max[a + 2], max[b + 2], max[c + 2]),
        );
        node.box.union(face.box);
      }
      return;
    }
    for (const child of node.children) {
      this.refit(child);
      node.box.union(child.box);
    }
  }

  private distance() {
    const { a, b, tri, closestEdge, closestFace, scratchA, scratchB, ray } =
      this;
    ray.origin.copy(a);
    const length = ray.direction.subVectors(b, a).length();
    if (
      length > epsilon &&
      ray.intersectTriangle(tri.a, tri.b, tri.c, false, scratchA) &&
      scratchA.distanceToSquared(a) <= length * length
    ) {
      closestEdge.copy(scratchA);
      closestFace.copy(scratchA);
      return 0;
    }

    tri.closestPointToPoint(a, closestFace);
    closestEdge.copy(a);
    let best = a.distanceToSquared(closestFace);
    tri.closestPointToPoint(b, scratchB);
    const end = b.distanceToSquared(scratchB);
    if (end < best) {
      best = end;
      closestEdge.copy(b);
      closestFace.copy(scratchB);
    }

    const around = (c: Vector3, d: Vector3) => {
      const next = segmentDistance(
        a,
        b,
        c,
        d,
        scratchA,
        scratchB,
        this.u,
        this.v,
        this.r,
      );
      if (next < best) {
        best = next;
        closestEdge.copy(scratchA);
        closestFace.copy(scratchB);
      }
    };
    around(tri.a, tri.b);
    around(tri.b, tri.c);
    around(tri.c, tri.a);
    return Math.sqrt(best);
  }

  private sweep(
    edge: Edge,
    face: Face,
    before: Float32Array,
    after: Float32Array,
    mass: Float32Array,
    apply: boolean,
  ) {
    if (face.includes(edge[0]) || face.includes(edge[1])) return;
    const { indices, points, weights } = this;
    indices[0] = edge[0];
    indices[1] = edge[1];
    indices[2] = face[0];
    indices[3] = face[1];
    indices[4] = face[2];
    for (let i = 0; i < 5; i++) {
      points[i].fromArray(before, indices[i] * 3);
      this.move[i].fromArray(after, indices[i] * 3).sub(points[i]);
    }
    let speedSq = 0;
    // A relative velocity bound remains valid when the closest features switch.
    for (let i = 0; i < 2; i++)
      for (let j = 2; j < 5; j++)
        speedSq = Math.max(
          speedSq,
          this.move[i].distanceToSquared(this.move[j]),
        );
    const speed = Math.sqrt(speedSq);
    if (speed < epsilon) return;

    let time = 0;
    let distance = this.distance();
    // Previously established contact may slide along the face. Treat only
    // penetration below that starting separation as a new collision.
    const gap = Math.min(clearance, Math.max(epsilon, distance - 0.003));
    for (let i = 0; i < 20 && distance > gap + epsilon; i++) {
      const step = (distance - gap) / speed;
      if (time + step >= 1) return;
      time += step;
      for (let j = 0; j < 5; j++)
        points[j]
          .fromArray(before, indices[j] * 3)
          .addScaledVector(this.move[j], time);
      distance = this.distance();
    }
    if (
      this.normal.subVectors(this.closestEdge, this.closestFace).lengthSq() <=
      1e-10
    )
      return;
    this.normal.normalize();

    const portion = this.v.subVectors(this.b, this.a);
    const along = Math.max(
      0,
      Math.min(
        1,
        this.u.subVectors(this.closestEdge, this.a).dot(portion) /
          Math.max(1e-10, portion.lengthSq()),
      ),
    );
    if (!this.tri.getBarycoord(this.closestFace, this.bary)) return;
    weights[0] = 1 - along;
    weights[1] = along;
    weights[2] = -this.bary.x;
    weights[3] = -this.bary.y;
    weights[4] = -this.bary.z;
    let projected = 0,
      mobility = 0;
    for (let i = 0; i < 5; i++) {
      projected +=
        this.scratch.fromArray(after, indices[i] * 3).dot(this.normal) *
        weights[i];
      mobility += weights[i] ** 2 * mass[indices[i]];
    }
    this.earliest = Math.min(this.earliest, time);
    if (!apply || mobility < epsilon || projected >= clearance + 0.007) return;
    const correction = clearance + 0.007 - projected;
    // Silk surfaces slip, but some of the tangential motion is lost under
    // pressure. Cap it with a Coulomb friction limit tied to normal contact.
    this.slip.set(0, 0, 0);
    for (let i = 0; i < 5; i++)
      this.slip.addScaledVector(this.move[i], weights[i]);
    this.slip
      .addScaledVector(this.normal, -this.slip.dot(this.normal))
      .clampLength(0, correction * 0.13);
    this.normal
      .multiplyScalar(correction)
      .sub(this.slip)
      .divideScalar(mobility);
    for (let i = 0; i < 5; i++) {
      const index = indices[i],
        j = index * 3;
      this.scratch
        .fromArray(after, j)
        .addScaledVector(this.normal, weights[i] * mass[index])
        .toArray(after, j);
    }
  }

  private visit(
    node: Bounds,
    edge: Edge,
    before: Float32Array,
    after: Float32Array,
    mass: Float32Array,
    apply: boolean,
  ) {
    if (!node.box.intersectsBox(this.edgeBox)) return;
    if (!node.faces) {
      for (const child of node.children)
        this.visit(child, edge, before, after, mass, apply);
      return;
    }
    for (const face of node.faces)
      if (this.edgeBox.intersectsBox(face.box))
        this.sweep(edge, face.indices, before, after, mass, apply);
  }

  private sweepEdge(
    edge: Edge,
    before: Float32Array,
    after: Float32Array,
    mass: Float32Array,
    apply: boolean,
  ) {
    this.edgeBox.makeEmpty();
    for (const index of edge) {
      this.edgeBox.expandByPoint(this.scratch.fromArray(before, index * 3));
      this.edgeBox.expandByPoint(this.scratch.fromArray(after, index * 3));
    }
    this.edgeBox.expandByScalar(clearance + 0.007);
    this.visit(this.bounds, edge, before, after, mass, apply);
  }

  solve(before: Float32Array, after: Float32Array, mass: Float32Array) {
    // Project the contact normal first so a dragged edge can slide. Recheck
    // the corrected sweep because solving one contact can move a nearby fold.
    for (let pass = 0; pass < 3; pass++) {
      this.earliest = 1;
      // Neighboring triangles share vertices. Bound each swept vertex once per pass.
      for (let i = 0; i < this.sweepMin.length; i++) {
        this.sweepMin[i] = Math.min(before[i], after[i]);
        this.sweepMax[i] = Math.max(before[i], after[i]);
      }
      this.refit(this.bounds);
      for (const edge of this.edges)
        this.sweepEdge(edge, before, after, mass, pass < 2);
      if (this.earliest === 1) return;
    }

    // For a tightly pinched fold with several simultaneous contacts, stop at
    // the last safe point of the sweep instead of accepting a crossing.
    const safe = Math.max(0, this.earliest - 0.002);
    for (let i = 0; i < after.length; i++)
      after[i] = before[i] + (after[i] - before[i]) * safe;
  }
}
