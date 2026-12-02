import { api } from '../models/api.js';
import { getDeleteBlockReason } from '../models/relations.js';
import { escapeHtml, exportToCsv, sortRows } from '../models/utils.js';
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
const btnExport = document.getElementById('btn-export');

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
    <div class="form-grid form-grid--2">
      <div class="form-field form-field--full">
        <label class="form-label" for="prog-nombre">Nombre <span class="required-mark">*</span></label>
        <input id="prog-nombre" name="nombre" class="input" value="${escapeHtml(item?.nombre ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="prog-codigo">Código <span class="required-mark">*</span></label>
        <input id="prog-codigo" name="codigo" class="input" value="${escapeHtml(item?.codigo ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="prog-nivel">Nivel <span class="required-mark">*</span></label>
        <select id="prog-nivel" name="nivel" class="select">
          <option value="Tecnólogo" ${item?.nivel === 'Tecnólogo' ? 'selected' : ''}>Tecnólogo</option>
          <option value="Técnico" ${item?.nivel === 'Técnico' ? 'selected' : ''}>Técnico</option>
        </select>
      </div>
      <div class="form-field">
        <label class="form-label" for="prog-duracion">Duración (meses) <span class="required-mark">*</span></label>
        <input id="prog-duracion" name="duracion" type="number" min="1" step="1" class="input" value="${escapeHtml(item?.duracion ?? '')}" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="prog-estado">Estado <span class="required-mark">*</span></label>
        <select id="prog-estado" name="estado" class="select">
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
          toast('Programa actualizado correctamente.', 'success');
        } else {
          await api.create('programas', payload);
          toast('Programa creado correctamente.', 'success');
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
  const blockReason = getDeleteBlockReason('programas', item.id, {
    aprendices: state.aprendices,
  });
  if (blockReason) {
    toast(blockReason, 'warning', 5000);
    return;
  }

  const confirmed = await confirmDialog({
    title: 'Eliminar programa',
    message: `¿Seguro que deseas eliminar el programa "${item.nombre}"?`,
  });
  if (!confirmed) return;

  try {
    await api.remove('programas', item.id);
    toast('Programa eliminado.', 'success');
    await loadData();
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadData() {
  loadingState(tableContainer);
  try {
    const [programas, aprendices] = await Promise.all([
      api.getAll('programas'),
      api.getAll('aprendices'),
    ]);
    state.items = programas;
    state.aprendices = aprendices;
    render();
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
  }
}

[searchInput, nivelSelect, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());
btnExport.addEventListener('click', () => {
  exportToCsv('programas.csv', columns, getFilteredRows());
});

loadData();
