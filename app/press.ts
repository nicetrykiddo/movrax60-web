import { useEffect, useRef } from 'react';
import { position } from '../flag-track';

const scale = [294, 349, 392, 440, 523, 587, 698, 784, 880];

function journey(audio: AudioContext) {
  let previous = position();
  let nextNote = 0;
  let lastImpact = -1;

  function tone(
    hz: number,
    end: number,
    gain: number,
    attack: number,
    duration: number,
    start: number,
  ) {
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.frequency.setValueAtTime(hz, start);
    oscillator.frequency.exponentialRampToValueAtTime(end, start + duration);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain, start + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  function ring(index: number, at = audio.currentTime) {
    const pitch = scale[index % scale.length];
    tone(pitch, pitch, 0.031, 0.03, 1.23, at);
    tone(2.008 * pitch, 2 * pitch, 0.009, 0.012, 0.73, at);
  }

  const bass = audio.createOscillator();
  const body = audio.createGain();
  bass.type = 'triangle';
  body.gain.value = 0;
  bass.connect(body).connect(audio.destination);
  bass.start();

  function move(e: Event) {
    const p = (e as CustomEvent<number>).detail;
    const from = previous;
    previous = p;
    if (
      location.pathname !== '/' ||
      document.hidden ||
      Math.abs(p - from) > 0.55
    )
      return;
    const now = audio.currentTime;
    const low = Math.min(from, p),
      high = Math.max(from, p);
    if (high >= 0.69 && low < 0.96) {
      const members = document.querySelectorAll('.handles .player').length;
      for (let i = 0; i < members; i++) {
        const index = p > from ? i : members - 1 - i;
        const mark = 0.69 + (0.27 * index) / Math.max(1, members - 1);
        if (low < mark && high >= mark && nextNote < now + 0.35) {
          nextNote = Math.max(now, nextNote);
          ring(index, nextNote);
          nextNote += 0.04;
        }
      }
    }
    if (high < 1.34 || low > 1.62 || from === p) return;
    const opening = p > from;
    const progress = Math.min(1, Math.max(0, (p - 1.34) / 0.28));
    const force = opening ? progress : 1 - progress;
    bass.frequency.setTargetAtTime(39 + force * 41, now, 0.045);
    body.gain.cancelScheduledValues(now);
    body.gain.setTargetAtTime(0.07 + 0.08 * force, now, 0.04);
    body.gain.setTargetAtTime(0, now + 0.08, 0.13);
    if ((opening ? p >= 1.62 : p <= 1.34) && now - lastImpact > 0.45) {
      lastImpact = now;
      tone(114, 36, 0.21, 0.01, 0.55, now);
      tone(419, 403, 0.05, 0.005, 0.52, now);
      tone(1097, 1070, 0.024, 0.002, 0.32, now);
    }
  }
  document.addEventListener('flight:move', move);
  return {
    member(target: Element) {
      const element = target.closest('.player,.member-slide');
      if (!element) return;
      const players = document.querySelectorAll('.player,.member-slide');
      ring(Array.from(players).indexOf(element));
    },
    dispose() {
      bass.stop();
      document.removeEventListener('flight:move', move);
    },
  };
}

export function usePress(on: boolean) {
  const mixer = useRef<AudioContext | undefined>(undefined);
  useEffect(() => {
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    const audio = on && window.AudioContext ? new AudioContext() : undefined;
    mixer.current = audio;
    const score = audio && journey(audio);
    function visibility() {
      if (document.hidden) void audio?.suspend();
      else void audio?.resume();
    }
    let sample: AudioBuffer | undefined;
    function thump(x: number, soft = false) {
      if (!audio) return;
      if (!sample) {
        sample = audio.createBuffer(
          1,
          Math.round(audio.sampleRate * 0.113),
          audio.sampleRate,
        );
        const data = sample.getChannelData(0);
        let body = 0,
          tip = 0;
        for (let i = 0; i < data.length; i++) {
          const time = i / audio.sampleRate;
          const noise = Math.random() * 2 - 1;
          body += 0.033 * (noise - body);
          tip += 0.3 * (noise - tip);
          data[i] =
            (body * 2.1 * Math.exp(-time * 49) +
              tip * 0.28 * Math.exp(-time * 375)) *
            (1 - Math.exp(-time * 3500));
        }
      }
      if (audio.state === 'suspended') void audio.resume();
      const strike = audio.createBufferSource();
      strike.buffer = sample;
      const volume = audio.createGain();
      volume.gain.value = soft ? 0.24 : 1;
      strike.playbackRate.value = soft ? 1.9 : 1;
      const pan = audio.createStereoPanner();
      pan.pan.value = Math.max(-0.75, Math.min(0.75, (x / innerWidth) * 2 - 1));
      strike.connect(volume).connect(pan).connect(audio.destination);
      strike.start();
    }
    function press(e: MouseEvent | KeyboardEvent) {
      if (
        e instanceof KeyboardEvent
          ? e.repeat || !['Enter', ' '].includes(e.key)
          : e.button !== 0
      )
        return;
      const target =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>('a,button:enabled')
          : null;
      if (!target) return;
      if (on && !target.closest('.sound'))
        thump(e instanceof MouseEvent ? e.clientX : innerWidth / 2);
      if (
        e instanceof KeyboardEvent ||
        (e instanceof PointerEvent && e.pointerType !== 'mouse')
      )
        score?.member(target);
      if (quiet.matches || target.closest('.skip')) return;
      const scale = target.clientWidth > 200 ? 0.983 : 0.934;
      target.animate(
        [
          { scale: '1', translate: '0 0' },
          { scale: String(scale), translate: '0 2.6px', offset: 0.18 },
          { scale: '1.006', translate: '0 -0.5px', offset: 0.68 },
          { scale: '1', translate: '0 0' },
        ],
        { duration: 345, easing: 'cubic-bezier(.22,.67,.26,1)' },
      );
    }
    let last = 0;
    function hover(e: PointerEvent) {
      if (
        e.pointerType !== 'mouse' ||
        !(e.target instanceof Element) ||
        e.timeStamp - last < 105
      )
        return;
      const target = e.target.closest('a,button:enabled');
      if (
        !target ||
        target.closest('.sound') ||
        (e.relatedTarget instanceof Node && target.contains(e.relatedTarget))
      )
        return;
      last = e.timeStamp;
      thump(e.clientX, true);
      score?.member(target);
    }
    if (audio) {
      visibility();
      document.addEventListener('visibilitychange', visibility);
      document.addEventListener('pointerover', hover);
    }
    document.addEventListener('pointerdown', press);
    document.addEventListener('keydown', press);
    return () => {
      document.removeEventListener('pointerover', hover);
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('keydown', press);
      document.removeEventListener('visibilitychange', visibility);
      score?.dispose();
      void audio?.close();
    };
  }, [on]);
  return mixer;
}
