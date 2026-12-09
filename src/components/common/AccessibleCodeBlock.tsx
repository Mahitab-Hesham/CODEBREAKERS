import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Code2 } from 'lucide-react';

const JS_KEYWORDS = new Set([
  'let',
  'const',
  'var',
  'if',
  'else',
  'for',
  'while',
  'function',
  'return',
  'true',
  'false',
  'undefined',
  'null',
]);

/**
 * Pure React syntax highlighter for beginner-friendly JavaScript snippets.
 * Renders safe JSX <span> nodes without raw HTML injection.
 */
export function renderSyntaxHighlightedLine(line: string): ReactNode[] {
  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.split(/("[^"]*"|\b[A-Za-z_]\w*\b|\b\d+\b)/g);
  const nodes: ReactNode[] = tokens
    .filter((token) => token.length > 0)
    .map((token, idx) => {
      if (token.startsWith('"') && token.endsWith('"')) {
        return (
          <span key={`str-${idx}`} className="text-[#7DD3FC]">
            {token}
          </span>
        );
      }
      if (JS_KEYWORDS.has(token)) {
        return (
          <span key={`kw-${idx}`} className="font-semibold text-[#38BDF8]">
            {token}
          </span>
        );
      }
      if (/^\d+$/.test(token)) {
        return (
          <span key={`num-${idx}`} className="text-[#4ADE80]">
            {token}
          </span>
        );
      }
      if (token === 'console' || token === 'log' || token === 'print') {
        return (
          <span key={`bi-${idx}`} className="text-[#E1E4E8]">
            {token}
          </span>
        );
      }
      return (
        <span key={`txt-${idx}`} className="text-[#FFFFFF]">
          {token}
        </span>
      );
    });

  if (commentPart) {
    nodes.push(
      <span key="comment" className="italic text-[#858D99]">
        {commentPart}
      </span>
    );
  }

  return nodes;
}

export interface AccessibleCodeBlockProps {
  code: string;
  title?: string;
  languageLabel?: string;
  ariaLabel?: string;
  scrollableAriaLabel?: string;
  showLineNumbers?: boolean;
  syntaxHighlight?: boolean;
  reducedMotion?: boolean;
  className?: string;
  compact?: boolean;
}

export function handleCodeScrollKeyDown(
  e: KeyboardEvent<HTMLElement>,
  scrollEl: HTMLElement | null,
  stepPx = 48
): boolean {
  if (!scrollEl) return false;
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    scrollEl.scrollLeft += stepPx;
    return true;
  }
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    scrollEl.scrollLeft = Math.max(0, scrollEl.scrollLeft - stepPx);
    return true;
  }
  if (e.key === 'Home') {
    e.preventDefault();
    scrollEl.scrollLeft = 0;
    return true;
  }
  if (e.key === 'End') {
    e.preventDefault();
    scrollEl.scrollLeft = scrollEl.scrollWidth;
    return true;
  }
  return false;
}

export function AccessibleCodeBlock({
  code,
  title,
  languageLabel = 'JavaScript',
  ariaLabel = 'JavaScript code example.',
  scrollableAriaLabel = 'JavaScript code example. Use Left and Right arrow keys or horizontal scrolling to read the code.',
  showLineNumbers = true,
  syntaxHighlight = false,
  className = '',
  compact = false,
}: AccessibleCodeBlockProps) {
  const scrollRef = useRef<HTMLPreElement>(null);
  const [isScrollable, setIsScrollable] = useState(false);

  const measureOverflow = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nextScrollable = el.scrollWidth > el.clientWidth + 1;
    setIsScrollable((prev) => (prev === nextScrollable ? prev : nextScrollable));
  }, []);

  useEffect(() => {
    measureOverflow();
    if (typeof window === 'undefined') return;

    const el = scrollRef.current;
    let observer: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measureOverflow);
      observer.observe(el);
    }
    window.addEventListener('resize', measureOverflow, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measureOverflow);
    };
  }, [code, measureOverflow]);

  const lines = code.split('\n');

  return (
    <div
      className={`max-w-full overflow-hidden rounded-xl border border-[#C5C8CE]/18 bg-[#11141A]/95 ${className}`}
    >
      {(title || isScrollable) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C5C8CE]/10 bg-[#1D2129]/85 px-3.5 py-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#AEB4BE]">
            <Code2 className="h-3.5 w-3.5 text-[#0076AD]" aria-hidden="true" />
            <span>{title ?? languageLabel}</span>
          </span>
          <div className="flex items-center gap-2.5">
            {isScrollable && (
              <span className="font-mono text-[10px] font-medium text-[#7DD3FC]">
                Scroll horizontally (Arrow Left / Right)
              </span>
            )}
            {title && (
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#858D99]">
                {languageLabel}
              </span>
            )}
          </div>
        </div>
      )}

      <pre
        ref={scrollRef}
        data-code-block="true"
        data-scrollable={isScrollable ? 'true' : 'false'}
        tabIndex={isScrollable ? 0 : undefined}
        role={isScrollable ? 'region' : undefined}
        aria-label={isScrollable ? scrollableAriaLabel : ariaLabel}
        onKeyDown={(e) => {
          if (isScrollable) {
            handleCodeScrollKeyDown(e, scrollRef.current);
          }
        }}
        style={{ touchAction: 'pan-x pan-y' }}
        className={`max-w-full overflow-x-auto font-mono leading-relaxed text-[#FFFFFF] ${
          compact ? 'p-3 text-xs sm:text-[13px]' : 'p-4 text-xs sm:text-sm'
        }`}
      >
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="flex gap-3.5">
              {showLineNumbers && (
                <span
                  aria-hidden="true"
                  className="w-5 shrink-0 select-none text-right tabular-nums text-[#858D99]/70"
                >
                  {idx + 1}
                </span>
              )}
              <span className="whitespace-pre">
                {syntaxHighlight
                  ? line.length > 0
                    ? renderSyntaxHighlightedLine(line)
                    : ' '
                  : line.length > 0
                  ? line
                  : ' '}
              </span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
