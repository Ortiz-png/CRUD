import { api } from '../models/api.js';
import {
  computePromediosPorMatricula,
  resolveCalificaciones,
  resolveMatriculas,
} from '../models/relations.js';
import { escapeHtml, formatDate, getTodayLocalISO, normalizeId, sortRows } from '../models/utils.js';
import { validateCalificacion } from '../models/validators.js';
import {
  badge,
  confirmDialog,
  errorState,
  initAppShell,
  loadingState,
  openModal,
  renderTable,
  toast,
} from '../views/ui.js';

initAppShell({ activePage: 'calificaciones' });

const state = {
  items: [],
  matriculas: [],
  aprendices: [],
  cursos: [],
  sortKey: 'fechaRegistro',
  sortDir: 'desc',
  avgSortKey: 'aprendizNombre',
  avgSortDir: 'asc',
};

const tableContainer = document.getElementById('table-container');
const averagesContainer = document.getElementById('averages-container');
const searchInput = document.getElementById('filter-search');
const matriculaSelect = document.getElementById('filter-matricula');
const resultadoSelect = document.getElementById('filter-resultado');
const countLabel = document.getElementById('records-count');
const averagesCountLabel = document.getElementById('averages-count');
const btnCreate = document.getElementById('btn-create');

const columns = [
  { key: 'aprendizNombre', label: 'Aprendiz', sortable: true },
  {
    key: 'cursoNombre',
    label: 'Curso',
    sortable: true,
    render: (r) => `${escapeHtml(r.cursoNombre)} <span class="text-body-secondary small">(${escapeHtml(r.cursoCodigo)})</span>`,
  },
  { key: 'actividad', label: 'Actividad', sortable: true },
  {
    key: 'fechaRegistro',
    label: 'Fecha',
    sortable: true,
    render: (r) => escapeHtml(formatDate(r.fechaRegistro)),
  },
  {
    key: 'nota',
    label: 'Nota',
    sortable: true,
    numeric: true,
    render: (r) => {
      const val = Number(r.nota);
      return badge(val.toFixed(1), val >= 3 ? 'success' : 'danger');
    },
  },
];

const averageColumns = [
  { key: 'aprendizNombre', label: 'Aprendiz', sortable: true },
  { key: 'aprendizDocumento', label: 'Documento', sortable: true, numeric: true },
  {
    key: 'cursoNombre',
    label: 'Curso',
    sortable: true,
    render: (r) => `${escapeHtml(r.cursoNombre)} <span class="text-body-secondary small">(${escapeHtml(r.cursoCodigo)})</span>`,
  },
  { key: 'cantidad', label: 'Notas', sortable: true, numeric: true },
  {
    key: 'promedio',
    label: 'Promedio',
    sortable: true,
    numeric: true,
    render: (r) => badge(Number(r.promedio).toFixed(2), r.promedio >= 3 ? 'success' : 'danger'),
  },
  {
    key: 'estadoResultado',
    label: 'Resultado',
    sortable: true,
    render: (r) => badge(r.estadoResultado, r.estadoResultado === 'Aprobado' ? 'success' : 'danger'),
  },
];

function populateMatriculaFilter() {
  const current = matriculaSelect.value;
  const resolved = resolveMatriculas(state.matriculas, state.aprendices, state.cursos).sort((a, b) =>
    a.aprendizNombre.localeCompare(b.aprendizNombre, 'es')
  );

  matriculaSelect.innerHTML =
    '<option value="">Todas</option>' +
    resolved
      .map(
        (m) =>
          `<option value="${escapeHtml(m.id)}" ${normalizeId(m.id) === normalizeId(current) ? 'selected' : ''}>${escapeHtml(m.aprendizNombre)} · ${escapeHtml(m.cursoCodigo)}</option>`
      )
      .join('');
}

