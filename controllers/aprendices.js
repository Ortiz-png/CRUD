import { api } from '../models/api.js';
import { getDeleteBlockReason, getFullName, resolveAprendices } from '../models/relations.js';
import { escapeHtml, exportToCsv, formatDate, getTodayLocalISO, normalizeId, sortRows } from '../models/utils.js';
import { validateAprendiz } from '../models/validators.js';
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

initAppShell({ activePage: 'aprendices' });

const state = {
  items: [],
  programas: [],
  matriculas: [],
  sortKey: 'nombres',
  sortDir: 'asc',
};

const tableContainer = document.getElementById('table-container');
const searchInput = document.getElementById('filter-search');
const ciudadSelect = document.getElementById('filter-ciudad');
const estadoSelect = document.getElementById('filter-estado');
const countLabel = document.getElementById('records-count');
const btnCreate = document.getElementById('btn-create');
const btnExport = document.getElementById('btn-export');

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
  { key: 'telefono', label: 'Teléfono', numeric: true },
  {
    key: 'fechaNacimiento',
    label: 'Nacimiento',
    sortable: true,
    render: (r) => escapeHtml(formatDate(r.fechaNacimiento)),
  },
  { key: 'ciudad', label: 'Ciudad', sortable: true },
  { key: 'programaNombre', label: 'Programa', sortable: true },
  {
    key: 'estado',
    label: 'Estado',
    sortable: true,
    render: (r) => badge(r.estado, r.estado === 'Activo' ? 'success' : 'danger'),
  },
];

function populateCiudadFilter() {
  const current = ciudadSelect.value;
  const cities = [...new Set(state.items.map((a) => a.ciudad).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'es')
  );
  ciudadSelect.innerHTML =
    '<option value="">Todas</option>' +
    cities
      .map(
        (c) =>
          `<option value="${escapeHtml(c)}" ${c === current ? 'selected' : ''}>${escapeHtml(c)}</option>`
      )
      .join('');
}

