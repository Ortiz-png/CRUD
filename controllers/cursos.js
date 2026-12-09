import { api } from '../models/api.js';
import { getDeleteBlockReason, getFullName, resolveCursos } from '../models/relations.js';
import { escapeHtml, normalizeId, sortRows } from '../models/utils.js';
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
  programas: [],
  sortKey: 'nombre',
  sortDir: 'asc',
};

const tableContainer = document.getElementById('table-container');
const searchInput = document.getElementById('filter-search');
const programaSelect = document.getElementById('filter-programa');
const estadoSelect = document.getElementById('filter-estado');
const countLabel = document.getElementById('records-count');
const btnCreate = document.getElementById('btn-create');

const columns = [
  { key: 'codigo', label: 'Código', sortable: true },
  { key: 'nombre', label: 'Nombre', sortable: true },
  { key: 'programaNombre', label: 'Programa', sortable: true },
  { key: 'instructorNombre', label: 'Instructor', sortable: true },
  {
    key: 'intensidadHoraria',
    label: 'Intensidad',
    sortable: true,
    numeric: true,
    render: (r) => `${escapeHtml(r.intensidadHoraria)} h`,
    exportValue: (r) => `${r.intensidadHoraria} h`,
  },
  {
    key: 'estado',
    label: 'Estado',
    sortable: true,
    render: (r) => badge(r.estado, r.estado === 'Disponible' ? 'success' : 'danger'),
  },
];

function populateProgramaFilter() {
  const current = programaSelect.value;
  const sortedProgramas = [...state.programas].sort((a, b) =>
    String(a.nombre ?? '').localeCompare(String(b.nombre ?? ''), 'es')
  );
  programaSelect.innerHTML =
    '<option value="">Todos</option>' +
    sortedProgramas
      .map(
        (p) =>
          `<option value="${escapeHtml(p.id)}" ${normalizeId(p.id) === normalizeId(current) ? 'selected' : ''}>${escapeHtml(p.nombre)}</option>`
      )
      .join('');
}

