import { normalizeId } from './utils.js';

/**
 * Construye un mapa indexado por ID normalizado (string).
 */
export function indexById(items = []) {
  const map = new Map();
  for (const item of items) {
    map.set(normalizeId(item.id), item);
  }
  return map;
}

export function getFullName(person) {
  if (!person) return 'Desconocido';
  return `${person.nombres ?? ''} ${person.apellidos ?? ''}`.trim() || 'Sin nombre';
}

export function resolveAprendices(aprendices = [], programas = []) {
  const programaMap = indexById(programas);
  return aprendices.map((aprendiz) => {
    const programa = aprendiz.programaId
      ? programaMap.get(normalizeId(aprendiz.programaId))
      : null;
    return {
      ...aprendiz,
      programaNombre: programa ? programa.nombre : 'Sin programa',
    };
  });
}

export function resolveCursos(cursos = [], instructores = []) {
  const instructorMap = indexById(instructores);
  return cursos.map((curso) => {
    const instructor = instructorMap.get(normalizeId(curso.instructorId));
    return {
      ...curso,
      instructorNombre: instructor ? getFullName(instructor) : 'Instructor no encontrado',
      instructorExiste: Boolean(instructor),
    };
  });
}

export function resolveMatriculas(matriculas = [], aprendices = [], cursos = []) {
  const aprendizMap = indexById(aprendices);
  const cursoMap = indexById(cursos);

  return matriculas.map((matricula) => {
    const aprendiz = aprendizMap.get(normalizeId(matricula.aprendizId));
    const curso = cursoMap.get(normalizeId(matricula.cursoId));
    return {
      ...matricula,
      aprendizNombre: aprendiz ? getFullName(aprendiz) : 'Aprendiz no encontrado',
      aprendizDocumento: aprendiz?.documento ?? '—',
      cursoNombre: curso ? curso.nombre : 'Curso no encontrado',
    };
  });
}

export function resolveCalificaciones(
  calificaciones = [],
  matriculas = [],
  aprendices = [],
  cursos = []
) {
  const matriculaMap = indexById(matriculas);
  const aprendizMap = indexById(aprendices);
  const cursoMap = indexById(cursos);

  return calificaciones.map((calificacion) => {
    const matricula = matriculaMap.get(normalizeId(calificacion.matriculaId));
    const aprendiz = matricula ? aprendizMap.get(normalizeId(matricula.aprendizId)) : null;
    const curso = matricula ? cursoMap.get(normalizeId(matricula.cursoId)) : null;

    return {
      ...calificacion,
      aprendizId: matricula?.aprendizId ?? null,
      cursoId: matricula?.cursoId ?? null,
      matriculaEstado: matricula?.estado ?? 'Desconocido',
      aprendizNombre: aprendiz ? getFullName(aprendiz) : 'Aprendiz no encontrado',
      cursoNombre: curso ? curso.nombre : 'Curso no encontrado',
    };
  });
}

/**
 * Agrupa calificaciones resueltas por matrícula para calcular promedio por aprendiz/curso.
 */
export function groupCalificacionesByMatricula(resolvedCalificaciones = []) {
  const groups = new Map();

  for (const item of resolvedCalificaciones) {
    const key = normalizeId(item.matriculaId);
    if (!groups.has(key)) {
      groups.set(key, {
        matriculaId: item.matriculaId,
        aprendizNombre: item.aprendizNombre,
        cursoNombre: item.cursoNombre,
        matriculaEstado: item.matriculaEstado,
        notas: [],
        suma: 0,
        cantidad: 0,
        promedio: 0,
      });
    }
    const group = groups.get(key);
    const nota = Number(item.nota);
    group.notas.push(item);
    if (!Number.isNaN(nota)) {
      group.suma += nota;
      group.cantidad += 1;
      group.promedio = Number((group.suma / group.cantidad).toFixed(2));
    }
  }

  return Array.from(groups.values());
}

/**
 * Verifica si existen registros dependientes antes de eliminar una entidad padre.
 */
export function getDeleteBlockReason(entity, id, collections = {}) {
  const targetId = normalizeId(id);

  if (entity === 'programas') {
    const count = (collections.aprendices ?? []).filter(
      (a) => normalizeId(a.programaId) === targetId
    ).length;
    if (count > 0) {
      return `No se puede eliminar el programa porque tiene ${count} aprendiz(ces) asociado(s).`;
    }
  }

  if (entity === 'instructores') {
    const count = (collections.cursos ?? []).filter(
      (c) => normalizeId(c.instructorId) === targetId
    ).length;
    if (count > 0) {
      return `No se puede eliminar el instructor porque tiene ${count} curso(s) asignado(s).`;
    }
  }

  if (entity === 'aprendices') {
    const count = (collections.matriculas ?? []).filter(
      (m) => normalizeId(m.aprendizId) === targetId
    ).length;
    if (count > 0) {
      return `No se puede eliminar el aprendiz porque tiene ${count} matrícula(s) registrada(s).`;
    }
  }

  if (entity === 'cursos') {
    const count = (collections.matriculas ?? []).filter(
      (m) => normalizeId(m.cursoId) === targetId
    ).length;
    if (count > 0) {
      return `No se puede eliminar el curso porque tiene ${count} matrícula(s) asociada(s).`;
    }
  }

  if (entity === 'matriculas') {
    const count = (collections.calificaciones ?? []).filter(
      (cal) => normalizeId(cal.matriculaId) === targetId
    ).length;
    if (count > 0) {
      return `No se puede eliminar la matrícula porque tiene ${count} calificación(es) registrada(s).`;
    }
  }

  return null;
}
