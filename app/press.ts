import { useEffect } from 'react';

export function usePress(on: boolean) {
  useEffect(() => {
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    let audio: AudioContext | undefined;
    let sample: AudioBuffer | undefined;
    function thump(x: number, soft = false) {
      if (!window.AudioContext) return;
      audio ??= new AudioContext();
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
    }
    if (on) document.addEventListener('pointerover', hover);
    document.addEventListener('pointerdown', press);
    document.addEventListener('keydown', press);
    return () => {
      document.removeEventListener('pointerover', hover);
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('keydown', press);
      void audio?.close();
    };
  }, [on]);
}
