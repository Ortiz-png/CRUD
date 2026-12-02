import { escapeHtml } from '../models/utils.js';

const ACTIVE_NAV = [
  { key: 'dashboard', label: 'Inicio', icon: 'bi-house', rootHref: './index.html', viewHref: '../index.html' },
  { key: 'programas', label: 'Programas', icon: 'bi-journal-bookmark', rootHref: './views/programas.html', viewHref: './programas.html' },
  { key: 'aprendices', label: 'Aprendices', icon: 'bi-people', rootHref: './views/aprendices.html', viewHref: './aprendices.html' },
];

const UPCOMING_NAV = [
  { key: 'instructores', label: 'Instructores', icon: 'bi-person-badge', rootHref: './views/instructores.html', viewHref: './instructores.html' },
  { key: 'cursos', label: 'Cursos', icon: 'bi-easel', rootHref: './views/cursos.html', viewHref: './cursos.html' },
  { key: 'matriculas', label: 'Matrículas', icon: 'bi-card-checklist', rootHref: './views/matriculas.html', viewHref: './matriculas.html' },
  { key: 'calificaciones', label: 'Calificaciones', icon: 'bi-award', rootHref: './views/calificaciones.html', viewHref: './calificaciones.html' },
];

function renderNavItems(items, activePage, isRoot) {
  return items
    .map((item) => {
      const href = isRoot ? item.rootHref : item.viewHref;
      const isCurrent = item.key === activePage;
      return `
        <li class="nav-item">
          <a
            href="${href}"
            class="nav-link d-flex align-items-center gap-2 px-3 py-2 rounded-2 ${isCurrent ? 'sidebar-link-active fw-semibold' : 'text-body-secondary sidebar-link'}"
            ${isCurrent ? 'aria-current="page"' : ''}
          ><i class="bi ${item.icon}"></i><span>${escapeHtml(item.label)}</span></a>
        </li>
      `;
    })
    .join('');
}

// Barra lateral y menú móvil común
export function initAppShell({ activePage = 'dashboard', isRoot = false } = {}) {
  const headerSlot = document.getElementById('app-header');
  const footerSlot = document.getElementById('app-footer');

  if (headerSlot) {
    const activeLinks = renderNavItems(ACTIVE_NAV, activePage, isRoot);
    const upcomingLinks = renderNavItems(UPCOMING_NAV, activePage, isRoot);
    const homeHref = isRoot ? './index.html' : '../index.html';

    headerSlot.innerHTML = `
      <div class="d-lg-none d-flex align-items-center justify-content-between px-3 py-2 border-bottom border-secondary-subtle app-sidebar">
        <a href="${homeHref}" class="navbar-brand fw-semibold d-flex align-items-center gap-2 text-decoration-none text-body">
          <i class="bi bi-mortarboard-fill text-warning"></i>
          <span>Gestión Académica</span>
        </a>
        <button
          class="btn btn-outline-secondary btn-sm"
          type="button"
          data-bs-toggle="offcanvas"
          data-bs-target="#sidebarNav"
          aria-controls="sidebarNav"
          aria-label="Abrir menú"
        >
          <i class="bi bi-list fs-5"></i>
        </button>
      </div>

      <aside
        class="offcanvas-lg offcanvas-start app-sidebar border-end border-secondary-subtle h-100"
        tabindex="-1"
        id="sidebarNav"
        aria-label="Menú lateral"
      >
        <div class="offcanvas-header border-bottom border-secondary-subtle d-lg-none">
          <h5 class="offcanvas-title fw-semibold">
            <i class="bi bi-mortarboard-fill text-warning me-2"></i>Gestión Académica
          </h5>
          <button type="button" class="btn-close" data-bs-dismiss="offcanvas" data-bs-target="#sidebarNav" aria-label="Cerrar"></button>
        </div>
        <div class="offcanvas-body d-flex flex-column p-3 h-100">
          <a href="${homeHref}" class="d-none d-lg-flex align-items-center gap-2 px-2 py-2 mb-3 text-decoration-none text-body fw-semibold border-bottom border-secondary-subtle pb-3">
            <i class="bi bi-mortarboard-fill text-warning fs-5"></i>
            <span>Gestión Académica</span>
          </a>

          <div class="text-uppercase text-body-secondary small fw-semibold px-2 mb-2" style="font-size: 0.72rem; letter-spacing: 0.05em;">
            Módulos activos
          </div>
          <ul class="nav nav-pills flex-column gap-1 mb-3">
            ${activeLinks}
          </ul>

          <div class="text-uppercase text-body-secondary small fw-semibold px-2 mb-2 pt-2 border-top border-secondary-subtle" style="font-size: 0.72rem; letter-spacing: 0.05em;">
            Próximos módulos
          </div>
          <ul class="nav nav-pills flex-column gap-1">
            ${upcomingLinks}
          </ul>
        </div>
      </aside>
    `;
  }

  if (footerSlot) {
    footerSlot.innerHTML = '';
  }
}

