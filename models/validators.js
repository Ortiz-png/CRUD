import { getTodayLocalISO, normalizeId } from './utils.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CODE_REGEX = /^[A-Za-z0-9_-]{3,12}$/;
const DOC_REGEX = /^\d{6,11}$/;
const DOC_MIGRACION_REGEX = /^\d{6,15}$/;
const PASAPORTE_REGEX = /^[A-Za-z0-9]{6,15}$/;
const VALID_DOC_TYPES = ['C.C', 'T.I', 'C.E', 'PA', 'PEP', 'PPT'];

function getDocValidationError(tipoDocumento, doc) {
  if (tipoDocumento === 'PA') {
    return PASAPORTE_REGEX.test(doc) ? null : 'Pasaporte: 6 a 15 letras o números (sin espacios).';
  }
  if (tipoDocumento === 'PEP' || tipoDocumento === 'PPT') {
    return DOC_MIGRACION_REGEX.test(doc) ? null : 'Solo números (6 a 15 dígitos).';
  }
  return DOC_REGEX.test(doc) ? null : 'Solo números (6 a 11 dígitos, sin puntos ni espacios).';
}
const PHONE_REGEX = /^(?!(\d)\1{9})\d{10}$/;
const NAME_REGEX = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]{2,60}$/;
const CITY_REGEX = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s.-]{2,60}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MIN_BIRTH_DATE = '1940-01-01';
const MIN_AGE_YEARS = 14;

