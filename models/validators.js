import { getTodayLocalISO, normalizeId } from './utils.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DIGITS_REGEX = /^\d+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isBlank(value) {
  return String(value ?? '').trim().length === 0;
}

function isFutureDate(isoDate) {
  if (!DATE_REGEX.test(isoDate)) return false;
  return isoDate > getTodayLocalISO();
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
  } else {
    const duplicated = existingAprendices.some(
      (a) =>
        String(a.documento).trim() === doc &&
        normalizeId(a.id) !== normalizeId(editingId)
    );
    if (duplicated) {
      errors.documento = 'Este documento ya se encuentra registrado.';
    }
  }

  if (isBlank(data.nombres)) {
    errors.nombres = 'Los nombres son obligatorios.';
  }
  if (isBlank(data.apellidos)) {
    errors.apellidos = 'Los apellidos son obligatorios.';
  }

  const correo = String(data.correo ?? '').trim();
  if (!EMAIL_REGEX.test(correo)) {
    errors.correo = 'Ingresa un correo electrónico válido.';
  } else {
    const duplicatedEmail = existingAprendices.some(
      (a) =>
        String(a.correo ?? '').trim().toLowerCase() === correo.toLowerCase() &&
        normalizeId(a.id) !== normalizeId(editingId)
    );
    if (duplicatedEmail) {
      errors.correo = 'Este correo ya se encuentra registrado.';
    }
  }

  const telefono = String(data.telefono ?? '').trim();
  if (!/^\d{10}$/.test(telefono)) {
    errors.telefono = 'El teléfono debe tener exactamente 10 dígitos numéricos.';
  }

  const fechaNac = String(data.fechaNacimiento ?? '').trim();
  if (!DATE_REGEX.test(fechaNac)) {
    errors.fechaNacimiento = 'La fecha de nacimiento es obligatoria.';
  } else if (isFutureDate(fechaNac)) {
    errors.fechaNacimiento = 'La fecha de nacimiento no puede ser futura.';
  }

  if (isBlank(data.ciudad)) {
    errors.ciudad = 'La ciudad es obligatoria.';
  }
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
  } else {
    const duplicated = existingInstructores.some(
      (i) =>
        String(i.documento).trim() === doc &&
        normalizeId(i.id) !== normalizeId(editingId)
    );
    if (duplicated) {
      errors.documento = 'Ya existe un instructor registrado con este documento.';
    }
  }

  if (isBlank(data.nombres)) {
    errors.nombres = 'Los nombres son obligatorios.';
  }
  if (isBlank(data.apellidos)) {
    errors.apellidos = 'Los apellidos son obligatorios.';
  }
  if (!EMAIL_REGEX.test(String(data.correo ?? '').trim())) {
    errors.correo = 'Ingresa un correo electrónico válido.';
  }
  if (isBlank(data.especialidad)) {
    errors.especialidad = 'La especialidad es obligatoria.';
  }
  if (typeof data.estado !== 'boolean') {
    errors.estado = 'El estado es obligatorio.';
  }

  return buildResult(errors);
}

export function validateCurso(data, instructores = []) {
  const errors = {};

  if (isBlank(data.nombre)) {
    errors.nombre = 'El nombre del curso es obligatorio.';
  }
  if (isBlank(data.descripcion)) {
    errors.descripcion = 'La descripción es obligatoria.';
  }
  const horas = Number(data.horas);
  if (!Number.isInteger(horas) || horas <= 0) {
    errors.horas = 'Las horas deben ser un número entero mayor a 0.';
  }

  const instructorExists = instructores.some(
    (i) => normalizeId(i.id) === normalizeId(data.instructorId)
  );
  if (!data.instructorId || !instructorExists) {
    errors.instructorId = 'Debes seleccionar un instructor existente.';
  }

  if (!['Disponible', 'No disponible'].includes(data.estado)) {
    errors.estado = 'Selecciona un estado válido.';
  }

  return buildResult(errors);
}

export function validateMatricula(
  data,
  { aprendices = [], cursos = [], matriculas = [] },
  editingId = null
) {
  const errors = {};
  const aprendizId = normalizeId(data.aprendizId);
  const cursoId = normalizeId(data.cursoId);

  const aprendiz = aprendices.find((a) => normalizeId(a.id) === aprendizId);
  const curso = cursos.find((c) => normalizeId(c.id) === cursoId);

  if (!aprendiz) {
    errors.aprendizId = 'Debes seleccionar un aprendiz existente.';
  } else if (data.estado === 'Matriculado' && aprendiz.estado !== 'Activo') {
    errors.aprendizId = 'Solo se pueden matricular aprendices en estado Activo.';
  }

  if (!curso) {
    errors.cursoId = 'Debes seleccionar un curso existente.';
  } else if (data.estado === 'Matriculado' && curso.estado !== 'Disponible') {
    errors.cursoId = 'No se puede matricular en un curso No disponible.';
  }

  const fecha = String(data.fechaMatricula ?? '').trim();
  if (!DATE_REGEX.test(fecha)) {
    errors.fechaMatricula = 'La fecha de matrícula es obligatoria.';
  } else if (isFutureDate(fecha)) {
    errors.fechaMatricula = 'La fecha de matrícula no puede ser futura.';
  }

  if (!['Matriculado', 'Retirado'].includes(data.estado)) {
    errors.estado = 'Selecciona un estado válido.';
  }

  if (aprendiz && curso && data.estado === 'Matriculado') {
    const duplicateActive = matriculas.some(
      (m) =>
        normalizeId(m.aprendizId) === aprendizId &&
        normalizeId(m.cursoId) === cursoId &&
        m.estado === 'Matriculado' &&
        normalizeId(m.id) !== normalizeId(editingId)
    );
    if (duplicateActive) {
      errors.cursoId =
        'Este aprendiz ya tiene una matrícula activa en el curso seleccionado.';
    }
  }

  return buildResult(errors);
}

export function validateCalificacion(data, matriculas = []) {
  const errors = {};
  const matriculaId = normalizeId(data.matriculaId);
  const matricula = matriculas.find((m) => normalizeId(m.id) === matriculaId);

  if (!matricula) {
    errors.matriculaId = 'Debes seleccionar una matrícula existente.';
  } else if (matricula.estado !== 'Matriculado') {
    errors.matriculaId = 'Solo se pueden calificar matrículas en estado Matriculado.';
  }

  const notaStr = String(data.nota ?? '').trim();
  const nota = Number(notaStr);
  const oneDecimalOk = /^\d+(\.\d{1})?$/.test(notaStr);

  if (notaStr === '' || Number.isNaN(nota) || nota < 0 || nota > 5) {
    errors.nota = 'La nota debe estar entre 0.0 y 5.0.';
  } else if (!oneDecimalOk) {
    errors.nota = 'La nota debe tener como máximo un decimal (ej. 4.5).';
  }

  if (isBlank(data.observacion)) {
    errors.observacion = 'La observación es obligatoria.';
  }

  const fecha = String(data.fecha ?? '').trim();
  if (!DATE_REGEX.test(fecha)) {
    errors.fecha = 'La fecha es obligatoria.';
  } else if (isFutureDate(fecha)) {
    errors.fecha = 'La fecha de la calificación no puede ser futura.';
  }

  return buildResult(errors);
}
