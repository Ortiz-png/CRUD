import { api } from '../models/api.js';
import {
  groupCalificacionesByMatricula,
  resolveCalificaciones,
  resolveMatriculas,
} from '../models/relations.js';
import {
  escapeHtml,
  exportToCsv,
  formatDate,
  getTodayLocalISO,
  normalizeId,
  sortRows,
} from '../models/utils.js';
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
  sortKey: 'fecha',
  sortDir: 'desc',
};

const tableContainer = document.getElementById('table-container');
const groupedContainer = document.getElementById('grouped-container');
const searchInput = document.getElementById('filter-search');
const matriculaFilter = document.getElementById('filter-matricula');
const countLabel = document.getElementById('records-count');
const btnCreate = document.getElementById('btn-create');
const btnExport = document.getElementById('btn-export');

const columns = [
  { key: 'aprendizNombre', label: 'Aprendiz', sortable: true },
  { key: 'cursoNombre', label: 'Curso', sortable: true },
  {
    key: 'nota',
    label: 'Nota',
    sortable: true,
    numeric: true,
    render: (r) =>
      badge(Number(r.nota).toFixed(1), Number(r.nota) >= 3.0 ? 'success' : 'danger'),
    exportValue: (r) => Number(r.nota).toFixed(1),
  },
  { key: 'observacion', label: 'Observación' },
  {
    key: 'fecha',
    label: 'Fecha',
    sortable: true,
    render: (r) => escapeHtml(formatDate(r.fecha)),
  },
];

const groupedColumns = [
  { key: 'aprendizNombre', label: 'Aprendiz' },
  { key: 'cursoNombre', label: 'Curso' },
  {
    key: 'matriculaEstado',
    label: 'Estado matrícula',
    render: (r) =>
      badge(r.matriculaEstado, r.matriculaEstado === 'Matriculado' ? 'success' : 'danger'),
  },
  { key: 'cantidad', label: 'Notas', numeric: true },
  {
    key: 'promedio',
    label: 'Promedio',
    numeric: true,
    render: (r) =>
      badge(r.promedio.toFixed(2), r.promedio >= 3.0 ? 'success' : 'danger'),
  },
];

function populateMatriculaFilter() {
  const current = matriculaFilter.value;
  const resolvedMatriculas = resolveMatriculas(
    state.matriculas,
    state.aprendices,
    state.cursos
  );

  matriculaFilter.innerHTML =
    '<option value="">Todas</option>' +
    resolvedMatriculas
      .map((m) => {
        const id = normalizeId(m.id);
        return `<option value="${escapeHtml(id)}" ${id === current ? 'selected' : ''}>${escapeHtml(m.aprendizNombre)} — ${escapeHtml(m.cursoNombre)}</option>`;
      })
      .join('');
}

function getFilteredRows() {
  const query = searchInput.value.trim().toLowerCase();
  const matriculaId = matriculaFilter.value;

  const resolved = resolveCalificaciones(
    state.items,
    state.matriculas,
    state.aprendices,
    state.cursos
  );

  const filtered = resolved.filter((item) => {
    const matchesQuery =
      !query ||
      item.aprendizNombre.toLowerCase().includes(query) ||
      item.cursoNombre.toLowerCase().includes(query) ||
      item.observacion.toLowerCase().includes(query);
    const matchesMatricula =
      !matriculaId || normalizeId(item.matriculaId) === matriculaId;
    return matchesQuery && matchesMatricula;
  });

  return sortRows(filtered, state.sortKey, state.sortDir);
}