function getMaxBirthDateISO() {
  const [y, m, d] = getTodayLocalISO().split('-').map(Number);
  return `${y - MIN_AGE_YEARS}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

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
  const nombre = String(data.nombre ?? '').trim();
  const codigo = String(data.codigo ?? '').trim();

  if (nombre.length < 3 || nombre.length > 100) {
    errors.nombre = 'El nombre debe tener entre 3 y 100 caracteres.';
  }

  if (!CODE_REGEX.test(codigo)) {
    errors.codigo = 'El código debe tener entre 3 y 12 caracteres (solo letras, números, - o _).';
  } else if (
    existingProgramas.some(
      (p) =>
        String(p.codigo ?? '').trim().toLowerCase() === codigo.toLowerCase() &&
        normalizeId(p.id) !== normalizeId(editingId)
    )
  ) {
    errors.codigo = 'Ya existe un programa registrado con este código.';
  }

  if (!['Tecnólogo', 'Técnico'].includes(data.nivel)) {
    errors.nivel = 'Selecciona un nivel válido (Tecnólogo o Técnico).';
  }

  const duracion = Number(data.duracion);
  if (!Number.isInteger(duracion) || duracion < 6 || duracion > 36) {
    errors.duracion = 'La duración debe ser un número entero entre 6 y 36 meses.';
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

  if (!VALID_DOC_TYPES.includes(data.tipoDocumento)) {
    errors.tipoDocumento = 'Selecciona C.C, T.I, C.E, PA, PEP o PPT.';
  }

  const docError = getDocValidationError(data.tipoDocumento, doc);
  if (docError) {
    errors.documento = docError;
  } else if (
    existingAprendices.some(
      (a) =>
        String(a.documento).trim() === doc &&
        normalizeId(a.id) !== normalizeId(editingId)
    )
  ) {
    errors.documento = 'Este documento ya se encuentra registrado.';
  }

  const nombres = String(data.nombres ?? '').trim();
  const apellidos = String(data.apellidos ?? '').trim();
  if (!NAME_REGEX.test(nombres)) {
    errors.nombres = 'Los nombres deben tener entre 2 y 60 letras.';
  }
  if (!NAME_REGEX.test(apellidos)) {
    errors.apellidos = 'Los apellidos deben tener entre 2 y 60 letras.';
  }

  const correo = String(data.correo ?? '').trim();
  if (correo.length > 100 || !EMAIL_REGEX.test(correo)) {
    errors.correo = 'Ingresa un correo válido (máximo 100 caracteres).';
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
  if (!PHONE_REGEX.test(telefono)) {
    errors.telefono = 'El teléfono debe tener 10 dígitos numéricos válidos.';
  }

  const fechaNac = String(data.fechaNacimiento ?? '').trim();
  const maxBirthDate = getMaxBirthDateISO();
  if (!DATE_REGEX.test(fechaNac)) {
    errors.fechaNacimiento = 'La fecha de nacimiento es obligatoria.';
  } else if (fechaNac < MIN_BIRTH_DATE || fechaNac > maxBirthDate) {
    errors.fechaNacimiento = `El aprendiz debe tener al menos ${MIN_AGE_YEARS} años (desde ${MIN_BIRTH_DATE}).`;
  }

  const departamento = String(data.departamento ?? '').trim();
  if (!CITY_REGEX.test(departamento)) {
    errors.departamento = 'Selecciona un departamento de Colombia.';
  }

  const ciudad = String(data.ciudad ?? '').trim();
  if (!CITY_REGEX.test(ciudad)) {
    errors.ciudad = 'Solo letras, espacios, . o - (2 a 60 caracteres).';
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

  if (!VALID_DOC_TYPES.includes(data.tipoDocumento)) {
    errors.tipoDocumento = 'Selecciona C.C, T.I, C.E, PA, PEP o PPT.';
  }

  const docError = getDocValidationError(data.tipoDocumento, doc);
  if (docError) {
    errors.documento = docError;
  } else if (
    existingInstructores.some(
      (i) =>
        String(i.documento).trim() === doc &&
        normalizeId(i.id) !== normalizeId(editingId)
    )
  ) {
    errors.documento = 'Este documento ya se encuentra registrado.';
  }

  const nombres = String(data.nombres ?? '').trim();
  const apellidos = String(data.apellidos ?? '').trim();
  if (!NAME_REGEX.test(nombres)) {
    errors.nombres = 'Los nombres deben tener entre 2 y 60 letras.';
  }
  if (!NAME_REGEX.test(apellidos)) {
    errors.apellidos = 'Los apellidos deben tener entre 2 y 60 letras.';
  }

  const correo = String(data.correo ?? '').trim();
  if (correo.length > 100 || !EMAIL_REGEX.test(correo)) {
    errors.correo = 'Ingresa un correo válido (máximo 100 caracteres).';
  } else if (
    existingInstructores.some(
      (i) =>
        String(i.correo ?? '').trim().toLowerCase() === correo.toLowerCase() &&
        normalizeId(i.id) !== normalizeId(editingId)
    )
  ) {
    errors.correo = 'Este correo ya se encuentra registrado.';
  }

  const esp = String(data.especialidad ?? '').trim();
  if (esp.length < 3 || esp.length > 80) {
    errors.especialidad = 'La especialidad debe tener entre 3 y 80 caracteres.';
  }
  if (typeof data.estado !== 'boolean') {
    errors.estado = 'El estado es obligatorio.';
  }

  return buildResult(errors);
}

export function validateCurso(
  data,
  existingCursos = [],
  editingId = null,
  existingInstructores = [],
  existingProgramas = []
) {
  const errors = {};
  const codigo = String(data.codigo ?? '').trim();
  const nombre = String(data.nombre ?? '').trim();

  if (!CODE_REGEX.test(codigo)) {
    errors.codigo = 'El código debe tener entre 3 y 12 caracteres (solo letras, números, - o _).';
  } else if (
    existingCursos.some(
      (c) =>
        String(c.codigo ?? '').trim().toLowerCase() === codigo.toLowerCase() &&
        normalizeId(c.id) !== normalizeId(editingId)
    )
  ) {
    errors.codigo = 'Ya existe un curso registrado con este código.';
  }

  if (nombre.length < 3 || nombre.length > 100) {
    errors.nombre = 'El nombre debe tener entre 3 y 100 caracteres.';
  }

  if (isBlank(data.programaId)) {
    errors.programaId = 'Selecciona un programa de formación.';
  } else if (
    existingProgramas.length > 0 &&
    !existingProgramas.some((p) => normalizeId(p.id) === normalizeId(data.programaId))
  ) {
    errors.programaId = 'El programa seleccionado no es válido.';
  }

  if (isBlank(data.instructorId)) {
    errors.instructorId = 'Selecciona un instructor.';
  } else if (existingInstructores.length > 0) {
    const instructor = existingInstructores.find(
      (i) => normalizeId(i.id) === normalizeId(data.instructorId)
    );
    if (!instructor) {
      errors.instructorId = 'El instructor seleccionado no es válido.';
    } else if (instructor.estado !== true) {
      errors.instructorId = 'El instructor está inactivo; selecciona uno activo.';
    }
  }

  const intensidad = Number(data.intensidadHoraria);
  if (!Number.isInteger(intensidad) || intensidad < 1 || intensidad > 2000) {
    errors.intensidadHoraria = 'La intensidad horaria debe ser un entero entre 1 y 2000 horas.';
  }

  if (!['Disponible', 'Cerrado'].includes(data.estado)) {
    errors.estado = 'Selecciona un estado válido.';
  }

  return buildResult(errors);
}

export function validateMatricula(
  data,
  existingMatriculas = [],
  editingId = null,
  existingAprendices = [],
  existingCursos = []
) {
  const errors = {};
  const aprendizId = normalizeId(data.aprendizId);
  const cursoId = normalizeId(data.cursoId);
  const estado = String(data.estado ?? '').trim();

  let aprendiz = null;
  if (isBlank(aprendizId)) {
    errors.aprendizId = 'Selecciona un aprendiz.';
  } else if (existingAprendices.length > 0) {
    aprendiz = existingAprendices.find((a) => normalizeId(a.id) === aprendizId) ?? null;
    if (!aprendiz) {
      errors.aprendizId = 'El aprendiz seleccionado no es válido.';
    } else if (estado === 'Matriculado' && aprendiz.estado !== 'Activo') {
      errors.aprendizId = 'El aprendiz debe estar en estado Activo para matricularse.';
    }
  }

  let curso = null;
  if (isBlank(cursoId)) {
    errors.cursoId = 'Selecciona un curso.';
  } else if (existingCursos.length > 0) {
    curso = existingCursos.find((c) => normalizeId(c.id) === cursoId) ?? null;
    if (!curso) {
      errors.cursoId = 'El curso seleccionado no es válido.';
    } else if (estado === 'Matriculado' && curso.estado !== 'Disponible') {
      errors.cursoId = 'El curso debe estar en estado Disponible para matricularse.';
    }
  }

  if (
    !errors.aprendizId &&
    !errors.cursoId &&
    estado === 'Matriculado' &&
    existingMatriculas.some(
      (m) =>
        normalizeId(m.aprendizId) === aprendizId &&
        normalizeId(m.cursoId) === cursoId &&
        m.estado === 'Matriculado' &&
        normalizeId(m.id) !== normalizeId(editingId)
    )
  ) {
    errors.cursoId = 'Este aprendiz ya tiene una matrícula activa en el curso seleccionado.';
  }

  const fecha = String(data.fechaMatricula ?? '').trim();
  const today = getTodayLocalISO();
  if (!DATE_REGEX.test(fecha)) {
    errors.fechaMatricula = 'La fecha de matrícula es obligatoria.';
  } else if (fecha < '2000-01-01' || fecha > today) {
    errors.fechaMatricula = 'La fecha de matrícula no puede ser futura ni anterior al año 2000.';
  }

  if (!['Matriculado', 'Cancelado'].includes(estado)) {
    errors.estado = 'Selecciona un estado válido.';
  }

  return buildResult(errors);
}

export function validateCalificacion(data, existingMatriculas = []) {
  const errors = {};
  const matriculaId = normalizeId(data.matriculaId);

  if (isBlank(matriculaId)) {
    errors.matriculaId = 'Selecciona una matrícula.';
  } else if (existingMatriculas.length > 0) {
    const matricula = existingMatriculas.find((m) => normalizeId(m.id) === matriculaId);
    if (!matricula) {
      errors.matriculaId = 'La matrícula seleccionada no es válida.';
    } else if (matricula.estado !== 'Matriculado') {
      errors.matriculaId = 'Solo se pueden registrar calificaciones en matrículas en estado Matriculado.';
    }
  }

  const actividad = String(data.actividad ?? '').trim();
  if (actividad.length < 3 || actividad.length > 80) {
    errors.actividad = 'La actividad debe tener entre 3 y 80 caracteres.';
  }

  const rawNota = String(data.nota ?? '').trim();
  const nota = Number(rawNota);
  if (
    isBlank(rawNota) ||
    !Number.isFinite(nota) ||
    nota < 0 ||
    nota > 5 ||
    Math.round(nota * 10) !== nota * 10
  ) {
    errors.nota = 'La nota debe estar entre 0.0 y 5.0 (máximo un decimal).';
  }

  const fecha = String(data.fechaRegistro ?? '').trim();
  const today = getTodayLocalISO();
  if (!DATE_REGEX.test(fecha)) {
    errors.fechaRegistro = 'La fecha de registro es obligatoria.';
  } else if (fecha < '2000-01-01' || fecha > today) {
    errors.fechaRegistro = 'La fecha de registro no puede ser futura ni anterior al año 2000.';
  }

  const observacion = String(data.observacion ?? '').trim();
  if (observacion.length > 200) {
    errors.observacion = 'La observación no puede superar los 200 caracteres.';
  }

  return buildResult(errors);
}
