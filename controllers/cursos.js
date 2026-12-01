import { api } from '../models/api.js';
import {
  getDeleteBlockReason,
  getFullName,
  resolveCursos,
} from '../models/relations.js';
import { escapeHtml, exportToCsv, normalizeId, sortRows } from '../models/utils.js';
import { validateCurso } from '../models/validators.js';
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

initAppShell({ activePage: 'cursos' });

const state = {
  items: [],
  instructores: [],
  matriculas: [],
  sortKey: 'nombre',
  sortDir: 'asc',
};

const tableContainer = document.getElementById('table-container');
const searchInput = document.getElementById('filter-search');
const instructorFilter = document.getElementById('filter-instructor');
const estadoSelect = document.getElementById('filter-estado');
const countLabel = document.getElementById('records-count');
const btnCreate = document.getElementById('btn-create');
const btnExport = document.getElementById('btn-export');

const columns = [
  { key: 'nombre', label: 'Curso', sortable: true },
  {
    key: 'descripcion',
    label: 'Descripción',
    render: (r) => escapeHtml(r.descripcion),
  },
  {
    key: 'horas',
    label: 'Horas',
    sortable: true,
    numeric: true,
    render: (r) => `${escapeHtml(r.horas)} h`,
    exportValue: (r) => `${r.horas} h`,
  },
  { key: 'instructorNombre', label: 'Instructor', sortable: true },
  {
    key: 'estado',
    label: 'Estado',
    sortable: true,
    render: (r) =>
      badge(r.estado, r.estado === 'Disponible' ? 'success' : 'danger'),
  },
];

function populateInstructorFilter() {
  const current = instructorFilter.value;
  instructorFilter.innerHTML =
    '<option value="">Todos</option>' +
    state.instructores
      .map((inst) => {
        const id = normalizeId(inst.id);
        return `<option value="${escapeHtml(id)}" ${id === current ? 'selected' : ''}>${escapeHtml(getFullName(inst))}</option>`;
      })
      .join('');
}

function getFilteredRows() {
  const query = searchInput.value.trim().toLowerCase();
  const instructorId = instructorFilter.value;
  const estado = estadoSelect.value;

  const resolved = resolveCursos(state.items, state.instructores);
  const filtered = resolved.filter((item) => {
    const matchesQuery =
      !query ||
      item.nombre.toLowerCase().includes(query) ||
      item.descripcion.toLowerCase().includes(query) ||
      item.instructorNombre.toLowerCase().includes(query);
    const matchesInstructor =
      !instructorId || normalizeId(item.instructorId) === instructorId;
    const matchesEstado = !estado || item.estado === estado;
    return matchesQuery && matchesInstructor && matchesEstado;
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
  const selectedId = normalizeId(item?.instructorId);
  const optionsHtml = state.instructores
    .map((inst) => {
      const id = normalizeId(inst.id);
      const statusLabel = inst.estado ? '' : ' (Inactivo)';
      return `<option value="${escapeHtml(id)}" ${id === selectedId ? 'selected' : ''}>${escapeHtml(getFullName(inst))}${statusLabel}</option>`;
    })
    .join('');

  return `
    <div class="form-grid form-grid--2">
      <div class="form-field form-field--full">
        <label class="form-label" for="cur-nombre">Nombre del curso <span class="required-mark">*</span></label>
        <input id="cur-nombre" name="nombre" class="input" value="${escapeHtml(item?.nombre ?? '')}" required />
      </div>
      <div class="form-field form-field--full">
        <label class="form-label" for="cur-desc">Descripción <span class="required-mark">*</span></label>
        <textarea id="cur-desc" name="descripcion" rows="3" class="textarea" required>${escapeHtml(item?.descripcion ?? '')}</textarea>
      </div>
      <div class="form-field">
        <label class="form-label" for="cur-horas">Horas <span class="required-mark">*</span></label>
        <input id="cur-horas" name="horas" type="number" min="1" step="1" class="input" value="${escapeHtml(item?.horas ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="cur-estado">Estado <span class="required-mark">*</span></label>
        <select id="cur-estado" name="estado" class="select">
          <option value="Disponible" ${(item?.estado ?? 'Disponible') === 'Disponible' ? 'selected' : ''}>Disponible</option>
          <option value="No disponible" ${item?.estado === 'No disponible' ? 'selected' : ''}>No disponible</option>
        </select>
      </div>
      <div class="form-field form-field--full">
        <label class="form-label" for="cur-instructor">Instructor asignado <span class="required-mark">*</span></label>
        <select id="cur-instructor" name="instructorId" class="select" required>
          <option value="">Selecciona un instructor...</option>
          ${optionsHtml}
        </select>
      </div>
    </div>
  `;
}

function openFormModal(item = null) {
  const isEditing = Boolean(item);
  openModal({
    title: isEditing ? 'Editar curso' : 'Nuevo curso',
    formHtml: buildFormHtml(item),
    submitLabel: isEditing ? 'Actualizar' : 'Crear',
    onSubmit: async (formData, setErrors, close) => {
      const rawInstructorId = String(formData.get('instructorId') ?? '').trim();
      const payload = {
        nombre: String(formData.get('nombre') ?? '').trim(),
        descripcion: String(formData.get('descripcion') ?? '').trim(),
        horas: Number(formData.get('horas')),
        instructorId: /^\d+$/.test(rawInstructorId)
          ? Number(rawInstructorId)
          : rawInstructorId,
        estado: String(formData.get('estado') ?? ''),
      };

      const { isValid, errors } = validateCurso(payload, state.instructores);
      if (!isValid) {
        setErrors(errors);
        return;
      }

      try {
        if (isEditing) {
          await api.patch('cursos', item.id, payload);
          toast('Curso actualizado correctamente.', 'success');
        } else {
          await api.create('cursos', payload);
          toast('Curso creado correctamente.', 'success');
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
  const blockReason = getDeleteBlockReason('cursos', item.id, {
    matriculas: state.matriculas,
  });
  if (blockReason) {
    toast(blockReason, 'warning', 5000);
    return;
  }

  const confirmed = await confirmDialog({
    title: 'Eliminar curso',
    message: `¿Seguro que deseas eliminar el curso "${item.nombre}"?`,
  });
  if (!confirmed) return;

  try {
    await api.remove('cursos', item.id);
    toast('Curso eliminado.', 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadData() {
  loadingState(tableContainer);
  try {
    const [cursos, instructores, matriculas] = await Promise.all([
      api.getAll('cursos'),
      api.getAll('instructores'),
      api.getAll('matriculas'),
    ]);
    state.items = cursos;
    state.instructores = instructores;
    state.matriculas = matriculas;
    populateInstructorFilter();
    render();
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
  }
}

[searchInput, instructorFilter, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());
btnExport.addEventListener('click', () => {
  exportToCsv('cursos.csv', columns, getFilteredRows());
});

loadData();
