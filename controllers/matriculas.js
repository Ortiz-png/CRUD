import { api } from '../models/api.js';
import {
  getDeleteBlockReason,
  getFullName,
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
import { validateMatricula } from '../models/validators.js';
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

initAppShell({ activePage: 'matriculas' });

const state = {
  items: [],
  aprendices: [],
  cursos: [],
  calificaciones: [],
  sortKey: 'fechaMatricula',
  sortDir: 'desc',
};

const tableContainer = document.getElementById('table-container');
const searchInput = document.getElementById('filter-search');
const cursoFilter = document.getElementById('filter-curso');
const estadoSelect = document.getElementById('filter-estado');
const countLabel = document.getElementById('records-count');
const btnCreate = document.getElementById('btn-create');
const btnExport = document.getElementById('btn-export');

const columns = [
  { key: 'aprendizDocumento', label: 'Documento', sortable: true, numeric: true },
  { key: 'aprendizNombre', label: 'Aprendiz', sortable: true },
  { key: 'cursoNombre', label: 'Curso', sortable: true },
  {
    key: 'fechaMatricula',
    label: 'Fecha matrícula',
    sortable: true,
    render: (r) => escapeHtml(formatDate(r.fechaMatricula)),
  },
  {
    key: 'estado',
    label: 'Estado',
    sortable: true,
    render: (r) =>
      badge(r.estado, r.estado === 'Matriculado' ? 'success' : 'danger'),
  },
];

function populateCursoFilter() {
  const current = cursoFilter.value;
  cursoFilter.innerHTML =
    '<option value="">Todos</option>' +
    state.cursos
      .map((c) => {
        const id = normalizeId(c.id);
        return `<option value="${escapeHtml(id)}" ${id === current ? 'selected' : ''}>${escapeHtml(c.nombre)}</option>`;
      })
      .join('');
}

function getFilteredRows() {
  const query = searchInput.value.trim().toLowerCase();
  const cursoId = cursoFilter.value;
  const estado = estadoSelect.value;

  const resolved = resolveMatriculas(state.items, state.aprendices, state.cursos);
  const filtered = resolved.filter((item) => {
    const matchesQuery =
      !query ||
      item.aprendizNombre.toLowerCase().includes(query) ||
      String(item.aprendizDocumento).toLowerCase().includes(query) ||
      item.cursoNombre.toLowerCase().includes(query);
    const matchesCurso = !cursoId || normalizeId(item.cursoId) === cursoId;
    const matchesEstado = !estado || item.estado === estado;
    return matchesQuery && matchesCurso && matchesEstado;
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
}

function buildFormHtml(item = null) {
  const today = getTodayLocalISO();
  const selectedAprendizId = normalizeId(item?.aprendizId);
  const selectedCursoId = normalizeId(item?.cursoId);

  const aprendizOptions = state.aprendices
    .map((a) => {
      const id = normalizeId(a.id);
      return `<option value="${escapeHtml(id)}" ${id === selectedAprendizId ? 'selected' : ''}>${escapeHtml(getFullName(a))} (${escapeHtml(a.estado)})</option>`;
    })
    .join('');

  const cursoOptions = state.cursos
    .map((c) => {
      const id = normalizeId(c.id);
      return `<option value="${escapeHtml(id)}" ${id === selectedCursoId ? 'selected' : ''}>${escapeHtml(c.nombre)} (${escapeHtml(c.estado)})</option>`;
    })
    .join('');

  return `
    <div class="form-grid form-grid--2">
      <div class="form-field form-field--full">
        <label class="form-label" for="mat-aprendiz">Aprendiz <span class="required-mark">*</span></label>
        <select id="mat-aprendiz" name="aprendizId" class="select" required>
          <option value="">Selecciona un aprendiz...</option>
          ${aprendizOptions}
        </select>
      </div>
      <div class="form-field form-field--full">
        <label class="form-label" for="mat-curso">Curso <span class="required-mark">*</span></label>
        <select id="mat-curso" name="cursoId" class="select" required>
          <option value="">Selecciona un curso...</option>
          ${cursoOptions}
        </select>
      </div>
      <div class="form-field">
        <label class="form-label" for="mat-fecha">Fecha de matrícula <span class="required-mark">*</span></label>
        <input id="mat-fecha" name="fechaMatricula" type="date" max="${today}" class="input" value="${escapeHtml(item?.fechaMatricula ?? today)}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="mat-estado">Estado <span class="required-mark">*</span></label>
        <select id="mat-estado" name="estado" class="select">
          <option value="Matriculado" ${(item?.estado ?? 'Matriculado') === 'Matriculado' ? 'selected' : ''}>Matriculado</option>
          <option value="Retirado" ${item?.estado === 'Retirado' ? 'selected' : ''}>Retirado</option>
        </select>
      </div>
    </div>
  `;
}

function parseRefId(raw) {
  const val = String(raw ?? '').trim();
  return /^\d+$/.test(val) ? Number(val) : val;
}

function openFormModal(item = null) {
  const isEditing = Boolean(item);
  openModal({
    title: isEditing ? 'Editar matrícula' : 'Nueva matrícula',
    formHtml: buildFormHtml(item),
    submitLabel: isEditing ? 'Actualizar' : 'Matricular',
    onSubmit: async (formData, setErrors, close) => {
      const payload = {
        aprendizId: parseRefId(formData.get('aprendizId')),
        cursoId: parseRefId(formData.get('cursoId')),
        fechaMatricula: String(formData.get('fechaMatricula') ?? '').trim(),
        estado: String(formData.get('estado') ?? ''),
      };

      const { isValid, errors } = validateMatricula(
        payload,
        {
          aprendices: state.aprendices,
          cursos: state.cursos,
          matriculas: state.items,
        },
        item?.id ?? null
      );
      if (!isValid) {
        setErrors(errors);
        return;
      }

      try {
        if (isEditing) {
          await api.patch('matriculas', item.id, payload);
          toast('Matrícula actualizada correctamente.', 'success');
        } else {
          await api.create('matriculas', payload);
          toast('Matrícula registrada correctamente.', 'success');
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
  const blockReason = getDeleteBlockReason('matriculas', item.id, {
    calificaciones: state.calificaciones,
  });
  if (blockReason) {
    toast(blockReason, 'warning', 5000);
    return;
  }

  const confirmed = await confirmDialog({
    title: 'Eliminar matrícula',
    message: `¿Seguro que deseas eliminar la matrícula de "${item.aprendizNombre}" en "${item.cursoNombre}"?`,
  });
  if (!confirmed) return;

  try {
    await api.remove('matriculas', item.id);
    toast('Matrícula eliminada.', 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadData() {
  loadingState(tableContainer);
  try {
    const [matriculas, aprendices, cursos, calificaciones] = await Promise.all([
      api.getAll('matriculas'),
      api.getAll('aprendices'),
      api.getAll('cursos'),
      api.getAll('calificaciones'),
    ]);
    state.items = matriculas;
    state.aprendices = aprendices;
    state.cursos = cursos;
    state.calificaciones = calificaciones;
    populateCursoFilter();
    render();
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
  }
}

[searchInput, cursoFilter, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());
btnExport.addEventListener('click', () => {
  exportToCsv('matriculas.csv', columns, getFilteredRows());
});

loadData();