function getFilteredRows() {
  const query = searchInput.value.trim().toLowerCase();
  const ciudad = ciudadSelect.value;
  const estado = estadoSelect.value;

  const filtered = state.items.filter((item) => {
    const fullName = getFullName(item).toLowerCase();
    const matchesQuery =
      !query ||
      String(item.documento).toLowerCase().includes(query) ||
      fullName.includes(query) ||
      item.correo.toLowerCase().includes(query);
    const matchesCiudad = !ciudad || item.ciudad === ciudad;
    const matchesEstado = !estado || item.estado === estado;
    return matchesQuery && matchesCiudad && matchesEstado;
  });

  const resolved = resolveAprendices(filtered, state.programas);
  return sortRows(resolved, state.sortKey, state.sortDir, (row) =>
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
  const today = getTodayLocalISO();
  const currentProgId = normalizeId(item?.programaId);
  const availablePrograms = state.programas.filter(
    (p) => p.estado === true || normalizeId(p.id) === currentProgId
  );
  const programaOptions = availablePrograms
    .map(
      (p) =>
        `<option value="${escapeHtml(p.id)}" ${normalizeId(p.id) === currentProgId ? 'selected' : ''}>${escapeHtml(p.nombre)}${p.estado ? '' : ' (Inactivo)'}</option>`
    )
    .join('');

  return `
    <div class="form-grid form-grid--2">
      <div class="form-field">
        <label class="form-label" for="apr-doc">Documento <span class="required-mark">*</span></label>
        <input id="apr-doc" name="documento" inputmode="numeric" class="input" value="${escapeHtml(item?.documento ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="apr-estado">Estado <span class="required-mark">*</span></label>
        <select id="apr-estado" name="estado" class="select">
          <option value="Activo" ${(item?.estado ?? 'Activo') === 'Activo' ? 'selected' : ''}>Activo</option>
          <option value="Inactivo" ${item?.estado === 'Inactivo' ? 'selected' : ''}>Inactivo</option>
        </select>
      </div>
      <div class="form-field">
        <label class="form-label" for="apr-nombres">Nombres <span class="required-mark">*</span></label>
        <input id="apr-nombres" name="nombres" class="input" value="${escapeHtml(item?.nombres ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="apr-apellidos">Apellidos <span class="required-mark">*</span></label>
        <input id="apr-apellidos" name="apellidos" class="input" value="${escapeHtml(item?.apellidos ?? '')}" required />
      </div>
      <div class="form-field form-field--full">
        <label class="form-label" for="apr-programa">Programa <span class="required-mark">*</span></label>
        <select id="apr-programa" name="programaId" class="select" required>
          <option value="">Selecciona un programa...</option>
          ${programaOptions}
        </select>
      </div>
      <div class="form-field form-field--full">
        <label class="form-label" for="apr-correo">Correo electrónico <span class="required-mark">*</span></label>
        <input id="apr-correo" name="correo" type="email" class="input" value="${escapeHtml(item?.correo ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="apr-tel">Teléfono (10 dígitos) <span class="required-mark">*</span></label>
        <input id="apr-tel" name="telefono" inputmode="numeric" maxlength="10" class="input" value="${escapeHtml(item?.telefono ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="apr-fecha">Fecha de nacimiento <span class="required-mark">*</span></label>
        <input id="apr-fecha" name="fechaNacimiento" type="date" max="${today}" class="input" value="${escapeHtml(item?.fechaNacimiento ?? '')}" required />
      </div>
      <div class="form-field form-field--full">
        <label class="form-label" for="apr-ciudad">Ciudad <span class="required-mark">*</span></label>
        <input id="apr-ciudad" name="ciudad" class="input" value="${escapeHtml(item?.ciudad ?? '')}" required />
      </div>
    </div>
  `;
}

function openFormModal(item = null) {
  const isEditing = Boolean(item);
  openModal({
    title: isEditing ? 'Editar aprendiz' : 'Nuevo aprendiz',
    formHtml: buildFormHtml(item),
    submitLabel: isEditing ? 'Actualizar' : 'Crear',
    onSubmit: async (formData, setErrors, close) => {
      const rawProgId = String(formData.get('programaId') ?? '').trim();
      const payload = {
        documento: String(formData.get('documento') ?? '').trim(),
        nombres: String(formData.get('nombres') ?? '').trim(),
        apellidos: String(formData.get('apellidos') ?? '').trim(),
        programaId: rawProgId ? (Number(rawProgId) || rawProgId) : '',
        correo: String(formData.get('correo') ?? '').trim(),
        telefono: String(formData.get('telefono') ?? '').trim(),
        fechaNacimiento: String(formData.get('fechaNacimiento') ?? '').trim(),
        ciudad: String(formData.get('ciudad') ?? '').trim(),
        estado: String(formData.get('estado') ?? ''),
      };

      const { isValid, errors } = validateAprendiz(
        payload,
        state.items,
        item?.id ?? null,
        state.programas
      );
      if (!isValid) {
        setErrors(errors);
        return;
      }

      try {
        if (isEditing) {
          await api.patch('aprendices', item.id, payload);
          toast('Aprendiz actualizado correctamente.', 'success');
        } else {
          await api.create('aprendices', payload);
          toast('Aprendiz creado correctamente.', 'success');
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
  const blockReason = getDeleteBlockReason('aprendices', item.id, {
    matriculas: state.matriculas,
  });
  if (blockReason) {
    toast(blockReason, 'warning', 5000);
    return;
  }

  const confirmed = await confirmDialog({
    title: 'Eliminar aprendiz',
    message: `¿Seguro que deseas eliminar a "${getFullName(item)}"?`,
  });
  if (!confirmed) return;

  try {
    await api.remove('aprendices', item.id);
    toast('Aprendiz eliminado.', 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadData() {
  loadingState(tableContainer);
  try {
    const [aprendices, programas, matriculas] = await Promise.all([
      api.getAll('aprendices'),
      api.getAll('programas'),
      api.getAll('matriculas'),
    ]);
    state.items = aprendices;
    state.programas = programas;
    state.matriculas = matriculas;
    populateCiudadFilter();
    render();
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
  }
}

[searchInput, ciudadSelect, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());
btnExport.addEventListener('click', () => {
  exportToCsv('aprendices.csv', columns, getFilteredRows());
});

loadData();
