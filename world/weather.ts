import { MathUtils } from 'three';

export const hours = ['Night', 'Dawn', 'Dusk'] as const;
export const skies = ['Snow', 'Rain', 'Clear'] as const;
export type Conditions = {
  hour: (typeof hours)[number];
  sky: (typeof skies)[number];
};

export function weather() {
  const uniforms = {
    dawn: { value: 0 },
    dusk: { value: 0 },
    rain: { value: 0 },
    snow: { value: 1 },
  };
  const target = { dawn: 0, dusk: 0, rain: 0, snow: 1 };
  const fields = Object.keys(target) as (keyof typeof target)[];
  return {
    uniforms,
    set({ hour, sky }: Conditions) {
      target.dawn = Number(hour === 'Dawn');
      target.dusk = Number(hour === 'Dusk');
      target.rain = Number(sky === 'Rain');
      target.snow = Number(sky === 'Snow');
    },
    advance(seconds: number, still: boolean) {
      let changing = false;
      for (const key of fields) {
        const current = uniforms[key];
        const next = MathUtils.damp(current.value, target[key], 3.4, seconds);
        if (still || Math.abs(next - target[key]) < 0.002)
          current.value = target[key];
        else {
          current.value = next;
          changing = true;
        }
      }
      return changing;
    },
  };
}

export type Weather = ReturnType<typeof weather>['uniforms'];