function render() {
  const rows = getFilteredRows();
  countLabel.textContent = `${rows.length} registro(s)`;

  renderTable(
    tableContainer,
    columns,
    rows,
    [
      { label: 'Editar', className: 'btn-ghost', onClick: (row) => openFormModal(row) },
      { label: 'Eliminar', className: 'btn-ghost-danger', onClick: (row) => handleDelete(row) },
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

  const grouped = sortRows(
    groupCalificacionesByMatricula(rows),
    'promedio',
    'desc'
  );
  renderTable(groupedContainer, groupedColumns, grouped, [], {
    emptyMessage: 'No hay promedios calculables con los filtros actuales.',
  });
}

function buildFormHtml(item = null) {
  const today = getTodayLocalISO();
  const selectedMatriculaId = normalizeId(item?.matriculaId);
  const resolvedMatriculas = resolveMatriculas(
    state.matriculas,
    state.aprendices,
    state.cursos
  );

  const matriculaOptions = resolvedMatriculas
    .filter((m) => m.estado === 'Matriculado' || normalizeId(m.id) === selectedMatriculaId)
    .map((m) => {
      const id = normalizeId(m.id);
      const tag = m.estado === 'Matriculado' ? '' : ` (${m.estado})`;
      return `<option value="${escapeHtml(id)}" ${id === selectedMatriculaId ? 'selected' : ''}>${escapeHtml(m.aprendizNombre)} — ${escapeHtml(m.cursoNombre)}${escapeHtml(tag)}</option>`;
    })
    .join('');

  return `
    <div class="form-grid form-grid--2">
      <div class="form-field form-field--full">
        <label class="form-label" for="cal-mat">Matrícula (solo activas) <span class="required-mark">*</span></label>
        <select id="cal-mat" name="matriculaId" class="select" required>
          <option value="">Selecciona una matrícula...</option>
          ${matriculaOptions}
        </select>
      </div>
      <div class="form-field">
        <label class="form-label" for="cal-nota">Nota (0.0 – 5.0) <span class="required-mark">*</span></label>
        <input id="cal-nota" name="nota" type="number" min="0" max="5" step="0.1" class="input" value="${escapeHtml(item?.nota ?? '')}" required />
        <p class="field-hint">Usa hasta un decimal (ej. 4.5).</p>
      </div>
      <div class="form-field">
        <label class="form-label" for="cal-fecha">Fecha <span class="required-mark">*</span></label>
        <input id="cal-fecha" name="fecha" type="date" max="${today}" class="input" value="${escapeHtml(item?.fecha ?? today)}" required />
      </div>
      <div class="form-field form-field--full">
        <label class="form-label" for="cal-obs">Observación <span class="required-mark">*</span></label>
        <textarea id="cal-obs" name="observacion" rows="3" class="textarea" required>${escapeHtml(item?.observacion ?? '')}</textarea>
      </div>
    </div>
  `;
}

function openFormModal(item = null) {
  const isEditing = Boolean(item);
  openModal({
    title: isEditing ? 'Editar calificación' : 'Nueva calificación',
    formHtml: buildFormHtml(item),
    submitLabel: isEditing ? 'Actualizar' : 'Registrar',
    onSubmit: async (formData, setErrors, close) => {
      const rawMatId = String(formData.get('matriculaId') ?? '').trim();
      const rawNota = String(formData.get('nota') ?? '').trim();

      const payload = {
        matriculaId: /^\d+$/.test(rawMatId) ? Number(rawMatId) : rawMatId,
        nota: rawNota,
        observacion: String(formData.get('observacion') ?? '').trim(),
        fecha: String(formData.get('fecha') ?? '').trim(),
      };

      const { isValid, errors } = validateCalificacion(payload, state.matriculas);
      if (!isValid) {
        setErrors(errors);
        return;
      }

      const persistedPayload = {
        ...payload,
        nota: Number(Number(rawNota).toFixed(1)),
      };

      try {
        if (isEditing) {
          await api.patch('calificaciones', item.id, persistedPayload);
          toast('Calificación actualizada correctamente.', 'success');
        } else {
          await api.create('calificaciones', persistedPayload);
          toast('Calificación registrada correctamente.', 'success');
        }
        close();
        await loadData();
      } catch (error) {
        toast(error.message, 'error');
      }
    },
  });
}

async function handleDelete(item) {
  const confirmed = await confirmDialog({
    title: 'Eliminar calificación',
    message: `¿Seguro que deseas eliminar la calificación (${Number(item.nota).toFixed(1)}) de "${item.aprendizNombre}"?`,
  });
  if (!confirmed) return;

  try {
    await api.remove('calificaciones', item.id);
    toast('Calificación eliminada.', 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadData() {
  loadingState(tableContainer);
  loadingState(groupedContainer, 3);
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
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
    groupedContainer.innerHTML = '';
  }
}

[searchInput, matriculaFilter].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());
btnExport.addEventListener('click', () => {
  exportToCsv('calificaciones.csv', columns, getFilteredRows());
});

loadData();
