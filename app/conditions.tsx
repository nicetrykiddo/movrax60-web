'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CloudRain,
  CloudSnow,
  Sun,
  Moon,
  Sunrise,
  Sunset,
  CloudSun,
} from 'lucide-react';
import { hours, skies, type Conditions } from '../world/weather';

const icons = {
  Clear: Sun,
  Rain: CloudRain,
  Snow: CloudSnow,
  Night: Moon,
  Dawn: Sunrise,
  Dusk: Sunset,
};

export function ConditionsMenu() {
  const [choice, setChoice] = useState<Conditions>({
    sky: 'Snow',
    hour: 'Night',
  });
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const owner = new AbortController();
    const { signal } = owner;
    document.addEventListener('pointerdown', outside, { signal });
    document.addEventListener('focusin', outside, { signal });
    document.addEventListener('keydown', key, { signal });
    window.addEventListener('scroll', () => setOpen(false), {
      signal,
      passive: true,
    });
    return () => owner.abort();
  }, [open]);
  function change(next: Conditions) {
    setChoice(next);
    document.dispatchEvent(new CustomEvent('river:weather', { detail: next }));
  }
  return (
    <div
      ref={menu}
      className="conditions"
      data-hour={choice.hour}
      data-sky={choice.sky}
    >
      <button
        type="button"
        ref={trigger}
        aria-controls="atmosphere"
        aria-expanded={open}
        aria-label="Time and weather"
        title="Time and weather"
        onClick={() => setOpen(!open)}
      >
        <CloudSun />
      </button>
      <div hidden={!open} id="atmosphere">
        <div role="group" aria-label="Time of day">
          {hours.map((hour) => {
            const Icon = icons[hour];
            return (
              <button
                key={hour}
                aria-pressed={hour === choice.hour}
                onClick={() => change({ ...choice, hour })}
              >
                <Icon />
                {hour}
              </button>
            );
          })}
        </div>
        <div role="group" aria-label="Weather">
          {skies.map((sky) => {
            const Icon = icons[sky];
            return (
              <button
                key={sky}
                aria-pressed={sky === choice.sky}
                onClick={() => change({ ...choice, sky })}
              >
                <Icon />
                {sky}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
