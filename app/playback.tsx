'use client';
import { ConditionsMenu } from './conditions';
import { useState, useEffect } from 'react';
import { Maximize, Minimize, Pause, Play } from 'lucide-react';
export function Playback() {
  const [paused, setPaused] = useState(false);
  const [full, setFull] = useState(false);
  const [expand, setExpand] = useState(false);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    setExpand(document.fullscreenEnabled);
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  return (
    <div className="playback">
      <ConditionsMenu />
      <button
        className="wind"
        aria-label={paused ? 'Play animation' : 'Pause animation'}
        aria-pressed={paused}
        onClick={() => {
          document.dispatchEvent(
            new CustomEvent('flag:pause', { detail: !paused }),
          );
          setPaused(!paused);
        }}
      >
        {paused ? <Play /> : <Pause />}
      </button>
      {expand && (
        <button
          className="expand"
          aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
          onClick={async () => {
            try {
              if (full) await document.exitFullscreen();
              else await document.documentElement.requestFullscreen();
            } catch {
              setExpand(false);
            }
          }}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
      )}
    </div>
  );
}
