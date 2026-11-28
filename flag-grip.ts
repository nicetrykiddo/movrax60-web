import { MathUtils, Plane, Vector3, type Ray } from 'three';

// A pointer provides two coordinates. Use its vertical motion for depth and
// let an inward pull roll the cloth around the hoist, while keeping the hand
// target on the pointer ray so it still follows the cursor in perspective.
export class FlagGrip {
  private readonly plane: Plane;
  private readonly outward = new Vector3();
  private readonly hit = new Vector3();
  private readonly span: number;
  private readonly projectedSpan: number;

  constructor(
    private readonly origin: Vector3,
    private readonly contact: Vector3,
    anchor: Vector3,
    private readonly view: Vector3,
    private readonly up: Vector3,
  ) {
    this.plane = new Plane().setFromNormalAndCoplanarPoint(view, contact);
    this.outward
      .subVectors(contact, anchor)
      .addScaledVector(up, -this.outward.dot(up));
    this.span = this.outward.length();
    this.outward.addScaledVector(view, -this.outward.dot(view));
    this.projectedSpan = this.outward.length();
    this.outward.normalize();
  }

  target(ray: Ray, out: Vector3) {
    if (!ray.intersectPlane(this.plane, this.hit)) return null;
    out.subVectors(this.hit, this.contact);
    const vertical = out.dot(this.up);
    const inward = Math.max(0, -out.dot(this.outward));
    const roll = Math.min(
      1.28,
      (inward * 1.47) / Math.max(0.65, this.projectedSpan),
    );
    const visibleSpan = MathUtils.smoothstep(this.projectedSpan, 0.14, 0.55);
    // Up draws the fabric toward the viewer. Down sends it away, including
    // when the camera is looking at the reverse side of the same cloth.
    const direction = MathUtils.clamp(1 + vertical / 0.42, -1, 1);
    const toward = MathUtils.clamp(
      0.06 +
        vertical * 0.91 +
        Math.sin(roll) * this.span * 0.62 * direction * visibleSpan,
      -1.95,
      1.95,
    );
    const rayDepth = toward / Math.max(0.25, ray.direction.dot(this.view));
    return out.add(this.origin).addScaledVector(ray.direction, -rayDepth);
  }
}