function getFilteredRows() {
  const query = searchInput.value.trim().toLowerCase();
  const matriculaId = matriculaSelect.value;
  const resultado = resultadoSelect.value;

  const resolved = resolveCalificaciones(
    state.items,
    state.matriculas,
    state.aprendices,
    state.cursos
  );

  const filtered = resolved.filter((item) => {
    const matchesQuery =
      !query ||
      String(item.aprendizNombre ?? '').toLowerCase().includes(query) ||
      String(item.aprendizDocumento ?? '').toLowerCase().includes(query) ||
      String(item.cursoNombre ?? '').toLowerCase().includes(query) ||
      String(item.cursoCodigo ?? '').toLowerCase().includes(query) ||
      String(item.actividad ?? '').toLowerCase().includes(query);
    const matchesMatricula =
      !matriculaId || normalizeId(item.matriculaId) === normalizeId(matriculaId);
    const matchesResultado =
      !resultado ||
      (resultado === 'aprobada' && Number(item.nota) >= 3) ||
      (resultado === 'reprobada' && Number(item.nota) < 3);
    return matchesQuery && matchesMatricula && matchesResultado;
  });

  return sortRows(filtered, state.sortKey, state.sortDir);
}

function renderAverages() {
  const grouped = computePromediosPorMatricula(
    state.items,
    state.matriculas,
    state.aprendices,
    state.cursos
  );
  const sorted = sortRows(grouped, state.avgSortKey, state.avgSortDir);
  averagesCountLabel.textContent = `${sorted.length} matrícula(s)`;

  renderTable(averagesContainer, averageColumns, sorted, [], {
    sortKey: state.avgSortKey,
    sortDir: state.avgSortDir,
    emptyMessage: 'Aún no hay calificaciones registradas para calcular promedios.',
    onSort: (key) => {
      state.avgSortDir = state.avgSortKey === key && state.avgSortDir === 'asc' ? 'desc' : 'asc';
      state.avgSortKey = key;
      renderAverages();
    },
  });
}

function render() {
  const rows = getFilteredRows();
  countLabel.textContent = `${rows.length} registro(s)`;

  renderTable(
    tableContainer,
    columns,
    rows,
    [
      { label: 'Editar', className: 'btn-sm btn-outline-secondary', onClick: (row) => openFormModal(row) },
      { label: 'Eliminar', className: 'btn-sm btn-outline-danger', onClick: (row) => handleDelete(row) },
    ],
    {
      sortKey: state.sortKey,
      sortDir: state.sortDir,
      onSort: (key) => {
        state.sortDir = state.sortKey === key && state.sortDir === 'asc' ? 'desc' : 'asc';
        state.sortKey = key;
        render();
      },
    }
  );

  renderAverages();
}

function buildFormHtml(item = null) {
  const today = getTodayLocalISO();
  const resolvedMatriculas = resolveMatriculas(state.matriculas, state.aprendices, state.cursos)
    .filter((m) => m.estado === 'Matriculado' || normalizeId(m.id) === normalizeId(item?.matriculaId))
    .sort((a, b) => a.aprendizNombre.localeCompare(b.aprendizNombre, 'es'));

  const matriculaOptions = resolvedMatriculas
    .map((m) => {
      const selected = normalizeId(m.id) === normalizeId(item?.matriculaId) ? 'selected' : '';
      const statusTag = m.estado !== 'Matriculado' ? ` (${m.estado})` : '';
      return `<option value="${escapeHtml(m.id)}" ${selected}>${escapeHtml(m.aprendizNombre)} · ${escapeHtml(m.cursoNombre)} (${escapeHtml(m.cursoCodigo)})${escapeHtml(statusTag)}</option>`;
    })
    .join('');

  return `
    <div class="row g-3">
      <div class="col-12">
        <label class="form-label small" for="cal-matricula">Matrícula activa <span class="text-danger">*</span></label>
        <select id="cal-matricula" name="matriculaId" class="form-select form-select-sm" required>
          <option value="">Selecciona una matrícula...</option>
          ${matriculaOptions}
        </select>
      </div>
      <div class="col-12">
        <label class="form-label small" for="cal-actividad">Actividad / Evaluación <span class="text-danger">*</span></label>
        <input id="cal-actividad" name="actividad" maxlength="80" class="form-control form-control-sm" value="${escapeHtml(item?.actividad ?? '')}" placeholder="Ej: Taller 1, Parcial final..." required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="cal-nota">Nota (0.0 – 5.0, 1 decimal) <span class="text-danger">*</span></label>
        <input id="cal-nota" name="nota" type="number" min="0" max="5" step="0.1" class="form-control form-control-sm" value="${escapeHtml(item?.nota ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="cal-fecha">Fecha de registro <span class="text-danger">*</span></label>
        <input id="cal-fecha" name="fechaRegistro" type="date" min="2000-01-01" max="${today}" class="form-control form-control-sm" value="${escapeHtml(item?.fechaRegistro ?? today)}" required />
      </div>
      <div class="col-12">
        <label class="form-label small" for="cal-obs">Observación (opcional, máx. 200 caracteres)</label>
        <textarea id="cal-obs" name="observacion" maxlength="200" rows="2" class="form-control form-control-sm">${escapeHtml(item?.observacion ?? '')}</textarea>
      </div>
    </div>
  `;
}

