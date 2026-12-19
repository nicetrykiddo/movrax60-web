import * as T from 'three';
import { lettering } from '../app/masthead';
import { paint } from './material';

export function wordmark(name: string) {
  const type = paint(3072, 516, (c) => {
    c.scale(3072 / 5015, 516 / 840);
    const fill = c.createLinearGradient(0, 0, 0, 840);
    fill.addColorStop(0, '#fff8eb');
    fill.addColorStop(1, '#bbaa9b');
    c.fillStyle = fill;
    if (name === 'movrax60') {
      for (const path of lettering) c.fill(new Path2D(path));
    } else {
      c.font = 'bold 865px sans-serif';
      c.textAlign = 'center';
      c.fillText(name, 2507, 747, 4920);
    }
  });
  return new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: type,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
}
