import {
  CylinderGeometry, Group, Mesh, MeshStandardMaterial, TorusGeometry, Vector3,
} from 'three';
import { flagSurface } from './flag-surface';

export function makeHoist() {
  const hoist = new Group();
  const foot = flagSurface(0, 0, new Vector3());
  const head = flagSurface(0, 1, new Vector3());
  const direction = head.clone().sub(foot).normalize();
  const side = new Vector3(-.049, 0, .011);
  foot.add(side);
  head.add(side);
  const upright = new Vector3(0, 1, 0);
  const blackenedSteel = new MeshStandardMaterial({ color: 0x332822, roughness: .32, metalness: .66 });
  const brass = new MeshStandardMaterial({ color: 0x8f623c, roughness: .38, metalness: .62 });
  function cylinder(start: Vector3, end: Vector3, radius: number, material: MeshStandardMaterial) {
    const tube = new Mesh(new CylinderGeometry(radius, radius, start.distanceTo(end), 16), material);
    tube.position.copy(start).lerp(end, .5);
    tube.quaternion.setFromUnitVectors(upright, direction);
    hoist.add(tube);
  }
  // The pole continues past the visible hem and supports the cloth's fixed edge.
  cylinder(foot.clone().addScaledVector(direction, -4.25), head.clone().addScaledVector(direction, .35), .033, blackenedSteel);
  const ringShape = new TorusGeometry(.049, .009, 8, 20);
  for (const height of [.035, .344, .658, .967]) {
    const tether = new Mesh(ringShape, brass);
    tether.position.copy(foot).lerp(head, height);
    tether.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), direction);
    hoist.add(tether);
  }
  cylinder(head.clone().addScaledVector(direction, .23), head.clone().addScaledVector(direction, .38), .044, brass);
  return hoist;
}
