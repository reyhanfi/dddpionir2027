import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel: string;
  className?: string;
}

export const Select: React.FC<SelectProps> = ({
  value,
  onChange,
  options,
  ariaLabel,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [side, setSide] = useState<'bottom' | 'top'>('bottom');
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const selectedLabel = options[selectedIndex]?.label ?? '';

  useEffect(() => {
    if (!open) return;
    setActive(selectedIndex);
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !menuRef.current) return;
    const el = menuRef.current.querySelector<HTMLElement>('[data-active]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  useLayoutEffect(() => {
    if (!open || !btnRef.current || !menuRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const menuHeight = Math.min(menuRef.current.scrollHeight, 288) + 12;
    const below = window.innerHeight - rect.bottom;
    const above = rect.top;
    setSide(below < menuHeight && above > below ? 'top' : 'bottom');
  }, [open]);

  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
    btnRef.current?.focus();
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      btnRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const option = options[active];
      if (option) pick(option.value);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`cselect ${className}`}>
      <button
        ref={btnRef}
        type="button"
        className="cselect-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleKey}
      >
        <span className="cselect-value">{selectedLabel}</span>
        <ChevronDown className="cselect-chev" aria-hidden />
      </button>

      {open && (
        <div
          ref={menuRef}
          className="cselect-menu"
          data-side={side}
          role="listbox"
          aria-label={ariaLabel}
        >
          {options.map((option, i) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                tabIndex={-1}
                className="cselect-option"
                data-active={i === active || undefined}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(option.value)}
              >
                <span className="cselect-opt-label">{option.label}</span>
                {selected && <Check className="w-4 h-4" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
