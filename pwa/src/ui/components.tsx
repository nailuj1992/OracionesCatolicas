/**
 * Shared building blocks — the web equivalents of the Android includes
 * (include_nav_buttons_*, include_btn_home, CloseDialogFragment, cards, toasts).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../app/settings';

const asset = (path: string): string => `${import.meta.env.BASE_URL}${path}`;
export const imageUrl = (name: string): string => asset(`img/${name}.webp`);

export type IconName =
  | 'arrow_back'
  | 'arrow_forward'
  | 'book'
  | 'chevron_right'
  | 'christmas_star'
  | 'close'
  | 'cross'
  | 'rosary'
  | 'settings'
  | 'simple_prayer'
  | 'star';

/** Monochrome icon tinted with `currentColor` through a CSS mask. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const url = `url("${asset(`icons/${name}.svg`)}")`;
  return (
    <span
      className="icon"
      aria-hidden="true"
      style={{ width: size, height: size, maskImage: url, WebkitMaskImage: url }}
    />
  );
}

/** Faint decorative art behind a screen; swaps portrait/landscape like Android `layout-land`. */
export function Background({ portrait, landscape }: { portrait: string; landscape?: string }) {
  return (
    <picture className="screen-bg" aria-hidden="true">
      {landscape && <source media="(orientation: landscape)" srcSet={imageUrl(landscape)} />}
      <img src={imageUrl(portrait)} alt="" />
    </picture>
  );
}

export interface NavProps {
  onPrev?: () => void;
  onNext?: () => void;
  /** i18n key for the forward button (txt_next, txt_begin, txt_pray, txt_end). */
  nextKey?: string;
}

function NavBar({ onPrev, onNext, nextKey = 'txt_next' }: NavProps) {
  const { t } = useI18n();
  if (!onPrev && !onNext) return null;
  return (
    <nav className="nav-bar">
      {onPrev && (
        <button type="button" className="btn btn-secondary" onClick={onPrev}>
          <Icon name="arrow_back" size={20} />
          {t('txt_prev')}
        </button>
      )}
      {onNext && (
        <button type="button" className="btn btn-primary" onClick={onNext}>
          {t(nextKey)}
          <Icon name="arrow_forward" size={20} />
        </button>
      )}
    </nav>
  );
}

export interface ScreenProps extends NavProps {
  title: string;
  /** Small line above the title (e.g. "Third Joyful Mystery"). */
  eyebrow?: string;
  /** Right-aligned progress label ("3 of 10"). */
  progress?: string;
  background?: { portrait: string; landscape?: string };
  /** Shows the close (home) button; `confirmHome` asks first, like CloseDialogFragment. */
  onHome?: () => void;
  confirmHome?: boolean;
  children: ReactNode;
}

/** Standard screen: header, scrollable body, bottom navigation. */
export function Screen({ title, eyebrow, progress, background, onHome, confirmHome, children, ...nav }: ScreenProps) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const home = () => (confirmHome ? setAsking(true) : onHome?.());

  return (
    <div className="screen">
      {background && <Background {...background} />}
      <header className="screen-header">
        <div className="screen-heading">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="screen-title">{title}</h1>
        </div>
        {progress && <span className="progress" aria-live="polite">{progress}</span>}
        {onHome && (
          <button type="button" className="icon-btn" onClick={home} aria-label={t('title_home')}>
            <Icon name="close" />
          </button>
        )}
      </header>
      <main className="screen-body">{children}</main>
      <NavBar {...nav} />
      {asking && (
        <ConfirmDialog
          message={t('txt_close_dialog')}
          yes={t('txt_yes_choice')}
          no={t('txt_no_choice')}
          onYes={() => {
            setAsking(false);
            onHome?.();
          }}
          onNo={() => setAsking(false)}
        />
      )}
    </div>
  );
}

export function ConfirmDialog(props: { message: string; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d || d.open) return;
    try {
      d.showModal();
    } catch {
      d.setAttribute('open', ''); // environments without modal support
    }
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      onCancel={(e) => {
        e.preventDefault();
        props.onNo();
      }}
    >
      <p>{props.message}</p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-text" onClick={props.onNo}>
          {props.no}
        </button>
        <button type="button" className="btn btn-primary" onClick={props.onYes}>
          {props.yes}
        </button>
      </div>
    </dialog>
  );
}

/** Short message, like Android `Toast`. */
export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, 3000);
    return () => clearTimeout(id);
  }, [message, onDone]);
  return (
    <div className="toast" role="status">
      {message}
    </div>
  );
}

/** Tappable card with icon, title, subtitle and chevron (main / special prayers menus). */
export function MenuCard({ icon, title, subtitle, onClick }: { icon: IconName; title: string; subtitle?: string; onClick: () => void }) {
  return (
    <button type="button" className="card menu-card" onClick={onClick}>
      <span className="menu-card-icon">
        <Icon name={icon} size={32} />
      </span>
      <span className="menu-card-text">
        <span className="card-title">{title}</span>
        {subtitle && <span className="card-subtitle">{subtitle}</span>}
      </span>
      <Icon name="chevron_right" />
    </button>
  );
}

/** Prayer text; `\n` in translations become line breaks via `white-space: pre-line`. */
export function PrayerText({ lines, variant }: { lines: string[]; variant?: 'muted' }) {
  return (
    <div className={`prayer-text${variant ? ` prayer-text-${variant}` : ''}`}>
      {lines.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
    </div>
  );
}

/** Choice list with an optional "let us choose" hint (rosary / novena home). */
export function ChoiceList<V extends string | number>(props: {
  legend: string;
  options: Array<{ value: V; label: string }>;
  value: V | null;
  onChange: (v: V | null) => void;
  hint?: ReactNode;
}) {
  return (
    <fieldset className="choice-list">
      <legend>{props.legend}</legend>
      {props.options.map((o) => (
        <label key={o.value} className={`card choice${props.value === o.value ? ' choice-selected' : ''}`}>
          <input
            type="radio"
            name={props.legend}
            checked={props.value === o.value}
            onChange={() => props.onChange(o.value)}
            onClick={() => props.value === o.value && props.onChange(null)}
          />
          <span>{o.label}</span>
        </label>
      ))}
      {props.hint && <div className="choice-hint">{props.hint}</div>}
    </fieldset>
  );
}
