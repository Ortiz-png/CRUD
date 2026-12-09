import { api } from '../models/api.js';
import { getDeleteBlockReason, getFullName, resolveMatriculas } from '../models/relations.js';
import { escapeHtml, formatDate, getTodayLocalISO, normalizeId, sortRows } from '../models/utils.js';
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
  sortKey: 'fechaMatricula',
  sortDir: 'desc',
};

const tableContainer = document.getElementById('table-container');
const searchInput = document.getElementById('filter-search');
const cursoSelect = document.getElementById('filter-curso');
const estadoSelect = document.getElementById('filter-estado');
const countLabel = document.getElementById('records-count');
const btnCreate = document.getElementById('btn-create');

const columns = [
  { key: 'aprendizNombre', label: 'Aprendiz', sortable: true },
  { key: 'aprendizDocumento', label: 'Documento', sortable: true, numeric: true },
  {
    key: 'cursoNombre',
    label: 'Curso',
    sortable: true,
    render: (r) => `${escapeHtml(r.cursoNombre)} <span class="text-body-secondary small">(${escapeHtml(r.cursoCodigo)})</span>`,
  },
  {
    key: 'fechaMatricula',
    label: 'Fecha',
    sortable: true,
    render: (r) => escapeHtml(formatDate(r.fechaMatricula)),
  },
  {
    key: 'estado',
    label: 'Estado',
    sortable: true,
    render: (r) => badge(r.estado, r.estado === 'Matriculado' ? 'success' : 'danger'),
  },
];

function populateCursoFilter() {
  const current = cursoSelect.value;
  const sortedCursos = [...state.cursos].sort((a, b) =>
    String(a.nombre ?? '').localeCompare(String(b.nombre ?? ''), 'es')
  );
  cursoSelect.innerHTML =
    '<option value="">Todos</option>' +
    sortedCursos
      .map(
        (c) =>
          `<option value="${escapeHtml(c.id)}" ${normalizeId(c.id) === normalizeId(current) ? 'selected' : ''}>${escapeHtml(c.nombre)} (${escapeHtml(c.codigo)})</option>`
      )
      .join('');
}

