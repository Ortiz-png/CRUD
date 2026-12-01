import { api } from '../models/api.js';
import { getDeleteBlockReason, getFullName } from '../models/relations.js';
import { escapeHtml, exportToCsv, normalizeId, sortRows } from '../models/utils.js';
import { validateInstructor } from '../models/validators.js';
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

initAppShell({ activePage: 'instructores' });

const state = {
  items: [],
  cursos: [],
  sortKey: 'nombres',
  sortDir: 'asc',
};

const tableContainer = document.getElementById('table-container');
const searchInput = document.getElementById('filter-search');
const estadoSelect = document.getElementById('filter-estado');
const countLabel = document.getElementById('records-count');
const btnCreate = document.getElementById('btn-create');
const btnExport = document.getElementById('btn-export');

function countAssignedCourses(instructorId) {
  return state.cursos.filter(
    (c) => normalizeId(c.instructorId) === normalizeId(instructorId)
  ).length;
}

const columns = [
  { key: 'documento', label: 'Documento', sortable: true, numeric: true },
  {
    key: 'nombres',
    label: 'Nombre completo',
    sortable: true,
    render: (r) => escapeHtml(getFullName(r)),
    exportValue: (r) => getFullName(r),
  },
  { key: 'correo', label: 'Correo', sortable: true },
  { key: 'especialidad', label: 'Especialidad', sortable: true },
  {
    key: 'cursosCount',
    label: 'Cursos asignados',
    numeric: true,
    render: (r) => badge(`${countAssignedCourses(r.id)} curso(s)`, 'info'),
    exportValue: (r) => countAssignedCourses(r.id),
  },
  {
    key: 'estado',
    label: 'Estado',
    sortable: true,
    render: (r) => badge(r.estado ? 'Activo' : 'Inactivo', r.estado ? 'success' : 'danger'),
    exportValue: (r) => (r.estado ? 'Activo' : 'Inactivo'),
  },
];

function getFilteredRows() {
  const query = searchInput.value.trim().toLowerCase();
  const estado = estadoSelect.value;

  const filtered = state.items.filter((item) => {
    const fullName = getFullName(item).toLowerCase();
    const matchesQuery =
      !query ||
      String(item.documento).toLowerCase().includes(query) ||
      fullName.includes(query) ||
      item.especialidad.toLowerCase().includes(query);
    const matchesEstado = estado === '' || String(item.estado) === estado;
    return matchesQuery && matchesEstado;
  });

  return sortRows(filtered, state.sortKey, state.sortDir, (row) =>
    state.sortKey === 'nombres' ? getFullName(row) : row[state.sortKey]
  );
}

