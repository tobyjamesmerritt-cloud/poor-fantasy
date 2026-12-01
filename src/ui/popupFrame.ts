/**
 * The one popup frame (epic DND-89). Every popup draws into it: larger, centered,
 * portrait left, title / text / numbered choices right. The 3D view, map and log
 * stay visible underneath. Opening something from a popup swaps the content in
 * this same frame (ViewStack) — popups are never stacked.
 *
 * Look: only CSS variables and the `data-frame` attribute (style.css, "Popup
 * frame") decide the border, so another frame (a chain border, say) is a new
 * `[data-frame="…"]` rule, not a change to any screen.
 *
 * Two kinds of view: `modal: false` = a place panel (stays out of the way — game
 * keys still work and walking away dismisses it); modal = a conversation (the
 * game behind it waits).
 */
import type { SpriteCss } from './hud';
import { ViewStack } from './viewStack';
import { playSound } from '../audio/sound';

export interface PopupChoice {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Not numbered, not a hotkey target (a "Back" link). */
  muted?: boolean;
  danger?: boolean;
}

export interface PopupView {
  /** Large portrait, left. Order: picture (image url) → sprite (enlarged pixel art) → a plain panel with the title's initial. Every popup has the column, so every popup is the same size. */
  picture?: string;
  /** The picture is pixel art: scale it without smoothing. */
  pixelArt?: boolean;
  sprite?: SpriteCss;
  /** Conversations only: the text area may scroll when a long text overflows. Everything else must fit (UI principles). */
  scrollable?: boolean;
  title: string;
  subtitle?: string;
  notes?: string[]; // what just happened (dice, items)
  text?: string;
  hint?: string;
  /** Custom content (a sheet, a table…) shown after the text. */
  content?: HTMLElement[];
  /** Shown under the portrait (an encounter's party strip). */
  aside?: HTMLElement;
  choices: PopupChoice[];
  /** Choices as one row of plain buttons (not numbered) instead of a numbered list. */
  row?: boolean;
  modal: boolean;
  /** Esc / the ✕ button. Absent = no close control. */
  onCancel?: () => void;
}

export class PopupFrame {
  private dlg: HTMLDialogElement;
  private stack = new ViewStack<PopupView>();