function parseRelationId(rawValue) {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) return '';
  return Number(trimmed) || trimmed;
}

function openFormModal(item = null) {
  const isEditing = Boolean(item);
  openModal({
    title: isEditing ? 'Editar calificación' : 'Nueva calificación',
    formHtml: buildFormHtml(item),
    submitLabel: isEditing ? 'Actualizar' : 'Crear',
    onSubmit: async (formData, setErrors, close) => {
      const rawNota = String(formData.get('nota') ?? '').trim();
      const payload = {
        matriculaId: parseRelationId(formData.get('matriculaId')),
        actividad: String(formData.get('actividad') ?? '').trim(),
        nota: rawNota === '' ? '' : Number(rawNota),
        fechaRegistro: String(formData.get('fechaRegistro') ?? '').trim(),
        observacion: String(formData.get('observacion') ?? '').trim(),
      };

      const { isValid, errors } = validateCalificacion(payload, state.matriculas);
      if (!isValid) {
        setErrors(errors);
        return;
      }

      try {
        if (isEditing) {
          await api.patch('calificaciones', item.id, payload);
          toast(`Calificación actualizada correctamente (HTTP ${api.getLastStatus()} OK).`, 'success');
        } else {
          await api.create('calificaciones', payload);
          toast(`Calificación registrada correctamente (HTTP ${api.getLastStatus()} Created).`, 'success');
        }
        close();
        await loadData();
      } catch (error) {
        toast(error.message, 'error');
      }
    },
  });
}

let isBusy = false;

async function handleDelete(item) {
  if (isBusy) return;
  isBusy = true;
  try {
    const confirmed = await confirmDialog({
      title: 'Eliminar calificación',
      message: `¿Seguro que deseas eliminar la calificación "${item.actividad}" de "${item.aprendizNombre}"?`,
    });
    if (!confirmed) return;

    await api.remove('calificaciones', item.id);
    toast(`Calificación eliminada (HTTP ${api.getLastStatus()} OK).`, 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    isBusy = false;
  }
}

async function loadData(showStatusToast = true) {
  loadingState(tableContainer);
  loadingState(averagesContainer, 3);
  try {
    const [calificaciones, matriculas, aprendices, cursos] = await Promise.all([
      api.getAll('calificaciones'),
      api.getAll('matriculas'),
      api.getAll('aprendices'),
      api.getAll('cursos'),
    ]);
    state.items = calificaciones;
    state.matriculas = matriculas;
    state.aprendices = aprendices;
    state.cursos = cursos;
    populateMatriculaFilter();
    render();
    if (showStatusToast) {
      toast(`Consulta completada (HTTP ${api.getLastStatus() ?? 200} OK).`, 'info', 2600);
    }
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
    errorState(averagesContainer, error.message, loadData);
  }
}

[searchInput, matriculaSelect, resultadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());

loadData();
