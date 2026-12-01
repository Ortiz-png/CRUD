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
      value: programas.length,
      meta: `${activePrograms} activo(s)`,
    },
    {
      href: './views/aprendices.html',
      label: 'Aprendices',
      value: aprendices.length,
      meta: `${activeAprendices} activo(s)`,
    },
    {
      href: './views/instructores.html',
      label: 'Instructores',
      value: instructores.length,
      meta: `${activeInstructores} activo(s)`,
    },
    {
      href: './views/cursos.html',
      label: 'Cursos',
      value: cursos.length,
      meta: `${availableCursos} disponible(s)`,
    },
    {
      href: './views/matriculas.html',
      label: 'Matrículas',
      value: matriculas.length,
      meta: `${activeMatriculas} matriculado(s)`,
    },
    {
      href: './views/calificaciones.html',
      label: 'Calificaciones',
      value: calificaciones.length,
      meta: `Promedio general: ${avgNota}`,
    },
  ];

  kpiGrid.innerHTML = cards
    .map(
      (c) => `
      <a href="${c.href}" class="kpi-card">
        <span class="kpi-label">${escapeHtml(c.label)}</span>
        <span class="kpi-value">${escapeHtml(c.value)}</span>
        <span class="kpi-meta">${escapeHtml(c.meta)}</span>
      </a>
    `
    )
    .join('');
}

function renderGradeSummary(grouped) {
  if (!grouped.length) {
    gradeSummary.innerHTML = '<p class="state-desc">Aún no hay calificaciones registradas.</p>';
    return;
  }

  const ordered = sortRows(grouped, 'promedio', 'desc').slice(0, 6);
  gradeSummary.innerHTML = `
    <ul class="list-clean">
      ${ordered
        .map(
          (g) => `
          <li class="list-item">
            <div>
              <div style="font-weight: 600;">${escapeHtml(g.aprendizNombre)}</div>
              <div style="font-size: 0.84rem; color: var(--text-muted);">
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
  serverStatus.className = 'badge badge-neutral';
  serverStatus.textContent = 'Conectando...';
  loadingState(recentContainer, 4);
  gradeSummary.innerHTML = '<div class="skeleton-row"></div>';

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

    serverStatus.className = 'badge badge-success';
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
    serverStatus.className = 'badge badge-danger';
    serverStatus.textContent = 'API sin conexión';
    kpiGrid.innerHTML = '';
    errorState(recentContainer, error.message, loadDashboard);
    gradeSummary.innerHTML = `<p class="state-desc">${escapeHtml(error.message)}</p>`;
  }
}

btnRefresh.addEventListener('click', loadDashboard);
loadDashboard();
