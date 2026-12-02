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

  const rows = [
    {
      href: './views/programas.html',
      label: 'Programas',
      total: programas.length,
      detail: `${activePrograms} activo(s)`,
      ready: true,
    },
    {
      href: './views/aprendices.html',
      label: 'Aprendices',
      total: aprendices.length,
      detail: `${activeAprendices} activo(s)`,
      ready: false,
    },
    {
      href: './views/instructores.html',
      label: 'Instructores',
      total: instructores.length,
      detail: `${activeInstructores} activo(s)`,
      ready: false,
    },
    {
      href: './views/cursos.html',
      label: 'Cursos',
      total: cursos.length,
      detail: `${availableCursos} disponible(s)`,
      ready: false,
    },
    {
      href: './views/matriculas.html',
      label: 'Matrículas',
      total: matriculas.length,
      detail: `${activeMatriculas} matriculado(s)`,
      ready: false,
    },
    {
      href: './views/calificaciones.html',
      label: 'Calificaciones',
      total: calificaciones.length,
      detail: `Promedio ${avgNota}`,
      ready: false,
    },
  ];

  kpiGrid.innerHTML = `
    <div class="table-responsive">
      <table class="table table-hover align-middle mb-0">
        <thead>
          <tr>
            <th>Módulo</th>
            <th class="text-end">Registros</th>
            <th>Resumen</th>
            <th>Estado</th>
            <th class="text-end">Acceso</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) => `
              <tr>
                <td class="fw-semibold">${escapeHtml(r.label)}</td>
                <td class="num-cell">${escapeHtml(r.total)}</td>
                <td class="text-body-secondary small">${escapeHtml(r.detail)}</td>
                <td>${badge(r.ready ? 'Activo' : 'En desarrollo', r.ready ? 'success' : 'neutral')}</td>
                <td class="text-end">
                  <a href="${r.href}" class="btn btn-sm btn-outline-secondary">Abrir</a>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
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
