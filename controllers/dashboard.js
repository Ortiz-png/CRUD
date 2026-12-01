import { api } from '../models/api.js';
import {
  groupCalificacionesByMatricula,
  resolveCalificaciones,
  resolveMatriculas,
} from '../models/relations.js';
import { escapeHtml, formatDate, sortRows } from '../models/utils.js';
import {
  badge,
  errorState,
  initAppShell,
  loadingState,
  renderTable,
} from '../views/ui.js';

initAppShell({ activePage: 'dashboard', isRoot: true });

const kpiGrid = document.getElementById('kpi-grid');
const recentContainer = document.getElementById('recent-matriculas');
const gradeSummary = document.getElementById('grade-summary');
const serverStatus = document.getElementById('server-status');
const btnRefresh = document.getElementById('btn-refresh');

function renderKpis(data) {
  const { programas, aprendices, instructores, cursos, matriculas, calificaciones } = data;
  const activePrograms = programas.filter((p) => p.estado === true).length;
  const activeAprendices = aprendices.filter((a) => a.estado === 'Activo').length;
  const activeInstructores = instructores.filter((i) => i.estado === true).length;
  const availableCursos = cursos.filter((c) => c.estado === 'Disponible').length;
  const activeMatriculas = matriculas.filter((m) => m.estado === 'Matriculado').length;

  const avgNota =
    calificaciones.length > 0
      ? (
          calificaciones.reduce((acc, item) => acc + Number(item.nota || 0), 0) /
          calificaciones.length
        ).toFixed(2)
      : '—';

  const cards = [
    {
      href: './views/programas.html',
      label: 'Programas',
      icon: 'bi-journal-bookmark',
      tint: 'bg-primary-subtle text-primary',
      value: programas.length,
      meta: `${activePrograms} activos`,
    },
    {
      href: './views/aprendices.html',
      label: 'Aprendices',
      icon: 'bi-people',
      tint: 'bg-success-subtle text-success',
      value: aprendices.length,
      meta: `${activeAprendices} activos`,
    },
    {
      href: './views/instructores.html',
      label: 'Instructores',
      icon: 'bi-person-badge',
      tint: 'bg-info-subtle text-info-emphasis',
      value: instructores.length,
      meta: `${activeInstructores} activos`,
    },
    {
      href: './views/cursos.html',
      label: 'Cursos',
      icon: 'bi-easel',
      tint: 'bg-warning-subtle text-warning-emphasis',
      value: cursos.length,
      meta: `${availableCursos} disponibles`,
    },
    {
      href: './views/matriculas.html',
      label: 'Matrículas',
      icon: 'bi-card-checklist',
      tint: 'bg-secondary-subtle text-secondary-emphasis',
      value: matriculas.length,
      meta: `${activeMatriculas} matriculados`,
    },
    {
      href: './views/calificaciones.html',
      label: 'Calificaciones',
      icon: 'bi-award',
      tint: 'bg-primary-subtle text-primary',
      value: calificaciones.length,
      meta: `Promedio ${avgNota}`,
    },
  ];

  kpiGrid.innerHTML = cards
    .map(
      (c) => `
      <div class="col-sm-6 col-lg-4">
        <a href="${c.href}" class="card app-card h-100 text-decoration-none text-body kpi-link">
          <div class="card-body d-flex align-items-center gap-3 p-3">
            <div class="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0 ${c.tint}" style="width: 48px; height: 48px;">
              <i class="bi ${c.icon} fs-5"></i>
            </div>
            <div class="min-w-0">
              <div class="text-body-secondary small">${escapeHtml(c.label)}</div>
              <div class="d-flex align-items-baseline gap-2">
                <span class="fs-4 fw-bold lh-sm">${escapeHtml(c.value)}</span>
                <span class="text-body-secondary small">${escapeHtml(c.meta)}</span>
              </div>
            </div>
          </div>
        </a>
      </div>
    `
    )
    .join('');
}

function renderGradeSummary(grouped) {
  if (!grouped.length) {
    gradeSummary.innerHTML = '<p class="text-muted small mb-0">Aún no hay calificaciones registradas.</p>';
    return;
  }

  const ordered = sortRows(grouped, 'promedio', 'desc').slice(0, 4);
  gradeSummary.innerHTML = `
    <ul class="list-group list-group-flush">
      ${ordered
        .map(
          (g) => `
          <li class="list-group-item px-0 py-3 d-flex justify-content-between align-items-center gap-2">
            <div>
              <div class="fw-semibold small">${escapeHtml(g.aprendizNombre)}</div>
              <div class="text-muted small">
                ${escapeHtml(g.cursoNombre)} · ${g.cantidad} nota(s)
              </div>
            </div>
            ${badge(g.promedio.toFixed(1), g.promedio >= 3.0 ? 'success' : 'danger')}
          </li>
        `
        )
        .join('')}
    </ul>
  `;
}

async function loadDashboard() {
  serverStatus.className = 'badge rounded-pill bg-secondary-subtle text-secondary-emphasis';
  serverStatus.textContent = 'Conectando...';
  loadingState(recentContainer, 4);
  gradeSummary.innerHTML = '<p class="text-muted small mb-0">Cargando...</p>';

  try {
    const [programas, aprendices, instructores, cursos, matriculas, calificaciones] =
      await Promise.all([
        api.getAll('programas'),
        api.getAll('aprendices'),
        api.getAll('instructores'),
        api.getAll('cursos'),
        api.getAll('matriculas'),
        api.getAll('calificaciones'),
      ]);

    serverStatus.className = 'badge rounded-pill bg-success-subtle text-success-emphasis';
    serverStatus.textContent = 'API conectada';

    renderKpis({ programas, aprendices, instructores, cursos, matriculas, calificaciones });

    const resolvedMatriculas = sortRows(
      resolveMatriculas(matriculas, aprendices, cursos),
      'fechaMatricula',
      'desc'
    ).slice(0, 5);

    renderTable(
      recentContainer,
      [
        { key: 'aprendizNombre', label: 'Aprendiz' },
        { key: 'cursoNombre', label: 'Curso' },
        {
          key: 'fechaMatricula',
          label: 'Fecha',
          render: (r) => escapeHtml(formatDate(r.fechaMatricula)),
        },
        {
          key: 'estado',
          label: 'Estado',
          render: (r) =>
            badge(r.estado, r.estado === 'Matriculado' ? 'success' : 'danger'),
        },
      ],
      resolvedMatriculas
    );

    const resolvedCalificaciones = resolveCalificaciones(
      calificaciones,
      matriculas,
      aprendices,
      cursos
    );
    renderGradeSummary(groupCalificacionesByMatricula(resolvedCalificaciones));
  } catch (error) {
    serverStatus.className = 'badge text-bg-danger';
    serverStatus.textContent = 'API sin conexión';
    kpiGrid.innerHTML = '';
    errorState(recentContainer, error.message, loadDashboard);
    gradeSummary.innerHTML = `<p class="text-danger small mb-0">${escapeHtml(error.message)}</p>`;
  }
}

btnRefresh.addEventListener('click', loadDashboard);
loadDashboard();
