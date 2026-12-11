import { useEffect, useRef } from 'react';
import { reducedMotion } from '../lib/hooks.js';
import { startBackdrop } from './backdropEngine.js';

// Fixed, click-through canvas that sits behind the whole admin console.
export default function AdminBackdrop() {
  const ref = useRef(null);
  useEffect(() => {
    const fine = window.matchMedia?.('(pointer: fine)').matches ?? true;
    return startBackdrop(ref.current, { still: reducedMotion(), fine });
  }, []);
  return <canvas ref={ref} className="a-fx" aria-hidden="true" />;
}