function getFilteredRows() {
  const query = searchInput.value.trim().toLowerCase();
  const programaId = programaSelect.value;
  const estado = estadoSelect.value;

  const resolved = resolveCursos(state.items, state.instructores, state.programas);

  const filtered = resolved.filter((item) => {
    const matchesQuery =
      !query ||
      String(item.nombre ?? '').toLowerCase().includes(query) ||
      String(item.codigo ?? '').toLowerCase().includes(query) ||
      String(item.instructorNombre ?? '').toLowerCase().includes(query);
    const matchesPrograma =
      !programaId || normalizeId(item.programaId) === normalizeId(programaId);
    const matchesEstado = !estado || item.estado === estado;
    return matchesQuery && matchesPrograma && matchesEstado;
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

function buildSelectOptions(items, selectedId, getLabel) {
  return [...items]
    .sort((a, b) => getLabel(a).localeCompare(getLabel(b), 'es'))
    .map((entry) => {
      const selected = normalizeId(entry.id) === normalizeId(selectedId) ? 'selected' : '';
      const inactiveTag = entry.estado === false ? ' (Inactivo)' : '';
      return `<option value="${escapeHtml(entry.id)}" ${selected}>${escapeHtml(getLabel(entry))}${inactiveTag}</option>`;
    })
    .join('');
}

function buildFormHtml(item = null) {
  const currentEstado = item?.estado ?? 'Disponible';
  const programaOptions = buildSelectOptions(
    state.programas,
    item?.programaId,
    (p) => `${p.nombre} (${p.codigo})`
  );
  const activeInstructores = state.instructores.filter(
    (i) => i.estado === true || normalizeId(i.id) === normalizeId(item?.instructorId)
  );
  const instructorOptions = buildSelectOptions(
    activeInstructores,
    item?.instructorId,
    (i) => `${getFullName(i)} · ${i.especialidad ?? ''}`
  );

  return `
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label small" for="curso-codigo">Código (3–12 caracteres) <span class="text-danger">*</span></label>
        <input id="curso-codigo" name="codigo" maxlength="12" class="form-control form-control-sm" value="${escapeHtml(item?.codigo ?? '')}" required />
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="curso-estado">Estado <span class="text-danger">*</span></label>
        <select id="curso-estado" name="estado" class="form-select form-select-sm">
          <option value="Disponible" ${currentEstado === 'Disponible' ? 'selected' : ''}>Disponible</option>
          <option value="Cerrado" ${currentEstado === 'Cerrado' ? 'selected' : ''}>Cerrado</option>
        </select>
      </div>
      <div class="col-12">
        <label class="form-label small" for="curso-nombre">Nombre del curso <span class="text-danger">*</span></label>
        <input id="curso-nombre" name="nombre" maxlength="100" class="form-control form-control-sm" value="${escapeHtml(item?.nombre ?? '')}" required />
      </div>
      <div class="col-12">
        <label class="form-label small" for="curso-programa">Programa de formación <span class="text-danger">*</span></label>
        <select id="curso-programa" name="programaId" class="form-select form-select-sm" required>
          <option value="">Selecciona un programa...</option>
          ${programaOptions}
        </select>
      </div>
      <div class="col-12">
        <label class="form-label small" for="curso-instructor">Instructor asignado <span class="text-danger">*</span></label>
        <select id="curso-instructor" name="instructorId" class="form-select form-select-sm" required>
          <option value="">Selecciona un instructor...</option>
          ${instructorOptions}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label small" for="curso-intensidad">Intensidad horaria (horas) <span class="text-danger">*</span></label>
        <input id="curso-intensidad" name="intensidadHoraria" inputmode="numeric" maxlength="4" class="form-control form-control-sm" value="${escapeHtml(item?.intensidadHoraria ?? '')}" required />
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
    title: isEditing ? 'Editar curso' : 'Nuevo curso',
    formHtml: buildFormHtml(item),
    submitLabel: isEditing ? 'Actualizar' : 'Crear',
    onSubmit: async (formData, setErrors, close) => {
      const payload = {
        codigo: String(formData.get('codigo') ?? '').trim(),
        nombre: String(formData.get('nombre') ?? '').trim(),
        programaId: parseRelationId(formData.get('programaId')),
        instructorId: parseRelationId(formData.get('instructorId')),
        intensidadHoraria: Number(formData.get('intensidadHoraria')),
        estado: String(formData.get('estado') ?? ''),
      };

      const { isValid, errors } = validateCurso(
        payload,
        state.items,
        item?.id ?? null,
        state.instructores,
        state.programas
      );
      if (!isValid) {
        setErrors(errors);
        return;
      }

      try {
        if (isEditing) {
          await api.patch('cursos', item.id, payload);
          toast(`Curso actualizado correctamente (HTTP ${api.getLastStatus()} OK).`, 'success');
        } else {
          await api.create('cursos', payload);
          toast(`Curso creado correctamente (HTTP ${api.getLastStatus()} Created).`, 'success');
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
  const nextEstado = item.estado === 'Disponible' ? 'Cerrado' : 'Disponible';
  try {
    await api.patch('cursos', item.id, { estado: nextEstado });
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
      title: 'Eliminar curso',
      message: `¿Seguro que deseas eliminar el curso "${item.nombre}"?`,
    });
    if (!confirmed) return;

    const freshMatriculas = await api.getAll('matriculas');
    const blockReason = getDeleteBlockReason('cursos', item.id, { matriculas: freshMatriculas });
    if (blockReason) {
      toast(blockReason, 'warning', 5000);
      return;
    }

    await api.remove('cursos', item.id);
    toast(`Curso eliminado (HTTP ${api.getLastStatus()} OK).`, 'success');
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
    const [cursos, instructores, programas] = await Promise.all([
      api.getAll('cursos'),
      api.getAll('instructores'),
      api.getAll('programas'),
    ]);
    state.items = cursos;
    state.instructores = instructores;
    state.programas = programas;
    populateProgramaFilter();
    render();
    if (showStatusToast) {
      toast(`Consulta completada (HTTP ${api.getLastStatus() ?? 200} OK).`, 'info', 2600);
    }
  } catch (error) {
    errorState(tableContainer, error.message, loadData);
  }
}

[searchInput, programaSelect, estadoSelect].forEach((el) => {
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

btnCreate.addEventListener('click', () => openFormModal());

loadData();