function getFilteredRows() {
  const query = searchInput.value.trim().toLowerCase();
  const cursoId = cursoSelect.value;
  const estado = estadoSelect.value;

  const resolved = resolveMatriculas(state.items, state.aprendices, state.cursos);

  const filtered = resolved.filter((item) => {
    const matchesQuery =
      !query ||
      String(item.aprendizNombre ?? '').toLowerCase().includes(query) ||
      String(item.aprendizDocumento ?? '').toLowerCase().includes(query) ||
      String(item.cursoNombre ?? '').toLowerCase().includes(query) ||
      String(item.cursoCodigo ?? '').toLowerCase().includes(query);
    const matchesCurso = !cursoId || normalizeId(item.cursoId) === normalizeId(cursoId);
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
      { label: 'Estado', className: 'btn-sm btn-outline-warning', onClick: (row) => handleToggleEstado(row) },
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
}

function buildSelectOptions(items, selectedId, getLabel, isInactive) {
  return [...items]
    .sort((a, b) => getLabel(a).localeCompare(getLabel(b), 'es'))
    .map((entry) => {
      const selected = normalizeId(entry.id) === normalizeId(selectedId) ? 'selected' : '';
      const statusTag = isInactive(entry) ? ` (${entry.estado})` : '';
      return `<option value="${escapeHtml(entry.id)}" ${selected}>${escapeHtml(getLabel(entry))}${escapeHtml(statusTag)}</option>`;
    })
    .join('');
}

function buildFormHtml(item = null) {
  const today = getTodayLocalISO();
  const currentEstado = item?.estado ?? 'Matriculado';
  const aprendizOptions = buildSelectOptions(
    state.aprendices,
    item?.aprendizId,
    (a) => `${getFullName(a)} · ${a.documento}`,
    (a) => a.estado !== 'Activo'
  );
  const cursoOptions = buildSelectOptions(
    state.cursos,
    item?.cursoId,
    (c) => `${c.nombre} (${c.codigo})`,
    (c) => c.estado !== 'Disponible'
  );

  return `
    <div class="row g-3">
      <div class="col-12">
        <label class="form-label small" for="mat-aprendiz">Aprendiz <span class="text-danger">*</span></label>
        <select id="mat-aprendiz" name="aprendizId" class="form-select form-select-sm" required>
          <option value="">Selecciona un aprendiz...</option>
          ${aprendizOptions}
        </select>
      </div>
      <div class="col-12">
        <label class="form-label small" for="mat-curso">Curso <span class="text-danger">*</span></label>
        <select id="mat-curso" name="cursoId" class="form-select form-select-sm" required>
          <option value="">Selecciona un curso...</option>
          ${cursoOptions}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="mat-fecha">Fecha de matrícula <span class="text-danger">*</span></label>
        <input id="mat-fecha" name="fechaMatricula" type="date" min="2000-01-01" max="${today}" class="form-control form-control-sm" value="${escapeHtml(item?.fechaMatricula ?? today)}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="mat-estado">Estado <span class="text-danger">*</span></label>
        <select id="mat-estado" name="estado" class="form-select form-select-sm">
          <option value="Matriculado" ${currentEstado === 'Matriculado' ? 'selected' : ''}>Matriculado</option>
          <option value="Cancelado" ${currentEstado === 'Cancelado' ? 'selected' : ''}>Cancelado</option>
        </select>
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
    title: isEditing ? 'Editar matrícula' : 'Nueva matrícula',
    formHtml: buildFormHtml(item),
    submitLabel: isEditing ? 'Actualizar' : 'Crear',
    onSubmit: async (formData, setErrors, close) => {
      const payload = {
        aprendizId: parseRelationId(formData.get('aprendizId')),
        cursoId: parseRelationId(formData.get('cursoId')),
        fechaMatricula: String(formData.get('fechaMatricula') ?? '').trim(),
        estado: String(formData.get('estado') ?? ''),
      };

      const { isValid, errors } = validateMatricula(
        payload,
        state.items,
        item?.id ?? null,
        state.aprendices,
        state.cursos
      );
      if (!isValid) {
        setErrors(errors);
        return;
      }

      try {
        if (isEditing) {
          await api.patch('matriculas', item.id, payload);
          toast(`Matrícula actualizada correctamente (HTTP ${api.getLastStatus()} OK).`, 'success');
        } else {
          await api.create('matriculas', payload);
          toast(`Matrícula creada correctamente (HTTP ${api.getLastStatus()} Created).`, 'success');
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

async function handleToggleEstado(item) {
  if (isBusy) return;
  const nextEstado = item.estado === 'Matriculado' ? 'Cancelado' : 'Matriculado';

  if (nextEstado === 'Matriculado') {
    const candidate = {
      aprendizId: item.aprendizId,
      cursoId: item.cursoId,
      fechaMatricula: item.fechaMatricula,
      estado: nextEstado,
    };
    const { isValid, errors } = validateMatricula(
      candidate,
      state.items,
      item.id,
      state.aprendices,
      state.cursos
    );
    if (!isValid) {
      toast(Object.values(errors)[0], 'warning', 5000);
      return;
    }
  }

  isBusy = true;
  try {
    await api.patch('matriculas', item.id, { estado: nextEstado });
    toast(`Estado cambiado a ${nextEstado} (HTTP ${api.getLastStatus()} OK).`, 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    isBusy = false;
  }
}

async function handleDelete(item) {
  if (isBusy) return;
  isBusy = true;
  try {
    const confirmed = await confirmDialog({
      title: 'Eliminar matrícula',
      message: `¿Seguro que deseas eliminar la matrícula de "${item.aprendizNombre}" en "${item.cursoNombre}"?`,
    });
    if (!confirmed) return;

    const freshCalificaciones = await api.getAll('calificaciones');
    const blockReason = getDeleteBlockReason('matriculas', item.id, {
      calificaciones: freshCalificaciones,
    });
    if (blockReason) {
      toast(blockReason, 'warning', 5000);
      return;
    }

    await api.remove('matriculas', item.id);
    toast(`Matrícula eliminada (HTTP ${api.getLastStatus()} OK).`, 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    isBusy = false;
  }
}

async function loadData(showStatusToast = true) {
  loadingState(tableContainer);
  try {
    const [matriculas, aprendices, cursos] = await Promise.all([
      api.getAll('matriculas'),
      api.getAll('aprendices'),
      api.getAll('cursos'),
    ]);
    state.items = matriculas;
    state.aprendices = aprendices;
    state.cursos = cursos;
    populateCursoFilter();
    render();
    if (showStatusToast) {
      toast(`Consulta completada (HTTP ${api.getLastStatus() ?? 200} OK).`, 'info', 2600);
    }
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
  }
}

[searchInput, cursoSelect, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());

loadData();
