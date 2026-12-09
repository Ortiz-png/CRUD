import { api } from '../models/api.js';
import { getDeleteBlockReason } from '../models/relations.js';
import { escapeHtml, sortRows } from '../models/utils.js';
import { validatePrograma } from '../models/validators.js';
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

initAppShell({ activePage: 'programas' });

const state = {
  items: [],
  aprendices: [],
  sortKey: 'nombre',
  sortDir: 'asc',
};

const tableContainer = document.getElementById('table-container');
const searchInput = document.getElementById('filter-search');
const nivelSelect = document.getElementById('filter-nivel');
const estadoSelect = document.getElementById('filter-estado');
const countLabel = document.getElementById('records-count');
const btnCreate = document.getElementById('btn-create');

const columns = [
  { key: 'codigo', label: 'Código', sortable: true },
  { key: 'nombre', label: 'Nombre', sortable: true },
  {
    key: 'nivel',
    label: 'Nivel',
    sortable: true,
    render: (r) => badge(r.nivel, r.nivel === 'Tecnólogo' ? 'info' : 'neutral'),
  },
  {
    key: 'duracion',
    label: 'Duración',
    sortable: true,
    numeric: true,
    render: (r) => `${escapeHtml(r.duracion)} meses`,
    exportValue: (r) => `${r.duracion} meses`,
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
  const nivel = nivelSelect.value;
  const estado = estadoSelect.value;

  const filtered = state.items.filter((item) => {
    const matchesQuery =
      !query ||
      item.nombre.toLowerCase().includes(query) ||
      item.codigo.toLowerCase().includes(query);
    const matchesNivel = !nivel || item.nivel === nivel;
    const matchesEstado = estado === '' || String(item.estado) === estado;
    return matchesQuery && matchesNivel && matchesEstado;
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
      <div class="col-12">
        <label class="form-label small" for="prog-nombre">Nombre <span class="text-danger">*</span></label>
        <input id="prog-nombre" name="nombre" maxlength="100" class="form-control form-control-sm" value="${escapeHtml(item?.nombre ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="prog-codigo">Código (3–12 caracteres) <span class="text-danger">*</span></label>
        <input id="prog-codigo" name="codigo" maxlength="12" class="form-control form-control-sm" value="${escapeHtml(item?.codigo ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="prog-nivel">Nivel <span class="text-danger">*</span></label>
        <select id="prog-nivel" name="nivel" class="form-select form-select-sm">
          <option value="Tecnólogo" ${item?.nivel === 'Tecnólogo' ? 'selected' : ''}>Tecnólogo</option>
          <option value="Técnico" ${item?.nivel === 'Técnico' ? 'selected' : ''}>Técnico</option>
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="prog-duracion">Duración (6–36 meses) <span class="text-danger">*</span></label>
        <input id="prog-duracion" name="duracion" inputmode="numeric" maxlength="2" class="form-control form-control-sm" value="${escapeHtml(item?.duracion ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="prog-estado">Estado <span class="text-danger">*</span></label>
        <select id="prog-estado" name="estado" class="form-select form-select-sm">
          <option value="true" ${isActive ? 'selected' : ''}>Activo</option>
          <option value="false" ${!isActive ? 'selected' : ''}>Inactivo</option>
        </select>
      </div>
    </div>
  `;
}

function openFormModal(item = null) {
  const isEditing = Boolean(item);
  openModal({
    title: isEditing ? 'Editar programa' : 'Nuevo programa',
    formHtml: buildFormHtml(item),
    submitLabel: isEditing ? 'Actualizar' : 'Crear',
    onSubmit: async (formData, setErrors, close) => {
      const payload = {
        nombre: String(formData.get('nombre') ?? '').trim(),
        codigo: String(formData.get('codigo') ?? '').trim(),
        nivel: String(formData.get('nivel') ?? ''),
        duracion: Number(formData.get('duracion')),
        estado: formData.get('estado') === 'true',
      };

      const { isValid, errors } = validatePrograma(payload, state.items, item?.id ?? null);
      if (!isValid) {
        setErrors(errors);
        return;
      }

      try {
        if (isEditing) {
          await api.patch('programas', item.id, payload);
          toast(`Programa actualizado correctamente (HTTP ${api.getLastStatus()} OK).`, 'success');
        } else {
          await api.create('programas', payload);
          toast(`Programa creado correctamente (HTTP ${api.getLastStatus()} Created).`, 'success');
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
      title: 'Eliminar programa',
      message: `¿Seguro que deseas eliminar el programa "${item.nombre}"?`,
    });
    if (!confirmed) return;

    const freshAprendices = await api.getAll('aprendices');
    state.aprendices = freshAprendices;
    const blockReason = getDeleteBlockReason('programas', item.id, {
      aprendices: freshAprendices,
    });
    if (blockReason) {
      toast(blockReason, 'warning', 5000);
      return;
    }

    await api.remove('programas', item.id);
    toast(`Programa eliminado (HTTP ${api.getLastStatus()} OK).`, 'success');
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
    const [programas, aprendices] = await Promise.all([
      api.getAll('programas'),
      api.getAll('aprendices'),
    ]);
    state.items = programas;
    state.aprendices = aprendices;
    render();
    if (showStatusToast) {
      toast(`Consulta completada (HTTP ${api.getLastStatus() ?? 200} OK).`, 'info', 2600);
    }
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
  }
}

[searchInput, nivelSelect, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());

loadData();