function render() {
  const rows = getFilteredRows();
  countLabel.textContent = `${rows.length} registro(s)`;

  renderTable(
    tableContainer,
    columns,
    rows,
    [
      { label: 'Cursos', className: 'btn-ghost', onClick: (row) => showAssignedCourses(row) },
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

async function showAssignedCourses(instructor) {
  try {
    const assigned = await api.getAll(
      'cursos',
      `?instructorId=${encodeURIComponent(instructor.id)}`
    );

    const listHtml = assigned.length
      ? `<ul class="list-clean">
          ${assigned
            .map(
              (c) => `
              <li class="list-item">
                <div>
                  <div style="font-weight: 600;">${escapeHtml(c.nombre)}</div>
                  <div style="font-size: 0.84rem; color: var(--text-muted);">${escapeHtml(c.horas)} horas</div>
                </div>
                ${badge(c.estado, c.estado === 'Disponible' ? 'success' : 'danger')}
              </li>
            `
            )
            .join('')}
        </ul>`
      : '<p class="state-desc" style="margin: 0;">Este instructor no tiene cursos asignados actualmente.</p>';

    openModal({
      title: `Cursos de ${getFullName(instructor)}`,
      formHtml: listHtml,
      submitLabel: 'Cerrar',
      onSubmit: (_fd, _setErr, close) => close(),
    });
  } catch (error) {
    toast(error.message, 'error');
  }
}

function buildFormHtml(item = null) {
  const isActive = item ? item.estado : true;
  return `
    <div class="form-grid form-grid--2">
      <div class="form-field">
        <label class="form-label" for="ins-doc">Documento <span class="required-mark">*</span></label>
        <input id="ins-doc" name="documento" inputmode="numeric" class="input" value="${escapeHtml(item?.documento ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="ins-estado">Estado <span class="required-mark">*</span></label>
        <select id="ins-estado" name="estado" class="select">
          <option value="true" ${isActive ? 'selected' : ''}>Activo</option>
          <option value="false" ${!isActive ? 'selected' : ''}>Inactivo</option>
        </select>
      </div>
      <div class="form-field">
        <label class="form-label" for="ins-nombres">Nombres <span class="required-mark">*</span></label>
        <input id="ins-nombres" name="nombres" class="input" value="${escapeHtml(item?.nombres ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="ins-apellidos">Apellidos <span class="required-mark">*</span></label>
        <input id="ins-apellidos" name="apellidos" class="input" value="${escapeHtml(item?.apellidos ?? '')}" required />
      </div>
      <div class="form-field form-field--full">
        <label class="form-label" for="ins-correo">Correo electrónico <span class="required-mark">*</span></label>
        <input id="ins-correo" name="correo" type="email" class="input" value="${escapeHtml(item?.correo ?? '')}" required />
      </div>
      <div class="form-field form-field--full">
        <label class="form-label" for="ins-esp">Especialidad <span class="required-mark">*</span></label>
        <input id="ins-esp" name="especialidad" class="input" value="${escapeHtml(item?.especialidad ?? '')}" required />
      </div>
    </div>
  `;
}

function openFormModal(item = null) {
  const isEditing = Boolean(item);
  openModal({
    title: isEditing ? 'Editar instructor' : 'Nuevo instructor',
    formHtml: buildFormHtml(item),
    submitLabel: isEditing ? 'Actualizar' : 'Crear',
    onSubmit: async (formData, setErrors, close) => {
      const payload = {
        documento: String(formData.get('documento') ?? '').trim(),
        nombres: String(formData.get('nombres') ?? '').trim(),
        apellidos: String(formData.get('apellidos') ?? '').trim(),
        correo: String(formData.get('correo') ?? '').trim(),
        especialidad: String(formData.get('especialidad') ?? '').trim(),
        estado: formData.get('estado') === 'true',
      };

      const { isValid, errors } = validateInstructor(payload, state.items, item?.id ?? null);
      if (!isValid) {
        setErrors(errors);
        return;
      }

      try {
        if (isEditing) {
          await api.patch('instructores', item.id, payload);
          toast('Instructor actualizado correctamente.', 'success');
        } else {
          await api.create('instructores', payload);
          toast('Instructor creado correctamente.', 'success');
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
  const blockReason = getDeleteBlockReason('instructores', item.id, {
    cursos: state.cursos,
  });
  if (blockReason) {
    toast(blockReason, 'warning', 5000);
    return;
  }

  const confirmed = await confirmDialog({
    title: 'Eliminar instructor',
    message: `¿Seguro que deseas eliminar a "${getFullName(item)}"?`,
  });
  if (!confirmed) return;

  try {
    await api.remove('instructores', item.id);
    toast('Instructor eliminado.', 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadData() {
  loadingState(tableContainer);
  try {
    const [instructores, cursos] = await Promise.all([
      api.getAll('instructores'),
      api.getAll('cursos'),
    ]);
    state.items = instructores;
    state.cursos = cursos;
    render();
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
  }
}

[searchInput, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());
btnExport.addEventListener('click', () => {
  exportToCsv('instructores.csv', columns, getFilteredRows());
});

loadData();
