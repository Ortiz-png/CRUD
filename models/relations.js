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

  return null;
}
