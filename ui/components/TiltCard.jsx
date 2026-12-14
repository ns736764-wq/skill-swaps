import { useRef, useState } from 'react';

export function TiltCard({ children, className = '', maxTilt = 7, ...props }) {
  const outerRef = useRef(null);
  const cardRef = useRef(null);
  const [hover, setHover] = useState(false);
  const [tilting, setTilting] = useState(false);

  function handlePointerMove(e) {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const outer = outerRef.current;
    const card = cardRef.current;
    if (!outer || !card) return;

    const r = outer.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));

    if (!hover) setHover(true);
    if (!tilting) setTilting(true);

    card.style.setProperty('--tilt-ry', `${((px - 0.5) * maxTilt).toFixed(2)}deg`);
    card.style.setProperty('--tilt-rx', `${((0.5 - py) * maxTilt).toFixed(2)}deg`);
    card.style.setProperty('--tilt-gx', `${(px * 100).toFixed(1)}%`);
    card.style.setProperty('--tilt-gy', `${(py * 100).toFixed(1)}%`);
  }

  function handlePointerLeave() {
    setHover(false);
    setTilting(false);
    const card = cardRef.current;
    if (card) {
      card.style.setProperty('--tilt-rx', '0deg');
      card.style.setProperty('--tilt-ry', '0deg');
    }
  }

  return (
    <div
      ref={outerRef}
      className={`t-tilt${hover ? ' is-hover' : ''}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
    >
      <div
        ref={cardRef}
        className={`t-tilt-card${tilting ? ' is-tilting' : ''}${className ? ` ${className}` : ''}`}
        {...props}
      >
        {children}
        <div className="t-tilt-glare" aria-hidden="true" />
      </div>
    </div>
  );
}
