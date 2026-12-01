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
      value: programas.length,
      meta: `${activePrograms} activo(s)`,
    },
    {
      href: './views/aprendices.html',
      label: 'Aprendices',
      icon: 'bi-people',
      value: aprendices.length,
      meta: `${activeAprendices} activo(s)`,
    },
    {
      href: './views/instructores.html',
      label: 'Instructores',
      icon: 'bi-person-badge',
      value: instructores.length,
      meta: `${activeInstructores} activo(s)`,
    },
    {
      href: './views/cursos.html',
      label: 'Cursos',
      icon: 'bi-easel',
      value: cursos.length,
      meta: `${availableCursos} disponible(s)`,
    },
    {
      href: './views/matriculas.html',
      label: 'Matrículas',
      icon: 'bi-card-checklist',
      value: matriculas.length,
      meta: `${activeMatriculas} matriculado(s)`,
    },
    {
      href: './views/calificaciones.html',
      label: 'Calificaciones',
      icon: 'bi-award',
      value: calificaciones.length,
      meta: `Promedio: ${avgNota}`,
    },
  ];

  kpiGrid.innerHTML = cards
    .map(
      (c) => `
      <div class="col-6 col-md-4 col-xl-2">
        <a href="${c.href}" class="card h-100 text-decoration-none text-dark shadow-sm kpi-link">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-center text-muted small mb-2">
              <span>${escapeHtml(c.label)}</span>
              <i class="bi ${c.icon}"></i>
            </div>
            <div class="fs-3 fw-bold lh-1 mb-1">${escapeHtml(c.value)}</div>
            <div class="text-muted small">${escapeHtml(c.meta)}</div>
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

  const ordered = sortRows(grouped, 'promedio', 'desc').slice(0, 6);
  gradeSummary.innerHTML = `
    <ul class="list-group list-group-flush">
      ${ordered
        .map(
          (g) => `
          <li class="list-group-item px-0 d-flex justify-content-between align-items-center gap-2">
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
  serverStatus.className = 'badge text-bg-secondary';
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

    serverStatus.className = 'badge text-bg-success';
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