  constructor() {
    const d = document.getElementById('popup-frame');
    if (!(d instanceof HTMLDialogElement)) throw new Error('Missing #popup-frame in index.html');
    this.dlg = d;
    this.dlg.dataset.frame = 'plain';
    this.dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.stack.top?.onCancel?.();
    });
    window.addEventListener('resize', () => this.centre());
    // 1–9 pick a numbered choice; in a modal view ↑/↓ move the highlight.
    document.addEventListener('keydown', (e) => {
      const v = this.stack.top;
      if (!v || !this.dlg.open || e.defaultPrevented) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit) {
        const b = this.dlg.querySelector<HTMLButtonElement>(`button[data-n="${digit[1]}"]:not([disabled])`);
        if (b) {
          e.preventDefault();
          b.click();
        }
        return;
      }
      if (v.modal && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) {
        const buttons = [...this.dlg.querySelectorAll<HTMLButtonElement>('.pf-choices button:not([disabled])')];
        if (!buttons.length) return;
        e.preventDefault();
        const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const step = e.code === 'ArrowDown' ? 1 : -1;
        buttons[(i + step + buttons.length) % buttons.length].focus();
      }
    });
  }

  /** Is the frame showing a conversation-style (modal) view? */
  /** True while this exact view is the one showing (a dialog uses it to know the frame hasn't been swapped to something else). */
  isTop(view: PopupView | null): boolean {
    return view !== null && this.dlg.open && this.stack.top === view;
  }

  /** Supplies the strip shown under the portrait in every popup that has none of its own (the party's HP). */
  asideProvider: (() => HTMLElement | null) | null = null;

  get busy(): boolean {
    return this.dlg.open && this.stack.top?.modal === true;
  }

  /** Show a place panel (null clears it). Does not disturb a view that is over it. */
  setBase(view: PopupView | null): void {
    this.stack.setBase(view);
    this.render();
  }

  /** Swap a view in over the base, in this same frame. */
  push(view: PopupView): void {
    const opening = !this.dlg.open; // a popup over nothing: parchment sound (place panels have their door sound instead)
    this.stack.push(view);
    this.render();
    if (opening) playSound('ui-open');
  }

  /** Back to the base view (or close, if there is none). */
  pop(): void {
    this.stack.pop();
    this.render();
  }

  /**
   * A yes/no question in the frame (replaces the browser's confirm()). It swaps
   * in over whatever is showing and puts that back when answered; Esc = cancel.
   * Cancel is first (key 1), so a stray key press is the safe answer.
   */
  confirm(o: { title: string; text: string; ok: string; cancel: string; danger?: boolean }): Promise<boolean> {
    const prev = this.stack.overView;
    return new Promise((resolve) => {
      const done = (answer: boolean) => {
        if (prev) this.stack.push(prev);
        else this.stack.pop();
        this.render();
        resolve(answer);
      };
      this.push({
        title: o.title,
        text: o.text,
        modal: true,
        choices: [
          { label: o.cancel, onClick: () => done(false) },
          { label: o.ok, danger: o.danger, onClick: () => done(true) },
        ],
        onCancel: () => done(false),
      });
    });
  }

  /**
   * Size and place the frame (one size for every popup): wide, centred in the
   * window, from just under the menu bar down to just above the log, so the log
   * stays readable and the 3D view / map still show at the edges. Where there is
   * no log or stage on screen, the CSS default applies.
   */
  private centre(): void {
    const s = this.dlg.style;
    const stage = document.getElementById('stage')?.getBoundingClientRect();
    const log = document.getElementById('log')?.getBoundingClientRect();
    const head = document.querySelector('header')?.getBoundingClientRect();
    if (!stage || stage.width < 200 || stage.height < 120) {
      for (const k of ['inset', 'margin', 'left', 'top', 'transform', 'width', 'height']) s.removeProperty(k);
      return;
    }
    const top = (head?.bottom ?? stage.top) + 12;
    const bottom = (log && log.height > 0 ? log.top : window.innerHeight) - 8;
    const h = Math.max(300, Math.min(600, bottom - top));
    const w = Math.min(1040, Math.round(window.innerWidth * 0.88));
    s.inset = 'auto';
    s.margin = '0';
    s.left = `${Math.round(window.innerWidth / 2)}px`;
    s.top = `${Math.round(top + (bottom - top) / 2)}px`;
    s.transform = 'translate(-50%, -50%)';
    s.width = `${w}px`;
    s.height = `${h}px`;
  }

  private render(): void {
    const v = this.stack.top;
    if (!v) {
      if (this.dlg.open) this.dlg.close();
      return;
    }
    const aside = v.aside ?? this.asideProvider?.() ?? null;
    const children: (Node | string)[] = [el('div', 'pf-side', portraitOf(v), ...(aside ? [aside] : []))];
    const list = el('div', v.row ? 'pf-choices pf-row' : 'pf-choices');
    let n = 0;
    for (const c of v.choices) {
      const b = document.createElement('button');
      if (c.muted) b.className = 'muted-btn';
      else if (c.danger) b.className = 'danger';
      else if (!v.row) b.dataset.n = String(++n);
      b.textContent = c.muted || v.row ? c.label : `${n}. ${c.label}`;
      b.disabled = c.disabled === true;
      b.addEventListener('click', c.onClick);
      list.append(b);
    }
    const body = el(
      'div',
      v.scrollable ? 'pf-body pf-scroll' : 'pf-body',
      ...(v.notes?.length ? [el('div', 'pf-notes', ...v.notes.map((t) => el('p', '', t)))] : []),
      el('h2', '', v.title),
      ...(v.subtitle ? [el('p', 'pf-kind', v.subtitle)] : []),
      ...(v.text ? [el('p', 'pf-text', v.text)] : []),
      ...(v.hint ? [el('p', 'small muted', v.hint)] : []),
      ...(v.content ?? []),
    );
    children.push(el('div', 'pf-main', body, list));
    if (v.onCancel) {
      const x = document.createElement('button');
      x.className = 'pf-close';
      x.textContent = '✕';
      x.title = 'Close (Esc)';
      x.setAttribute('aria-label', 'Close');
      x.addEventListener('click', v.onCancel);
      children.push(x);
    }
    this.dlg.replaceChildren(...children.map((c) => (typeof c === 'string' ? document.createTextNode(c) : c)));
    // A dialog can't change between modal and not while open: reopen it.
    const wasModal = this.dlg.dataset.modal === '1';
    if (this.dlg.open && wasModal !== v.modal) this.dlg.close();
    if (!this.dlg.open) {
      if (v.modal) this.dlg.showModal();
      else this.dlg.show();
    }
    this.dlg.dataset.modal = v.modal ? '1' : '0';
    this.centre();
    if (v.modal) (list.querySelector('button:not([disabled])') as HTMLButtonElement | null)?.focus();
  }
}

/** The large portrait column: the same box in every popup. */
function portraitOf(v: PopupView): HTMLElement {
  if (v.picture) {
    const img = document.createElement('img');
    img.className = v.pixelArt ? 'pf-picture pixel' : 'pf-picture';
    img.src = v.picture;
    img.alt = v.title;
    return img;
  }
  const box = el('div', 'pf-picture pf-plain');
  if (v.sprite) {
    // pixel art scaled to fill the square box, without smoothing
    const sp = v.sprite;
    const art = el('div', 'pf-sprite');
    Object.assign(art.style, {
      backgroundImage: `url(${sp.url})`,
      backgroundSize: `${sp.sheetCols * 100}% ${sp.sheetRows * 100}%`,
      backgroundPosition: `${sp.sheetCols > 1 ? (sp.col / (sp.sheetCols - 1)) * 100 : 0}% ${sp.sheetRows > 1 ? (sp.row / (sp.sheetRows - 1)) * 100 : 0}%`,
    });
    box.append(art);
  } else box.append(el('span', 'pf-initial', v.title.trim().charAt(0).toUpperCase()));
  return box;
}

function el(tag: string, cls: string, ...children: (Node | string)[]): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const c of children) e.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return e;
}