export function badge(text, variant = 'neutral') {
  const bsMap = {
    neutral: 'bg-secondary-subtle text-secondary-emphasis',
    success: 'bg-success-subtle text-success-emphasis',
    danger: 'bg-danger-subtle text-danger-emphasis',
    warning: 'bg-warning-subtle text-warning-emphasis',
    info: 'bg-primary-subtle text-primary-emphasis',
  };
  const cls = bsMap[variant] ?? 'bg-secondary-subtle text-secondary-emphasis';
  return `<span class="badge rounded-pill ${cls}">${escapeHtml(text)}</span>`;
}

function getToastContainer() {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
    document.body.appendChild(container);
  }
  return container;
}

export function toast(message, type = 'info', durationMs = 3500) {
  const container = getToastContainer();
  const bgMap = {
    success: 'text-bg-success',
    error: 'text-bg-danger',
    warning: 'text-bg-warning',
    info: 'text-bg-primary',
  };
  const el = document.createElement('div');
  el.className = `toast align-items-center ${bgMap[type] ?? 'text-bg-secondary'} border-0`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">${escapeHtml(message)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button>
    </div>
  `;
  container.appendChild(el);

  const bsToast = window.bootstrap?.Toast?.getOrCreateInstance(el, { delay: durationMs });
  if (bsToast) {
    el.addEventListener('hidden.bs.toast', () => el.remove());
    bsToast.show();
  } else if (durationMs > 0) {
    el.classList.add('show');
    setTimeout(() => el.remove(), durationMs);
  }
}

export function loadingState(container, rows = 5) {
  const skeletonRows = Array.from({ length: rows })
    .map(() => '<div class="skeleton-row"></div>')
    .join('');

  container.innerHTML = `
    <div class="skeleton-list" aria-busy="true" aria-label="Cargando datos">
      ${skeletonRows}
    </div>
  `;
}

export function emptyState(container, title, message = '') {
  container.innerHTML = `
    <div class="state-box" role="status">
      <p class="state-title">${escapeHtml(title)}</p>
      ${message ? `<p class="state-desc">${escapeHtml(message)}</p>` : ''}
    </div>
  `;
}

export function errorState(container, message, onRetry = null) {
  container.innerHTML = `
    <div class="state-box" role="alert">
      <p class="state-title">No fue posible cargar la información</p>
      <p class="state-desc">${escapeHtml(message)}</p>
      ${
        onRetry
          ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-retry>Reintentar</button>'
          : ''
      }
    </div>
  `;

  if (onRetry) {
    container.querySelector('[data-retry]')?.addEventListener('click', onRetry);
  }
}

// Dibuja la tabla con ordenamiento y botones de acción
export function renderTable(
  container,
  columns,
  rows,
  actions = [],
  { sortKey = null, sortDir = 'asc', onSort = null, emptyMessage = 'No hay registros que coincidan con los criterios actuales.' } = {}
) {
  if (!rows.length) {
    emptyState(container, 'Sin resultados', emptyMessage);
    return;
  }

  const headHtml = columns
    .map((col) => {
      if (!col.sortable || !onSort) {
        return `<th scope="col">${escapeHtml(col.label)}</th>`;
      }
      const isSorted = sortKey === col.key;
      const ariaSort = isSorted ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';
      const arrow = isSorted ? (sortDir === 'asc' ? '↑' : '↓') : '↕';
      return `
        <th scope="col" aria-sort="${ariaSort}">
          <button type="button" class="sort-btn" data-sort-key="${escapeHtml(col.key)}">
            <span>${escapeHtml(col.label)}</span>
            <span aria-hidden="true">${arrow}</span>
          </button>
        </th>
      `;
    })
    .join('');

  const hasActions = actions.length > 0;
  const bodyHtml = rows
    .map((row) => {
      const cells = columns
        .map((col) => {
          const content = col.render ? col.render(row) : escapeHtml(row[col.key] ?? '—');
          const cls = col.numeric ? ' class="num-cell"' : '';
          return `<td${cls}>${content}</td>`;
        })
        .join('');

      const actionsCell = hasActions
        ? `<td>
            <div class="table-actions">
              ${actions
                .map(
                  (act, idx) => `
                  <button
                    type="button"
                    class="btn ${act.className ?? 'btn-sm btn-outline-secondary'}"
                    data-action-idx="${idx}"
                    data-row-id="${escapeHtml(row.id)}"
                  >${escapeHtml(act.label)}</button>
                `
                )
                .join('')}
            </div>
          </td>`
        : '';

      return `<tr>${cells}${actionsCell}</tr>`;
    })
    .join('');

  container.innerHTML = `
    <div class="table-responsive">
      <table class="table table-hover align-middle mb-0">
        <thead>
          <tr>
            ${headHtml}
            ${hasActions ? '<th scope="col">Acciones</th>' : ''}
          </tr>
        </thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    </div>
  `;

  if (onSort) {
    container.querySelectorAll('[data-sort-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSort(btn.getAttribute('data-sort-key'));
      });
    });
  }

  if (hasActions) {
    container.querySelectorAll('[data-action-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-action-idx'));
        const rowId = btn.getAttribute('data-row-id');
        const row = rows.find((item) => String(item.id) === String(rowId));
        if (row && actions[idx]?.onClick) {
          actions[idx].onClick(row);
        }
      });
    });
  }
}

// Pinta los errores debajo de cada campo del modal
function applyFormErrors(form, errors = {}) {
  form.querySelectorAll('.is-invalid').forEach((el) => {
    el.classList.remove('is-invalid');
    el.removeAttribute('aria-invalid');
  });
  form.querySelectorAll('.invalid-feedback').forEach((el) => el.remove());

  let firstInvalid = null;
  for (const [fieldName, message] of Object.entries(errors)) {
    const input = form.querySelector(`[name="${CSS.escape(fieldName)}"]`);
    if (!input) continue;
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    const errorEl = document.createElement('div');
    errorEl.className = 'invalid-feedback d-block';
    errorEl.textContent = message;
    input.parentElement?.appendChild(errorEl);
    if (!firstInvalid) firstInvalid = input;
  }

  firstInvalid?.focus();
}

// Abre el modal de crear o editar con Bootstrap 5
export function openModal({ title, formHtml, submitLabel = 'Guardar', onSubmit }) {
  const modalEl = document.createElement('div');
  modalEl.className = 'modal fade';
  modalEl.tabIndex = -1;
  const titleId = `modal-title-${Date.now()}`;
  modalEl.setAttribute('aria-labelledby', titleId);

  modalEl.innerHTML = `
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content app-card">
        <div class="modal-header border-secondary-subtle">
          <h2 id="${titleId}" class="modal-title fs-6 fw-semibold">${escapeHtml(title)}</h2>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
        </div>
        <form novalidate>
          <div class="modal-body">${formHtml}</div>
          <div class="modal-footer border-secondary-subtle">
            <button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-primary btn-sm" data-submit-modal>${escapeHtml(submitLabel)}</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.body.appendChild(modalEl);
  const bsModal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
  const form = modalEl.querySelector('form');
  const submitBtn = modalEl.querySelector('[data-submit-modal]');

  modalEl.addEventListener('shown.bs.modal', () => {
    form.querySelector('input, select, textarea')?.focus();
  });
  modalEl.addEventListener('hidden.bs.modal', () => {
    bsModal.dispose();
    modalEl.remove();
  });

  const close = () => bsModal.hide();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const setErrors = (errors) => applyFormErrors(form, errors);
    setErrors({});

    submitBtn.disabled = true;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Guardando...';

    try {
      await onSubmit(formData, setErrors, close, form);
    } finally {
      if (document.body.contains(modalEl)) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    }
  });

  bsModal.show();
}

