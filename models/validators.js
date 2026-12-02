import { getTodayLocalISO, normalizeId } from './utils.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DIGITS_REGEX = /^\d+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isBlank(value) {
  return String(value ?? '').trim().length === 0;
}

function buildResult(errors) {
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validatePrograma(data, existingProgramas = [], editingId = null) {
  const errors = {};
  const codigo = String(data.codigo ?? '').trim();

  if (isBlank(data.nombre)) {
    errors.nombre = 'El nombre del programa es obligatorio.';
  }
  if (isBlank(codigo)) {
    errors.codigo = 'El código es obligatorio.';
  } else {
    const duplicatedCode = existingProgramas.some(
      (p) =>
        String(p.codigo ?? '').trim().toLowerCase() === codigo.toLowerCase() &&
        normalizeId(p.id) !== normalizeId(editingId)
    );
    if (duplicatedCode) {
      errors.codigo = 'Ya existe un programa registrado con este código.';
    }
  }
  if (!['Tecnólogo', 'Técnico'].includes(data.nivel)) {
    errors.nivel = 'Selecciona un nivel válido (Tecnólogo o Técnico).';
  }
  const duracion = Number(data.duracion);
  if (!Number.isInteger(duracion) || duracion <= 0) {
    errors.duracion = 'La duración debe ser un número entero mayor a 0 meses.';
  }
  if (typeof data.estado !== 'boolean') {
    errors.estado = 'El estado es obligatorio.';
  }

  return buildResult(errors);
}

export function validateAprendiz(
  data,
  existingAprendices = [],
  editingId = null,
  existingProgramas = []
) {
  const errors = {};
  const doc = String(data.documento ?? '').trim();

  if (isBlank(doc) || !DIGITS_REGEX.test(doc)) {
    errors.documento = 'El documento es obligatorio y debe contener solo números.';
  } else if (
    existingAprendices.some(
      (a) =>
        String(a.documento).trim() === doc &&
        normalizeId(a.id) !== normalizeId(editingId)
    )
  ) {
    errors.documento = 'Este documento ya se encuentra registrado.';
  }

  if (isBlank(data.nombres)) errors.nombres = 'Los nombres son obligatorios.';
  if (isBlank(data.apellidos)) errors.apellidos = 'Los apellidos son obligatorios.';

  const correo = String(data.correo ?? '').trim();
  if (!EMAIL_REGEX.test(correo)) {
    errors.correo = 'Ingresa un correo electrónico válido.';
  } else if (
    existingAprendices.some(
      (a) =>
        String(a.correo ?? '').trim().toLowerCase() === correo.toLowerCase() &&
        normalizeId(a.id) !== normalizeId(editingId)
    )
  ) {
    errors.correo = 'Este correo ya se encuentra registrado.';
  }

  const telefono = String(data.telefono ?? '').trim();
  if (!/^\d{10}$/.test(telefono)) {
    errors.telefono = 'El teléfono debe tener exactamente 10 dígitos numéricos.';
  }

  const fechaNac = String(data.fechaNacimiento ?? '').trim();
  if (!DATE_REGEX.test(fechaNac)) {
    errors.fechaNacimiento = 'La fecha de nacimiento es obligatoria.';
  } else if (fechaNac > getTodayLocalISO()) {
    errors.fechaNacimiento = 'La fecha de nacimiento no puede ser futura.';
  }

  if (isBlank(data.ciudad)) errors.ciudad = 'La ciudad es obligatoria.';

  if (isBlank(data.programaId)) {
    errors.programaId = 'Selecciona un programa de formación.';
  } else if (
    existingProgramas.length > 0 &&
    !existingProgramas.some((p) => normalizeId(p.id) === normalizeId(data.programaId))
  ) {
    errors.programaId = 'El programa seleccionado no es válido.';
  }

  if (!['Activo', 'Inactivo'].includes(data.estado)) {
    errors.estado = 'Selecciona un estado válido.';
  }

  return buildResult(errors);
}

export function validateInstructor(data, existingInstructores = [], editingId = null) {
  const errors = {};
  const doc = String(data.documento ?? '').trim();

  if (isBlank(doc) || !DIGITS_REGEX.test(doc)) {
    errors.documento = 'El documento es obligatorio y debe contener solo números.';
  } else if (
    existingInstructores.some(
      (i) =>
        String(i.documento).trim() === doc &&
        normalizeId(i.id) !== normalizeId(editingId)
    )
  ) {
    errors.documento = 'Este documento ya se encuentra registrado.';
  }

  if (isBlank(data.nombres)) errors.nombres = 'Los nombres son obligatorios.';
  if (isBlank(data.apellidos)) errors.apellidos = 'Los apellidos son obligatorios.';

  const correo = String(data.correo ?? '').trim();
  if (!EMAIL_REGEX.test(correo)) {
    errors.correo = 'Ingresa un correo electrónico válido.';
  } else if (
    existingInstructores.some(
      (i) =>
        String(i.correo ?? '').trim().toLowerCase() === correo.toLowerCase() &&
        normalizeId(i.id) !== normalizeId(editingId)
    )
  ) {
    errors.correo = 'Este correo ya se encuentra registrado.';
  }

  if (isBlank(data.especialidad)) {
    errors.especialidad = 'La especialidad es obligatoria.';
  }
  if (typeof data.estado !== 'boolean') {
    errors.estado = 'El estado es obligatorio.';
  }

  return buildResult(errors);
}
