import { api } from '../models/api.js';
import { getDeleteBlockReason, getFullName, resolveAprendices } from '../models/relations.js';
import { escapeHtml, formatDate, getTodayLocalISO, normalizeId, sortRows } from '../models/utils.js';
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
const btnTest404 = document.getElementById('btn-test-404');

const columns = [
  {
    key: 'nombres',
    label: 'Nombre completo',
    sortable: true,
    render: (r) => escapeHtml(getFullName(r)),
    exportValue: (r) => getFullName(r),
  },
  {
    key: 'documento',
    label: 'Documento',
    sortable: true,
    numeric: true,
    render: (r) => `${escapeHtml(r.tipoDocumento ?? 'C.C')} ${escapeHtml(r.documento)}`,
  },
  { key: 'correo', label: 'Correo', sortable: true },
  { key: 'telefono', label: 'Teléfono', numeric: true },
  {
    key: 'fechaNacimiento',
    label: 'Nacimiento',
    sortable: true,
    render: (r) => escapeHtml(formatDate(r.fechaNacimiento)),
  },
  { key: 'departamento', label: 'Departamento', sortable: true },
  { key: 'ciudad', label: 'Municipio', sortable: true },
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
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label small" for="apr-nombres">Nombres <span class="text-danger">*</span></label>
        <input id="apr-nombres" name="nombres" maxlength="60" class="form-control form-control-sm" value="${escapeHtml(item?.nombres ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="apr-apellidos">Apellidos <span class="text-danger">*</span></label>
        <input id="apr-apellidos" name="apellidos" maxlength="60" class="form-control form-control-sm" value="${escapeHtml(item?.apellidos ?? '')}" required />
      </div>
      <div class="col-4">
        <label class="form-label small" for="apr-tipo-doc">Tipo doc. <span class="text-danger">*</span></label>
        <select id="apr-tipo-doc" name="tipoDocumento" class="form-select form-select-sm" required>
          <option value="C.C" ${(item?.tipoDocumento ?? 'C.C') === 'C.C' ? 'selected' : ''}>C.C</option>
          <option value="T.I" ${item?.tipoDocumento === 'T.I' ? 'selected' : ''}>T.I</option>
          <option value="C.E" ${item?.tipoDocumento === 'C.E' ? 'selected' : ''}>C.E</option>
          <option value="PA" ${item?.tipoDocumento === 'PA' ? 'selected' : ''}>PA (Pasaporte)</option>
          <option value="PEP" ${item?.tipoDocumento === 'PEP' ? 'selected' : ''}>PEP</option>
          <option value="PPT" ${item?.tipoDocumento === 'PPT' ? 'selected' : ''}>PPT</option>
        </select>
      </div>
      <div class="col-8">
        <label class="form-label small" for="apr-doc">Documento <span class="text-danger">*</span></label>
        <input id="apr-doc" name="documento" maxlength="15" placeholder="6–15 caracteres" class="form-control form-control-sm" value="${escapeHtml(item?.documento ?? '')}" required />
      </div>
      <div class="col-md-4">
        <label class="form-label small" for="apr-estado">Estado <span class="text-danger">*</span></label>
        <select id="apr-estado" name="estado" class="form-select form-select-sm">
          <option value="Activo" ${(item?.estado ?? 'Activo') === 'Activo' ? 'selected' : ''}>Activo</option>
          <option value="Inactivo" ${item?.estado === 'Inactivo' ? 'selected' : ''}>Inactivo</option>
        </select>
      </div>
      <div class="col-md-8">
        <label class="form-label small" for="apr-programa">Programa <span class="text-danger">*</span></label>
        <select id="apr-programa" name="programaId" class="form-select form-select-sm" required>
          <option value="">Selecciona un programa...</option>
          ${programaOptions}
        </select>
      </div>
      <div class="col-12">
        <label class="form-label small" for="apr-correo">Correo electrónico <span class="text-danger">*</span></label>
        <input id="apr-correo" name="correo" type="email" maxlength="100" class="form-control form-control-sm" value="${escapeHtml(item?.correo ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="apr-tel">Teléfono (10 dígitos) <span class="text-danger">*</span></label>
        <input id="apr-tel" name="telefono" inputmode="numeric" maxlength="10" class="form-control form-control-sm" value="${escapeHtml(item?.telefono ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="apr-fecha">Fecha de nacimiento <span class="text-danger">*</span></label>
        <input id="apr-fecha" name="fechaNacimiento" type="date" min="1940-01-01" max="${today}" class="form-control form-control-sm" value="${escapeHtml(item?.fechaNacimiento ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="apr-depto">Departamento <span class="text-danger">*</span></label>
        <select id="apr-depto" name="departamento" class="form-select form-select-sm" required>
          <option value="">Selecciona un departamento...</option>
          ${[
            'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bogotá D.C.', 'Bolívar', 'Boyacá',
            'Caldas', 'Caquetá', 'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca',
            'Guainía', 'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño',
            'Norte de Santander', 'Putumayo', 'Quindío', 'Risaralda', 'San Andrés y Providencia',
            'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada',
          ].map((d) => `<option value="${d}" ${item?.departamento === d ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="apr-ciudad">Municipio <span class="text-danger">*</span></label>
        <input id="apr-ciudad" name="ciudad" maxlength="60" class="form-control form-control-sm" value="${escapeHtml(item?.ciudad ?? '')}" required />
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
        tipoDocumento: String(formData.get('tipoDocumento') ?? '').trim(),
        documento: String(formData.get('documento') ?? '').trim(),
        nombres: String(formData.get('nombres') ?? '').trim(),
        apellidos: String(formData.get('apellidos') ?? '').trim(),
        programaId: rawProgId ? (Number(rawProgId) || rawProgId) : '',
        correo: String(formData.get('correo') ?? '').trim(),
        telefono: String(formData.get('telefono') ?? '').trim(),
        fechaNacimiento: String(formData.get('fechaNacimiento') ?? '').trim(),
        departamento: String(formData.get('departamento') ?? '').trim(),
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
          const status = api.getLastStatus();
          toast(`Aprendiz actualizado correctamente (HTTP ${status} OK).`, 'success');
        } else {
          await api.create('aprendices', payload);
          const status = api.getLastStatus();
          toast(`Aprendiz creado correctamente (HTTP ${status} Created).`, 'success');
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
  const nextEstado = item.estado === 'Activo' ? 'Inactivo' : 'Activo';
  try {
    await api.patch('aprendices', item.id, { estado: nextEstado });
    const status = api.getLastStatus();
    toast(`Estado cambiado a ${nextEstado} (HTTP ${status} OK).`, 'success');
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
      title: 'Eliminar aprendiz',
      message: `¿Seguro que deseas eliminar a "${getFullName(item)}"?`,
    });
    if (!confirmed) return;

    const freshMatriculas = await api.getAll('matriculas');
    state.matriculas = freshMatriculas;
    const blockReason = getDeleteBlockReason('aprendices', item.id, {
      matriculas: freshMatriculas,
    });
    if (blockReason) {
      toast(blockReason, 'warning', 5000);
      return;
    }

    await api.remove('aprendices', item.id);
    const status = api.getLastStatus();
    toast(`Aprendiz eliminado (HTTP ${status} OK).`, 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    isBusy = false;
  }
}

async function handleTest404() {
  try {
    await api.getById('aprendices', 'id-inexistente-9999');
  } catch (error) {
    if (error.status === 404) {
      toast('Prueba controlada: recurso no encontrado (HTTP 404 Not Found).', 'warning', 4500);
      return;
    }
    toast(error.message, 'error');
  }
}

async function loadData(showStatusToast = false) {
  loadingState(tableContainer);
  try {
    const [aprendices, programas, matriculas] = await Promise.all([
      api.getAll('aprendices'),
      api.getAll('programas'),
      api.getAll('matriculas'),
    ]);
    const status = api.getLastStatus();
    state.items = aprendices;
    state.programas = programas;
    state.matriculas = matriculas;
    populateCiudadFilter();
    render();
    if (showStatusToast && status) {
      toast(`Consulta completada (HTTP ${status} OK).`, 'info', 2800);
    }
  } catch (error) {
    errorState(tableContainer, error.message, () => loadData(true));
  }
}

[searchInput, ciudadSelect, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());
btnTest404?.addEventListener('click', handleTest404);

loadData(true);
