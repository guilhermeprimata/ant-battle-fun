import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Decimal } from '../../core/math/decimal';
import { formatNumber, type Notation } from '../../i18n/format';

export function Button({
  children,
  variant = 'default',
  size = 'md',
  disabled = false,
  onClick,
  title,
  className = '',
}: {
  children: ComponentChildren;
  variant?: 'default' | 'accent' | 'danger';
  size?: 'md' | 'sm';
  disabled?: boolean;
  onClick?: () => void;
  title?: string;
  className?: string;
}) {
  const v = variant === 'accent' ? 'abf-btn-accent' : variant === 'danger' ? 'abf-btn-danger' : '';
  const s = size === 'sm' ? 'abf-btn-sm' : '';
  return (
    <button type="button" class={`abf-btn ${v} ${s} ${className}`.trim()} disabled={disabled} onClick={onClick} title={title}>
      {children}
    </button>
  );
}

export function Panel({ children, title }: { children: ComponentChildren; title?: string }) {
  return (
    <div class="abf-panel">
      {title && <strong style={{ fontSize: '0.96em', color: 'var(--abf-gold)' }}>{title}</strong>}
      {children}
    </div>
  );
}

export function ProgressBar({ value, max, color = '#57c84d', label }: { value: number; max: number; color?: string; label?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '88px' }}>
      {label && <span style={{ fontSize: '0.78em', color: 'var(--abf-muted)' }}>{label}</span>}
      <div class="abf-progress" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={Math.round(max)}>
        <div style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export function ResourceCounter({
  value,
  notation,
  locale,
  reduceMotion,
}: {
  value: Decimal;
  notation: Notation;
  locale: string;
  reduceMotion?: boolean;
}) {
  const target = value.toNumber();
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);

  useEffect(() => {
    if (reduceMotion || !Number.isFinite(target) || value.exponent > 15) {
      shownRef.current = target;
      setShown(target);
      return;
    }
    const start = shownRef.current;
    if (Math.abs(target - start) < 0.01) {
      shownRef.current = target;
      setShown(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 140);
      const cur = start + (target - start) * k;
      shownRef.current = cur;
      setShown(cur);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, reduceMotion, value.exponent]);

  const disp = value.exponent > 15 || !Number.isFinite(shown) ? value : shown;
  return <span>{formatNumber(disp, notation, locale)}</span>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  return (
    <div class="abf-modal-backdrop" onClick={onClose}>
      <div class="abf-modal" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div class="abf-row">
          <strong style={{ fontSize: '1.1em', color: 'var(--abf-gold)' }}>{title}</strong>
          <Button size="sm" onClick={onClose}>
            ✕
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Tooltip({ text, children }: { text: string; children: ComponentChildren }) {
  return (
    <span title={text} style={{ display: 'inline-flex', alignItems: 'center' }}>
      {children}
    </span>
  );
}

export function BottomSheet({
  title,
  collapsed,
  onToggle,
  children,
}: {
  title: string;
  collapsed: boolean;
  onToggle: () => void;
  children: ComponentChildren;
}) {
  return (
    <div class={`abf-sheet ${collapsed ? 'collapsed' : ''}`}>
      <div class="abf-sheet-handle" onClick={onToggle}>
        <span>{title}</span>
        <span>{collapsed ? '▲' : '▼'}</span>
      </div>
      <div class="abf-sheet-body">{children}</div>
    </div>
  );
}
