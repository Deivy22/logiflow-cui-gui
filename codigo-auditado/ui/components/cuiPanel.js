/**
 * LogiFlow S.A. — Panel Conversacional Multimodal (CUI 30%)
 * Mantiene historial persistente, muestra el contexto seleccionado desde la GUI
 * y ejecuta comandos locales en lenguaje natural con sincronización bidireccional.
 */

import { store } from '../../core/state/store.js';
import { processCuiCommand } from '../../core/engine/cuiEngine.js';
import { buildQuickChips, getRoleProfile } from '../../core/engine/activeInference.js';
import { navigate } from '../../core/router.js';
import { icon } from './icons.js';

function escapeHtml(text) {
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function mountCuiPanel(containerEl) {
  if (!containerEl) return () => {};

  containerEl.innerHTML = `
    <section class="lf-cui-panel" aria-label="Asistente IA Conversacional Sincronizado">
      <header class="lf-cui-header">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style="background: var(--ai-bg); color: var(--ai-ink); border: 1px solid var(--ai-border);">
            ${icon('sparkle', { size: 17 })}
          </span>
          <div class="min-w-0 leading-tight">
            <h2 class="text-sm font-semibold m-0 truncate" style="color: var(--ink-primary);">Asistente IA LogiFlow</h2>
            <p id="cui-role-subtitle" class="text-xs m-0 truncate" style="color: var(--ink-muted);"></p>
          </div>
        </div>
        <button type="button" id="cui-clear-btn" class="lf-btn lf-btn-ghost text-xs"
                style="padding: 0.3rem 0.55rem;" title="Reiniciar conversación">
          ${icon('refresh', { size: 14 })}
        </button>
      </header>

      <div id="cui-context-bar" class="lf-cui-context-bar" hidden></div>

      <div id="cui-messages" class="lf-cui-messages" role="log" aria-live="polite" aria-label="Historial de conversación"></div>

      <div id="cui-chips" class="lf-cui-chips" aria-label="Sugerencias rápidas de Inferencia Activa"></div>

      <form id="cui-form" class="lf-cui-form" autocomplete="off">
        <label for="cui-input" class="sr-only">Escribe una consulta o comando logístico</label>
        <input id="cui-input" type="text" class="lf-input"
               placeholder="Ej.: filtra stock crítico, reponer SKU-101…" />
        <button type="submit" class="lf-btn lf-btn-primary shrink-0" aria-label="Enviar consulta">
          ${icon('send', { size: 16 })}
        </button>
      </form>
    </section>
  `;

  const subtitleEl = containerEl.querySelector('#cui-role-subtitle');
  const contextBarEl = containerEl.querySelector('#cui-context-bar');
  const messagesEl = containerEl.querySelector('#cui-messages');
  const chipsEl = containerEl.querySelector('#cui-chips');
  const formEl = containerEl.querySelector('#cui-form');
  const inputEl = containerEl.querySelector('#cui-input');
  const clearBtn = containerEl.querySelector('#cui-clear-btn');

  function renderPanel(state, scrollToBottom = false) {
    const roleProfile = getRoleProfile(state.role);
    if (subtitleEl) {
      subtitleEl.textContent = `CUI ↔ GUI · ${roleProfile.shortLabel} (${state.preferences.aiProactivity})`;
    }

    // Barra de contexto sincronizado desde la GUI
    if (contextBarEl) {
      if (state.uiContext) {
        contextBarEl.hidden = false;
        contextBarEl.innerHTML = `
          <div class="min-w-0 truncate">
            <strong>Contexto GUI:</strong> ${escapeHtml(state.uiContext.label)}
          </div>
          <button type="button" id="cui-clear-ctx" class="lf-btn lf-btn-ghost text-xs shrink-0"
                  style="padding: 0.15rem 0.4rem;" aria-label="Quitar contexto seleccionado">
            ${icon('close', { size: 13 })}
          </button>
        `;
        contextBarEl.querySelector('#cui-clear-ctx')?.addEventListener('click', () => {
          store.clearUiContext();
        });
      } else {
        contextBarEl.hidden = true;
        contextBarEl.innerHTML = '';
      }
    }

    // Mensajes del historial persistente
    if (messagesEl) {
      messagesEl.innerHTML = state.chatHistory.map((msg) => {
        const isAi = msg.sender === 'ai';
        const badgeHtml = msg.actionBadge
          ? `<div class="mb-1.5"><span class="lf-badge lf-badge-ai">${escapeHtml(msg.actionBadge)}</span></div>`
          : '';
        const routeBtnHtml = msg.routeAction
          ? `<div class="mt-2">
               <button type="button" class="lf-btn lf-btn-soft text-xs cui-route-jump"
                       data-hash="${escapeHtml(msg.routeAction.hash)}" style="padding: 0.3rem 0.65rem;">
                 <span>${escapeHtml(msg.routeAction.label)}</span>
                 ${icon('arrowRight', { size: 13 })}
               </button>
             </div>`
          : '';

        return `
          <article class="lf-msg ${isAi ? 'lf-msg-ai' : 'lf-msg-user'}">
            ${badgeHtml}
            <div>${escapeHtml(msg.text)}</div>
            ${routeBtnHtml}
            <div class="lf-msg-meta">
              <span>${isAi ? 'Asistente LogiFlow' : 'Tú'}</span>
              <span>${escapeHtml(msg.timestamp)}</span>
            </div>
          </article>
        `;
      }).join('');

      messagesEl.querySelectorAll('.cui-route-jump').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetHash = btn.getAttribute('data-hash');
          if (targetHash) navigate(targetHash);
        });
      });

      if (scrollToBottom) {
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }
    }

    // Chips rápidos generados por Inferencia Activa
    if (chipsEl) {
      const chips = buildQuickChips(state);
      chipsEl.innerHTML = chips.map((chip) => `
        <button type="button" class="lf-chip" data-command="${escapeHtml(chip.command)}">
          ${escapeHtml(chip.label)}
        </button>
      `).join('');

      chipsEl.querySelectorAll('.lf-chip').forEach((chipBtn) => {
        chipBtn.addEventListener('click', () => {
          const cmd = chipBtn.getAttribute('data-command');
          if (cmd) processCuiCommand(cmd);
        });
      });
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const text = inputEl.value.trim();
    if (!text) return;
    inputEl.value = '';
    processCuiCommand(text);
    inputEl.focus();
  }

  function handleClear() {
    store.clearChatHistory();
  }

  formEl?.addEventListener('submit', handleSubmit);
  clearBtn?.addEventListener('click', handleClear);

  renderPanel(store.getState(), true);

  const unsubscribe = store.subscribe((nextState, changeType) => {
    if (['chat', 'context', 'role', 'preferences', 'inventory', 'reset'].includes(changeType)) {
      renderPanel(nextState, changeType === 'chat');
    }
  });

  return () => {
    formEl?.removeEventListener('submit', handleSubmit);
    clearBtn?.removeEventListener('click', handleClear);
    unsubscribe();
  };
}
