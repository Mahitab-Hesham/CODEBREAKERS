import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';

export interface ListboxOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

interface AccessibleListboxProps<T extends string = string> {
  id: string;
  labelId?: string;
  ariaLabel?: string;
  value: T;
  options: ReadonlyArray<ListboxOption<T>>;
  onChange: (value: T) => void;
  className?: string;
}

export function AccessibleListbox<T extends string = string>({
  id,
  labelId,
  ariaLabel,
  value,
  options,
  onChange,
  className = '',
}: AccessibleListboxProps<T>) {
  const reactId = useId();
  const listboxId = `${id}-listbox-${reactId.replace(/:/g, '')}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxRef = useRef<HTMLUListElement | null>(null);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(selectedIndex);

  useEffect(() => {
    setActiveIndex(selectedIndex);
  }, [selectedIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const openWithIndex = (index: number) => {
    const clamped = Math.max(0, Math.min(options.length - 1, index));
    setActiveIndex(clamped);
    setIsOpen(true);
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        listboxRef.current?.focus();
      });
    } else {
      listboxRef.current?.focus();
    }
  };

  const commitIndex = (index: number) => {
    const chosen = options[index];
    if (!chosen) return;
    if (chosen.value !== value) {
      soundEngine.play('toggle');
      onChange(chosen.value);
    } else {
      soundEngine.play('click');
    }
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openWithIndex(selectedIndex);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      openWithIndex(selectedIndex);
    }
  };

  const handleListboxKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(options.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      commitIndex(activeIndex);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'Tab') {
      setIsOpen(false);
    }
  };

  const selectedOption = options[selectedIndex] ?? options[0];
  const activeOption = options[activeIndex] ?? options[0];
  const activeOptionId = activeOption ? `${id}-opt-${activeOption.value}` : undefined;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-labelledby={labelId ? `${labelId} ${id}` : undefined}
        aria-label={!labelId ? ariaLabel : undefined}
        onClick={() => {
          soundEngine.play('click');
          if (isOpen) {
            setIsOpen(false);
          } else {
            openWithIndex(selectedIndex);
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className="inline-flex min-h-10 min-w-[11rem] items-center justify-between gap-2 rounded-lg border border-[#C5C8CE]/30 bg-[#1D2129] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:border-[#0076AD] cursor-pointer"
      >
        <span>{selectedOption?.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#C5C8CE] transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <ul
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          tabIndex={0}
          aria-labelledby={labelId}
          aria-label={!labelId ? ariaLabel : undefined}
          aria-activedescendant={activeOptionId}
          onKeyDown={handleListboxKeyDown}
          onBlur={(e) => {
            if (
              containerRef.current &&
              !containerRef.current.contains(e.relatedTarget as Node | null)
            ) {
              setIsOpen(false);
            }
          }}
          className="absolute right-0 z-50 mt-1.5 w-56 rounded-xl border border-[#0076AD]/60 bg-[#171A20] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)] focus:outline-none"
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isActive = idx === activeIndex;
            return (
              <li
                key={opt.value}
                id={`${id}-opt-${opt.value}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => commitIndex(idx)}
                className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#0076AD] font-semibold text-[#FFFFFF]'
                    : isActive
                    ? 'bg-[#0076AD]/25 text-[#FFFFFF]'
                    : 'text-[#C5C8CE] hover:bg-[#1D2129] hover:text-[#FFFFFF]'
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
