import { newId } from './db.js'

export const STUDENT_MOVEMENT_TYPES = ['created', 'groups', 'status', 'branch', 'deleted']

export function addStudentMovement(db, movement) {
  const entry = {
    id: newId(),
    companyId: movement.companyId,
    studentId: movement.studentId,
    type: movement.type,
    fromGroups: Array.isArray(movement.fromGroups) ? movement.fromGroups : [],
    toGroups: Array.isArray(movement.toGroups) ? movement.toGroups : [],
    fromBranches: Array.isArray(movement.fromBranches) ? movement.fromBranches : [],
    toBranches: Array.isArray(movement.toBranches) ? movement.toBranches : [],
    fromStatus: movement.fromStatus || '',
    toStatus: movement.toStatus || '',
    note: movement.note || '',
    createdAt: new Date().toISOString(),
    createdBy: movement.createdBy || ''
  }
  db.studentMovements = db.studentMovements || []
  db.studentMovements.push(entry)
  return entry
}

export function studentMovementsFor(db, companyId, studentId) {
  return (db.studentMovements || [])
    .filter((entry) => entry.companyId === companyId && entry.studentId === studentId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}
