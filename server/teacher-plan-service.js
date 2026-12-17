import { newId } from './db.js'
import { cleanString } from './utils.js'

function fail(message, status = 400) {
  const error = new Error(message)
  error.status = status
  throw error
}

export function listTeacherPlanCategories(db, companyId, teacherId) {
  const plans = (db.teacherPlans || [])
    .filter((plan) => plan.companyId === companyId && plan.teacherId === teacherId && plan.categoryId)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt).localeCompare(String(b.createdAt)))
  return (db.teacherPlanCategories || [])
    .filter((category) => category.companyId === companyId && category.teacherId === teacherId)
    .map((category) => ({
      id: category.id,
      name: category.name,
      createdAt: category.createdAt,
      topics: plans
        .filter((plan) => plan.categoryId === category.id)
        .map((plan, index) => ({ ...plan, lessonNo: index + 1, categoryName: category.name }))
    }))
}

export function createTeacherPlanCategory(db, { companyId, teacherId, name }) {
  const cleanName = cleanString(name, 80)
  if (cleanName.length < 2) fail('Bo‘lim nomi kamida 2 belgi bo‘lishi kerak.')
  db.teacherPlanCategories = db.teacherPlanCategories || []
  if (db.teacherPlanCategories.some((category) =>
    category.companyId === companyId &&
    category.teacherId === teacherId &&
    category.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase()
  )) {
    fail('Bunday nomli ish reja bo‘limi allaqachon mavjud.')
  }
  const category = {
    id: newId(),
    companyId,
    teacherId,
    name: cleanName,
    createdAt: new Date().toISOString()
  }
  db.teacherPlanCategories.push(category)
  return { id: category.id, name: category.name, createdAt: category.createdAt }
}

export function deleteTeacherPlanCategory(db, { companyId, teacherId, categoryId }) {
  const categories = db.teacherPlanCategories || []
  const category = categories.find((entry) =>
    entry.id === categoryId && entry.companyId === companyId && entry.teacherId === teacherId
  )
  if (!category) fail('Ish reja bo‘limi topilmadi.', 404)

  const removedPlanIds = new Set((db.teacherPlans || [])
    .filter((plan) => plan.categoryId === category.id && plan.companyId === companyId && plan.teacherId === teacherId)
    .map((plan) => plan.id))
  db.teacherPlans = (db.teacherPlans || []).filter((plan) => !removedPlanIds.has(plan.id))
  db.teacherPlanCategories = categories.filter((entry) => entry !== category)
  for (const group of db.groups || []) {
    if (group.companyId === companyId && removedPlanIds.has(group.currentPlanId)) {
      group.currentPlanId = ''
      group.currentPlanSetAt = new Date().toISOString()
    }
  }
  return { removedPlans: removedPlanIds.size }
}
