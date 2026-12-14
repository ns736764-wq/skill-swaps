import { useEffect, useId, useRef, useState } from 'react';

export function CustomSelect({
  id,
  value,
  options,
  onChange,
  placeholder = 'Choose…',
  disabled = false,
  ariaInvalid = false,
  ariaDescribedBy,
  origin = 'top-left',
  variant = 'field',
  className = '',
}) {
  const reactId = useId();
  const listId = `${id || reactId}-listbox`;
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const closeTimerRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedOption = options.find((o) => o.value === value) || null;

  function getCloseDuration() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--dropdown-close-dur');
    return parseFloat(raw) || 150;
  }

  function openMenu() {
    if (disabled) return;
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    const idx = Math.max(0, options.findIndex((o) => o.value === value));
    setActiveIndex(idx);
    setIsClosing(false);
    setIsOpen(true);
  }

  function closeMenu(returnFocus = false) {
    if (!isOpen) return;
    setIsOpen(false);
    setIsClosing(true);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setIsClosing(false);
      closeTimerRef.current = null;
    }, getCloseDuration());
    if (returnFocus) {
      triggerRef.current?.focus();
    }
  }

  function selectOption(opt) {
    if (!opt) return;
    onChange?.(opt.value);
    closeMenu(true);
  }

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        closeMenu(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  });

  function handleTriggerKeyDown(e) {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        openMenu();
      } else {
        setActiveIndex((prev) => {
          if (e.key === 'ArrowDown') return (prev + 1) % options.length;
          return (prev - 1 + options.length) % options.length;
        });
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen) {
        openMenu();
      } else {
        selectOption(options[activeIndex]);
      }
    } else if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End' && isOpen) {
      e.preventDefault();
      setActiveIndex(Math.max(0, options.length - 1));
    }
  }

  const dropdownClass = [
    'ss-select-menu',
    't-dropdown',
    isOpen ? 'is-open' : '',
    isClosing ? 'is-closing' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={wrapRef}
      className={`ss-select-wrap ss-select-${variant} ${className}`.trim()}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="ss-select-trigger"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-invalid={ariaInvalid || undefined}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        onClick={() => (isOpen ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="ss-select-value">
          {selectedOption?.accent ? (
            <span
              className="member-dot"
              style={{ backgroundColor: selectedOption.accent }}
              aria-hidden="true"
            />
          ) : null}
          <span className={selectedOption ? '' : 'ss-select-placeholder'}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <svg
          className={`ss-select-chevron${isOpen ? ' is-open' : ''}`}
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>

      <ul
        id={listId}
        role="listbox"
        className={dropdownClass}
        data-origin={origin}
        aria-hidden={!isOpen}
      >
        {options.map((opt, idx) => {
          const selected = opt.value === value;
          const focused = isOpen && idx === activeIndex;
          return (
            <li
              key={opt.value}
              role="option"
              aria-selected={selected}
              data-value={opt.value}
              className={`ss-select-option${selected ? ' is-selected' : ''}${
                focused ? ' is-focused' : ''
              }`}
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => selectOption(opt)}
            >
              <span className="ss-select-option-label">
                {opt.accent ? (
                  <span
                    className="member-dot"
                    style={{ backgroundColor: opt.accent }}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{opt.label}</span>
              </span>
              {selected ? (
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
                </svg>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
