/* Barre flottante du minuteur de repos automatique (au-dessus de la navigation basse). */

import { restTimer } from '../timer.js';
import { formatRestTime } from '../calc.js';
import { escapeHtml } from './icons.js';

export function mountTimerBar() {
  const host = document.getElementById('timerBarHost');
  if (!host) return;

  restTimer.subscribe((snap) => {
    if (!snap.active) {
      host.hidden = true;
      host.innerHTML = '';
      return;
    }

    host.hidden = false;
    const timeText = snap.finished ? 'TERMINÉ !' : formatRestTime(snap.remainingSec);
    const labelText = snap.finished
      ? `${snap.label || 'Repos'} — Go série suivante`
      : `${snap.label || 'Repos'}${snap.paused ? ' (pause)' : ''}`;

    host.innerHTML = `
      <div class="timer-bar ${snap.finished ? 'is-finished' : ''}">
        <div class="timer-top">
          <div>
            <div class="timer-display">${escapeHtml(timeText)}</div>
            <div class="timer-label">${escapeHtml(labelText)}</div>
          </div>
          <div class="timer-controls">
            ${snap.finished ? `
              <button type="button" class="timer-btn" data-timer="plus">+15s</button>
              <button type="button" class="timer-btn is-done" data-timer="skip">OK</button>
            ` : `
              <button type="button" class="timer-btn" data-timer="minus">-15s</button>
              <button type="button" class="timer-btn is-primary" data-timer="toggle">${snap.paused ? 'Reprendre' : 'Pause'}</button>
              <button type="button" class="timer-btn" data-timer="plus">+15s</button>
              <button type="button" class="timer-btn" data-timer="skip" title="Passer le repos">Skip</button>
            `}
          </div>
        </div>
        <div class="timer-progress" style="width: ${Math.round(snap.progress * 100)}%;"></div>
      </div>
    `;

    host.querySelector('[data-timer="minus"]')?.addEventListener('click', () => restTimer.adjust(-15));
    host.querySelector('[data-timer="plus"]')?.addEventListener('click', () => restTimer.adjust(15));
    host.querySelector('[data-timer="toggle"]')?.addEventListener('click', () => restTimer.togglePause());
    host.querySelector('[data-timer="skip"]')?.addEventListener('click', () => restTimer.skip());
  });
}
