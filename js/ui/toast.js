/* Notifications toast et modales propres (sans alert/confirm natifs). */

import { escapeHtml } from './icons.js';

export function showToast(message, type = 'info', durationMs = 2600) {
  const host = document.getElementById('toastHost');
  if (!host) return;

  const el = document.createElement('div');
  el.className = `toast is-${type}`;
  el.textContent = message;
  host.appendChild(el);

  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, durationMs);
}

export function openModal({ title, contentHtml, onBind }) {
  const host = document.getElementById('modalHost');
  if (!host) return () => {};

  host.hidden = false;
  host.innerHTML = `
    <div class="modal-sheet" role="dialog" aria-modal="true">
      <h2 class="modal-title">${escapeHtml(title)}</h2>
      <div class="modal-body">${contentHtml}</div>
    </div>
  `;

  const close = () => {
    host.hidden = true;
    host.innerHTML = '';
  };

  host.onclick = (e) => {
    if (e.target === host) close();
  };

  if (typeof onBind === 'function') {
    onBind(host.querySelector('.modal-sheet'), close);
  }
  return close;
}

export function confirmDialog({ title = 'Confirmation', message, confirmLabel = 'Confirmer', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const close = openModal({
      title,
      contentHtml: `
        <p class="muted" style="margin:0;">${escapeHtml(message)}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="cancel">Annuler</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm">${escapeHtml(confirmLabel)}</button>
        </div>
      `,
      onBind(sheet, doClose) {
        sheet.querySelector('[data-action="cancel"]').onclick = () => {
          doClose();
          finish(false);
        };
        sheet.querySelector('[data-action="confirm"]').onclick = () => {
          doClose();
          finish(true);
        };
      }
    });

    // If dismissed by backdrop click
    const host = document.getElementById('modalHost');
    const origClick = host.onclick;
    host.onclick = (e) => {
      if (e.target === host) {
        close();
        finish(false);
      } else if (origClick) {
        origClick(e);
      }
    };
  });
}
