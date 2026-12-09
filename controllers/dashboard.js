import { api } from '../models/api.js';
import { escapeHtml } from '../models/utils.js';
import { initAppShell } from '../views/ui.js';

initAppShell({ activePage: 'dashboard', isRoot: true });

const kpiGrid = document.getElementById('kpi-grid');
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
      <div class="col">
        <a href="${c.href}" class="card app-card h-100 text-decoration-none text-body kpi-link">
          <div class="card-body d-flex flex-column justify-content-between p-3 p-md-4 gap-2">
            <div class="d-flex justify-content-between align-items-center">
              <span class="fw-semibold">${escapeHtml(c.label)}</span>
              <div class="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0 ${c.tint}" style="width: 42px; height: 42px;">
                <i class="bi ${c.icon} fs-5"></i>
              </div>
            </div>
            <div>
              <div class="fs-2 fw-bold lh-1 mb-1" style="font-family: 'IBM Plex Mono', monospace;">${escapeHtml(c.value)}</div>
              <div class="text-body-secondary small">${escapeHtml(c.meta)}</div>
            </div>
          </div>
        </a>
      </div>
    `
    )
    .join('');
}

async function loadDashboard() {
  serverStatus.className = 'badge rounded-pill bg-secondary-subtle text-secondary-emphasis';
  serverStatus.textContent = 'Conectando...';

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
  } catch (error) {
    serverStatus.className = 'badge rounded-pill bg-danger-subtle text-danger-emphasis';
    serverStatus.textContent = 'API sin conexión';
    kpiGrid.innerHTML = '';
  }
}

btnRefresh.addEventListener('click', loadDashboard);
loadDashboard();
