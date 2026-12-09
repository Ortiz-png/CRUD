import { api } from '../models/api.js';
import { getDeleteBlockReason, getFullName } from '../models/relations.js';
import { escapeHtml, sortRows } from '../models/utils.js';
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
  sortKey: 'nombres',
  sortDir: 'asc',
};

const tableContainer = document.getElementById('table-container');
const searchInput = document.getElementById('filter-search');
const especialidadSelect = document.getElementById('filter-especialidad');
const estadoSelect = document.getElementById('filter-estado');
const countLabel = document.getElementById('records-count');
const btnCreate = document.getElementById('btn-create');

const columns = [
  {
    key: 'nombres',
    label: 'Nombre completo',
    sortable: true,
    render: (r) => escapeHtml(getFullName(r)),
  },
  {
    key: 'documento',
    label: 'Documento',
    sortable: true,
    numeric: true,
    render: (r) => `${escapeHtml(r.tipoDocumento ?? 'C.C')} ${escapeHtml(r.documento)}`,
  },
  { key: 'correo', label: 'Correo', sortable: true },
  { key: 'especialidad', label: 'Especialidad', sortable: true },
  {
    key: 'estado',
    label: 'Estado',
    sortable: true,
    render: (r) => badge(r.estado ? 'Activo' : 'Inactivo', r.estado ? 'success' : 'danger'),
  },
];

function populateEspecialidadFilter() {
  const current = especialidadSelect.value;
  const specs = [...new Set(state.items.map((i) => i.especialidad).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'es')
  );
  especialidadSelect.innerHTML =
    '<option value="">Todas</option>' +
    specs
      .map(
        (s) =>
          `<option value="${escapeHtml(s)}" ${s === current ? 'selected' : ''}>${escapeHtml(s)}</option>`
      )
      .join('');
}

function getFilteredRows() {
  const query = searchInput.value.trim().toLowerCase();
  const spec = especialidadSelect.value;
  const estado = estadoSelect.value;

  const filtered = state.items.filter((item) => {
    const fullName = getFullName(item).toLowerCase();
    const matchesQuery =
      !query ||
      String(item.documento).toLowerCase().includes(query) ||
      fullName.includes(query) ||
      item.correo.toLowerCase().includes(query);
    const matchesSpec = !spec || item.especialidad === spec;
    const matchesEstado = estado === '' || String(item.estado) === estado;
    return matchesQuery && matchesSpec && matchesEstado;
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

function buildFormHtml(item = null) {
  const isActive = item ? item.estado : true;
  return `
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label small" for="inst-nombres">Nombres <span class="text-danger">*</span></label>
        <input id="inst-nombres" name="nombres" maxlength="60" class="form-control form-control-sm" value="${escapeHtml(item?.nombres ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="inst-apellidos">Apellidos <span class="text-danger">*</span></label>
        <input id="inst-apellidos" name="apellidos" maxlength="60" class="form-control form-control-sm" value="${escapeHtml(item?.apellidos ?? '')}" required />
      </div>
      <div class="col-4">
        <label class="form-label small" for="inst-tipo-doc">Tipo doc. <span class="text-danger">*</span></label>
        <select id="inst-tipo-doc" name="tipoDocumento" class="form-select form-select-sm" required>
          <option value="C.C" ${(item?.tipoDocumento ?? 'C.C') === 'C.C' ? 'selected' : ''}>C.C</option>
          <option value="T.I" ${item?.tipoDocumento === 'T.I' ? 'selected' : ''}>T.I</option>
          <option value="C.E" ${item?.tipoDocumento === 'C.E' ? 'selected' : ''}>C.E</option>
          <option value="PA" ${item?.tipoDocumento === 'PA' ? 'selected' : ''}>PA (Pasaporte)</option>
          <option value="PEP" ${item?.tipoDocumento === 'PEP' ? 'selected' : ''}>PEP</option>
          <option value="PPT" ${item?.tipoDocumento === 'PPT' ? 'selected' : ''}>PPT</option>
        </select>
      </div>
      <div class="col-8">
        <label class="form-label small" for="inst-doc">Documento <span class="text-danger">*</span></label>
        <input id="inst-doc" name="documento" maxlength="15" placeholder="6–15 caracteres" class="form-control form-control-sm" value="${escapeHtml(item?.documento ?? '')}" required />
      </div>
      <div class="col-md-4">
        <label class="form-label small" for="inst-estado">Estado <span class="text-danger">*</span></label>
        <select id="inst-estado" name="estado" class="form-select form-select-sm">
          <option value="true" ${isActive ? 'selected' : ''}>Activo</option>
          <option value="false" ${!isActive ? 'selected' : ''}>Inactivo</option>
        </select>
      </div>
      <div class="col-md-8">
        <label class="form-label small" for="inst-esp">Especialidad <span class="text-danger">*</span></label>
        <input id="inst-esp" name="especialidad" maxlength="80" class="form-control form-control-sm" value="${escapeHtml(item?.especialidad ?? '')}" required />
      </div>
      <div class="col-12">
        <label class="form-label small" for="inst-correo">Correo electrónico <span class="text-danger">*</span></label>
        <input id="inst-correo" name="correo" type="email" maxlength="100" class="form-control form-control-sm" value="${escapeHtml(item?.correo ?? '')}" required />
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
        tipoDocumento: String(formData.get('tipoDocumento') ?? '').trim(),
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
          toast(`Instructor actualizado (HTTP ${api.getLastStatus()} OK).`, 'success');
        } else {
          await api.create('instructores', payload);
          toast(`Instructor creado (HTTP ${api.getLastStatus()} Created).`, 'success');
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
  isBusy = true;
  const nextEstado = !item.estado;
  try {
    await api.patch('instructores', item.id, { estado: nextEstado });
    toast(`Estado cambiado a ${nextEstado ? 'Activo' : 'Inactivo'} (HTTP ${api.getLastStatus()} OK).`, 'success');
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
      title: 'Eliminar instructor',
      message: `¿Seguro que deseas eliminar a "${getFullName(item)}"?`,
    });
    if (!confirmed) return;

    const freshCursos = await api.getAll('cursos');
    const blockReason = getDeleteBlockReason('instructores', item.id, { cursos: freshCursos });
    if (blockReason) {
      toast(blockReason, 'warning', 5000);
      return;
    }

    await api.remove('instructores', item.id);
    toast(`Instructor eliminado (HTTP ${api.getLastStatus()} OK).`, 'success');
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
    state.items = await api.getAll('instructores');
    populateEspecialidadFilter();
    render();
    if (showStatusToast) {
      toast(`Consulta completada (HTTP ${api.getLastStatus() ?? 200} OK).`, 'info', 2600);
    }
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
  }
}

[searchInput, especialidadSelect, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());
loadData();