// Modal de confirmación para eliminar con Bootstrap 5
export function confirmDialog({
  title = 'Confirmar acción',
  message = '¿Deseas continuar?',
  confirmLabel = 'Eliminar',
  danger = true,
} = {}) {
  return new Promise((resolve) => {
    let resolved = false;
    const modalEl = document.createElement('div');
    modalEl.className = 'modal fade';
    modalEl.tabIndex = -1;
    const titleId = `confirm-title-${Date.now()}`;
    modalEl.setAttribute('aria-labelledby', titleId);

    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered modal-sm">
        <div class="modal-content app-card">
          <div class="modal-header border-secondary-subtle">
            <h2 id="${titleId}" class="modal-title fs-6 fw-semibold">${escapeHtml(title)}</h2>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
          </div>
          <div class="modal-body">
            <p class="mb-0 small text-body-secondary">${escapeHtml(message)}</p>
          </div>
          <div class="modal-footer border-secondary-subtle">
            <button type="button" class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Cancelar</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" data-confirm>
              ${escapeHtml(confirmLabel)}
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modalEl);
    const bsModal = window.bootstrap.Modal.getOrCreateInstance(modalEl);

    modalEl.querySelector('[data-confirm]')?.addEventListener('click', () => {
      resolved = true;
      resolve(true);
      bsModal.hide();
    });

    modalEl.addEventListener('hidden.bs.modal', () => {
      if (!resolved) resolve(false);
      bsModal.dispose();
      modalEl.remove();
    });

    bsModal.show();
  });
}
