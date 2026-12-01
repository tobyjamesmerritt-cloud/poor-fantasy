/**
 * Top menu bar (Game / Preferences / About); About and Controls open in the popup frame (helpDialogs.ts).
 * Menu items that trigger game actions use data-command like other buttons
 * (wired in Hud); this module only handles opening/closing and preferences.
 */
import type { PrefsStore, Difficulty, TextSize, PanelSide } from './prefs';
import type { HelpDialogs } from './helpDialogs';

export function initMenu(prefs: PrefsStore, help: HelpDialogs): void {
  const menus = [...document.querySelectorAll<HTMLElement>('.menu')];
  const closeAll = () => menus.forEach((m) => m.classList.remove('open'));

  for (const m of menus) {
    m.querySelector('.menu-btn')!.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasOpen = m.classList.contains('open');
      closeAll();
      if (!wasOpen) m.classList.add('open');
    });
    // Picking an action closes the menu; toggling a preference keeps it open.
    m.querySelectorAll('.menu-panel button').forEach((b) => b.addEventListener('click', closeAll));
    m.querySelector('.menu-panel')!.addEventListener('click', (e) => e.stopPropagation());
  }
  document.addEventListener('click', closeAll);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });

  // Preferences
  const grid = document.getElementById('pref-grid') as HTMLInputElement;
  const autoEnd = document.getElementById('pref-autoend') as HTMLInputElement;
  const text = document.getElementById('pref-text') as HTMLSelectElement;
  const difficulty = document.getElementById('pref-difficulty') as HTMLSelectElement;
  const panel = document.getElementById('pref-panel') as HTMLSelectElement;
  const sound = document.getElementById('pref-sound') as HTMLInputElement;
  const master = document.getElementById('pref-master') as HTMLInputElement;
  const music = document.getElementById('pref-music') as HTMLInputElement;
  const effects = document.getElementById('pref-effects') as HTMLInputElement;
  const sync = () => {
    const p = prefs.get();
    grid.checked = p.grid;
    autoEnd.checked = p.autoEndTurn;
    text.value = p.textSize;
    difficulty.value = p.difficulty;
    panel.value = p.panelSide;
    sound.checked = p.soundOn;
    master.value = String(Math.round(p.masterVolume * 100));
    music.value = String(Math.round(p.musicVolume * 100));
    effects.value = String(Math.round(p.effectsVolume * 100));
  };
  sync();
  grid.addEventListener('change', () => prefs.set('grid', grid.checked));
  autoEnd.addEventListener('change', () => prefs.set('autoEndTurn', autoEnd.checked));
  text.addEventListener('change', () => prefs.set('textSize', text.value as TextSize));
  difficulty.addEventListener('change', () => prefs.set('difficulty', difficulty.value as Difficulty));
  panel.addEventListener('change', () => prefs.set('panelSide', panel.value as PanelSide));
  sound.addEventListener('change', () => prefs.set('soundOn', sound.checked));
  master.addEventListener('input', () => prefs.set('masterVolume', Number(master.value) / 100));
  music.addEventListener('input', () => prefs.set('musicVolume', Number(music.value) / 100));
  effects.addEventListener('input', () => prefs.set('effectsVolume', Number(effects.value) / 100));

  // About and Controls open in the shared popup frame
  document.getElementById('open-about')!.addEventListener('click', () => help.about());
  document.getElementById('open-controls')!.addEventListener('click', () => help.controls());
}
