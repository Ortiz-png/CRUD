import { normalizeId } from './utils.js';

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

export function resolveCursos(cursos = [], instructores = [], programas = []) {
  const instructorMap = indexById(instructores);
  const programaMap = indexById(programas);
  return cursos.map((curso) => {
    const instructor = curso.instructorId
      ? instructorMap.get(normalizeId(curso.instructorId))
      : null;
    const programa = curso.programaId
      ? programaMap.get(normalizeId(curso.programaId))
      : null;
    return {
      ...curso,
      instructorNombre: instructor ? getFullName(instructor) : 'Sin instructor',
      programaNombre: programa ? programa.nombre : 'Sin programa',
    };
  });
}

export function resolveMatriculas(matriculas = [], aprendices = [], cursos = []) {
  const aprendizMap = indexById(aprendices);
  const cursoMap = indexById(cursos);
  return matriculas.map((matricula) => {
    const aprendiz = matricula.aprendizId
      ? aprendizMap.get(normalizeId(matricula.aprendizId))
      : null;
    const curso = matricula.cursoId
      ? cursoMap.get(normalizeId(matricula.cursoId))
      : null;
    return {
      ...matricula,
      aprendizNombre: aprendiz ? getFullName(aprendiz) : 'Sin aprendiz',
      aprendizDocumento: aprendiz ? aprendiz.documento : '—',
      cursoNombre: curso ? curso.nombre : 'Sin curso',
      cursoCodigo: curso ? curso.codigo : '—',
    };
  });
}

// Bloquea el borrado si hay registros hijos asociados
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

  if (entity === 'aprendices') {
    const count = (collections.matriculas ?? []).filter(
      (m) => normalizeId(m.aprendizId) === targetId
    ).length;
    if (count > 0) {
      return `No se puede eliminar el aprendiz porque tiene ${count} matrícula(s) registrada(s).`;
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
      (c) => normalizeId(c.matriculaId) === targetId
    ).length;
    if (count > 0) {
      return `No se puede eliminar la matrícula porque tiene ${count} calificación(es) registrada(s).`;
    }
  }

  return null;
}
