import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

export function SlidingTabs({
  items,
  activeKey,
  onSelect,
  ariaLabel,
  asLinks = false,
  className = '',
}) {
  const barRef = useRef(null);
  const pillRef = useRef(null);
  const itemRefs = useRef(new Map());
  const mountedRef = useRef(false);

  const moveTo = useCallback((key, animate) => {
    const pill = pillRef.current;
    const target = itemRefs.current.get(key);
    if (!pill || !target) return;

    const applyPosition = () => {
      pill.style.transform = `translate3d(${target.offsetLeft}px, ${target.offsetTop - 4}px, 0)`;
      pill.style.width = `${target.offsetWidth}px`;
      pill.style.height = `${target.offsetHeight}px`;
    };

    if (!animate) {
      const prev = pill.style.transition;
      pill.style.transition = 'none';
      applyPosition();
      void pill.offsetWidth;
      pill.style.transition = prev;
    } else {
      applyPosition();
    }
  }, []);

  useLayoutEffect(() => {
    const animate = mountedRef.current;
    mountedRef.current = true;
    const raf = window.requestAnimationFrame(() => moveTo(activeKey, animate));
    return () => window.cancelAnimationFrame(raf);
  }, [activeKey, items, moveTo]);

  useEffect(() => {
    const onResize = () => moveTo(activeKey, false);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [activeKey, moveTo]);

  return (
    <div
      ref={barRef}
      className={`t-tabs ${className}`.trim()}
      role={asLinks ? undefined : 'tablist'}
      aria-label={ariaLabel}
    >
      <span ref={pillRef} className="t-tabs-pill" aria-hidden="true" />
      {items.map((item) => {
        const active = item.key === activeKey;
        const Icon = item.Icon;
        if (asLinks) {
          return (
            <a
              key={item.key}
              ref={(el) => {
                if (el) itemRefs.current.set(item.key, el);
                else itemRefs.current.delete(item.key);
              }}
              href={item.href}
              className={`t-tab${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              aria-selected={active ? 'true' : 'false'}
            >
              {Icon ? <Icon size={17} /> : null}
              <span>{item.label}</span>
            </a>
          );
        }

        return (
          <button
            key={item.key}
            ref={(el) => {
              if (el) itemRefs.current.set(item.key, el);
              else itemRefs.current.delete(item.key);
            }}
            type="button"
            role="tab"
            aria-selected={active ? 'true' : 'false'}
            className={`t-tab${active ? ' is-active' : ''}`}
            onClick={() => onSelect?.(item.key)}
          >
            {Icon ? <Icon size={16} /> : null}
            <span>{item.label}</span>
            {item.count !== undefined ? (
              <span className="tab-count">{item.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
