import { newId } from './db.js'

export function normalizeChatRole(value) {
  const role = String(value || '').trim().toLowerCase()
  if (role === 'student' || role === 'teacher') return role
  return ''
}

function studentGroups(student) {
  const ids = Array.isArray(student?.groupIds) ? student.groupIds : []
  return [...new Set([...ids, student?.groupId].filter(Boolean))]
}

function displayName(actor) {
  return actor?.fullName || [actor?.firstName, actor?.lastName].filter(Boolean).join(' ') || 'Foydalanuvchi'
}

function profilePhoto(actor, role) {
  if (role === 'student') return actor?.profilePhoto || actor?.photo || actor?.photoUrl || ''
  return actor?.profilePhoto || ''
}

function companyGroups(db, companyId) {
  return (db.groups || []).filter((group) => group.companyId === companyId && !group.deletedAt)
}

function activeStudent(db, companyId, id) {
  return (db.students || []).find((student) =>
    student.id === id &&
    student.companyId === companyId &&
    !student.deletedAt &&
    student.status === 'faol'
  ) || null
}

function activeTeacher(db, companyId, id) {
  return (db.users || []).find((user) =>
    user.id === id &&
    user.companyId === companyId &&
    !user.deletedAt &&
    user.role === 'xodim'
  ) || null
}

export function chatActor(db, companyId, role, id) {
  const normalizedRole = normalizeChatRole(role)
  const actorId = String(id || '')
  if (!normalizedRole || !companyId || !actorId) return null
  if (normalizedRole === 'student') {
    const student = (db.students || []).find((entry) => entry.id === actorId && entry.companyId === companyId)
    if (!student) return null
    return {
      id: student.id,
      role: 'student',
      fullName: displayName(student),
      profilePhoto: profilePhoto(student, 'student')
    }
  }
  const user = (db.users || []).find((entry) => entry.id === actorId && entry.companyId === companyId)
  if (!user) return null
  return {
    id: user.id,
    role: 'teacher',
    fullName: displayName(user),
    profilePhoto: profilePhoto(user, 'teacher')
  }
}

function sharedGroupNames(db, companyId, firstRole, firstId, secondRole, secondId) {
  const groups = companyGroups(db, companyId)
  if (firstRole === 'student' && secondRole === 'student') {
    const first = activeStudent(db, companyId, firstId)
    const second = activeStudent(db, companyId, secondId)
    if (!first || !second) return []
    const secondGroups = new Set(studentGroups(second))
    return groups
      .filter((group) => studentGroups(first).includes(group.id) && secondGroups.has(group.id))
      .map((group) => group.name)
      .filter(Boolean)
  }
  const studentId = firstRole === 'student' ? firstId : secondRole === 'student' ? secondId : ''
  const teacherId = firstRole === 'teacher' ? firstId : secondRole === 'teacher' ? secondId : ''
  if (!studentId || !teacherId) return []
  const student = activeStudent(db, companyId, studentId)
  const teacher = activeTeacher(db, companyId, teacherId)
  if (!student || !teacher) return []
  return groups
    .filter((group) => group.teacherId === teacher.id && studentGroups(student).includes(group.id))
    .map((group) => group.name)
    .filter(Boolean)
}

export function canChat(db, { companyId, fromRole, fromId, toRole, toId }) {
  const senderRole = normalizeChatRole(fromRole)
  const recipientRole = normalizeChatRole(toRole)
  const senderId = String(fromId || '')
  const recipientId = String(toId || '')
  if (!companyId || !senderRole || !recipientRole || !senderId || !recipientId) return false
  if (senderRole === 'teacher' && recipientRole === 'teacher') return false
  if (senderRole === 'student' && recipientRole === 'student' && senderId === recipientId) return false

  if (senderRole === 'student') {
    const student = activeStudent(db, companyId, senderId)
    if (!student) return false
    if (recipientRole === 'teacher') {
      const teacher = activeTeacher(db, companyId, recipientId)
      if (!teacher) return false
      return sharedGroupNames(db, companyId, 'student', student.id, 'teacher', teacher.id).length > 0
    }
    const classmate = activeStudent(db, companyId, recipientId)
    if (!classmate) return false
    return sharedGroupNames(db, companyId, 'student', student.id, 'student', classmate.id).length > 0
  }

  if (recipientRole !== 'student') return false
  const teacher = activeTeacher(db, companyId, senderId)
  const student = activeStudent(db, companyId, recipientId)
  if (!teacher || !student) return false
  return sharedGroupNames(db, companyId, 'teacher', teacher.id, 'student', student.id).length > 0
}

function messageSummaries(db, companyId, role, id) {
  const summaries = new Map()
  for (const message of db.chatMessages || []) {
    if (message.companyId !== companyId) continue
    const fromMe = message.fromRole === role && message.fromId === id
    const toMe = message.toRole === role && message.toId === id
    if (!fromMe && !toMe) continue
    const peerRole = fromMe ? message.toRole : message.fromRole
    const peerId = fromMe ? message.toId : message.fromId
    const key = `${peerRole}:${peerId}`
    let summary = summaries.get(key)
    if (!summary) {
      summary = { lastMessage: null, unreadCount: 0 }
      summaries.set(key, summary)
    }
    if (!summary.lastMessage || String(message.createdAt || '') >= String(summary.lastMessage.createdAt || '')) {
      summary.lastMessage = {
        id: message.id,
        text: message.text || '',
        createdAt: message.createdAt || '',
        fromMe
      }
    }
    if (toMe && !fromMe && !message.readAt) summary.unreadCount += 1
  }
  return summaries
}

function buildContact(summaries, actor, role, relation, groupNames) {
  const key = `${role}:${actor.id}`
  const summary = summaries.get(key)
  const lastMessage = summary?.lastMessage || null
  return {
    id: actor.id,
    role,
    relation,
    fullName: displayName(actor),
    profilePhoto: profilePhoto(actor, role),
    groupNames: [...new Set((groupNames || []).filter(Boolean))],
    lastMessage,
    unreadCount: summary?.unreadCount || 0,
    lastMessageAt: lastMessage?.createdAt || ''
  }
}

function sortContacts(contacts) {
  return contacts.sort((a, b) => {
    const firstTime = a.lastMessageAt || ''
    const secondTime = b.lastMessageAt || ''
    if (firstTime && secondTime && firstTime !== secondTime) return secondTime.localeCompare(firstTime)
    if (firstTime && !secondTime) return -1
    if (!firstTime && secondTime) return 1
    return a.fullName.localeCompare(b.fullName)
  })
}

export function chatContacts(db, { companyId, role, id }) {
  const normalizedRole = normalizeChatRole(role)
  const actorId = String(id || '')
  if (!companyId || !normalizedRole || !actorId) return []
  const summaries = messageSummaries(db, companyId, normalizedRole, actorId)

  if (normalizedRole === 'student') {
    const student = activeStudent(db, companyId, actorId)
    if (!student) return []
    const groups = companyGroups(db, companyId).filter((group) => studentGroups(student).includes(group.id))
    const groupNameMap = new Map(groups.map((group) => [group.id, group.name]))
    const contacts = new Map()

    for (const group of groups) {
      if (!group.teacherId) continue
      const teacher = activeTeacher(db, companyId, group.teacherId)
      if (!teacher || contacts.has(`teacher:${teacher.id}`)) continue
      const teacherGroups = groups.filter((entry) => entry.teacherId === teacher.id).map((entry) => entry.name)
      contacts.set(`teacher:${teacher.id}`, buildContact(summaries, teacher, 'teacher', 'teacher', teacherGroups))
    }

    for (const peer of db.students || []) {
      if (peer.id === student.id || peer.companyId !== companyId || peer.deletedAt || peer.status !== 'faol') continue
      const sharedIds = studentGroups(peer).filter((groupId) => groupNameMap.has(groupId))
      if (!sharedIds.length) continue
      const key = `student:${peer.id}`
      if (contacts.has(key)) continue
      const groupNames = sharedIds.map((groupId) => groupNameMap.get(groupId))
      contacts.set(key, buildContact(summaries, peer, 'student', 'classmate', groupNames))
    }

    return sortContacts([...contacts.values()])
  }

  if (normalizedRole === 'teacher') {
    const teacher = activeTeacher(db, companyId, actorId)
    if (!teacher) return []
    const groups = companyGroups(db, companyId).filter((group) => group.teacherId === teacher.id)
    const groupNameMap = new Map(groups.map((group) => [group.id, group.name]))
    if (!groupNameMap.size) return []
    const contacts = new Map()
    for (const student of db.students || []) {
      if (student.companyId !== companyId || student.deletedAt || student.status !== 'faol') continue
      if (contacts.has(`student:${student.id}`)) continue
      const sharedIds = studentGroups(student).filter((groupId) => groupNameMap.has(groupId))
      if (!sharedIds.length) continue
      const groupNames = sharedIds.map((groupId) => groupNameMap.get(groupId))
      contacts.set(`student:${student.id}`, buildContact(summaries, student, 'student', 'student', groupNames))
    }
    return sortContacts([...contacts.values()])
  }

  return []
}

function serializeMessage(db, companyId, message, viewerRole, viewerId) {
  const sender = chatActor(db, companyId, message.fromRole, message.fromId)
  return {
    id: message.id,
    text: message.text || '',
    createdAt: message.createdAt || '',
    readAt: message.readAt || null,
    fromMe: message.fromRole === viewerRole && message.fromId === viewerId,
    senderRole: message.fromRole,
    sender: sender || {
      id: message.fromId,
      role: message.fromRole,
      fullName: 'Foydalanuvchi',
      profilePhoto: ''
    }
  }
}

export function chatThread(db, { companyId, role, id, peerRole, peerId }) {
  const viewerRole = normalizeChatRole(role)
  const targetRole = normalizeChatRole(peerRole)
  const viewerId = String(id || '')
  const targetId = String(peerId || '')
  if (!canChat(db, {
    companyId,
    fromRole: viewerRole,
    fromId: viewerId,
    toRole: targetRole,
    toId: targetId
  })) return null

  const peerActor = chatActor(db, companyId, targetRole, targetId) || {
    id: targetId,
    role: targetRole,
    fullName: 'Foydalanuvchi',
    profilePhoto: ''
  }
  const messages = (db.chatMessages || [])
    .filter((message) =>
      message.companyId === companyId && (
        (message.fromRole === viewerRole && message.fromId === viewerId && message.toRole === targetRole && message.toId === targetId) ||
        (message.fromRole === targetRole && message.fromId === targetId && message.toRole === viewerRole && message.toId === viewerId)
      )
    )
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
    .slice(-200)
    .map((message) => serializeMessage(db, companyId, message, viewerRole, viewerId))

  const relation = viewerRole === 'teacher' ? 'student' : targetRole === 'teacher' ? 'teacher' : 'classmate'
  return {
    peer: {
      id: peerActor.id,
      role: targetRole,
      relation,
      fullName: peerActor.fullName,
      profilePhoto: peerActor.profilePhoto,
      groupNames: sharedGroupNames(db, companyId, viewerRole, viewerId, targetRole, targetId)
    },
    messages
  }
}

export function hasUnreadChatMessages(db, { companyId, role, id, peerRole, peerId }) {
  const viewerRole = normalizeChatRole(role)
  const targetRole = normalizeChatRole(peerRole)
  return (db.chatMessages || []).some((message) =>
    message.companyId === companyId &&
    message.fromRole === targetRole &&
    message.fromId === String(peerId || '') &&
    message.toRole === viewerRole &&
    message.toId === String(id || '') &&
    !message.readAt
  )
}

export function markChatRead(db, { companyId, role, id, peerRole, peerId }) {
  const viewerRole = normalizeChatRole(role)
  const targetRole = normalizeChatRole(peerRole)
  const readAt = new Date().toISOString()
  let changed = false
  for (const message of db.chatMessages || []) {
    if (
      message.companyId === companyId &&
      message.fromRole === targetRole &&
      message.fromId === String(peerId || '') &&
      message.toRole === viewerRole &&
      message.toId === String(id || '') &&
      !message.readAt
    ) {
      message.readAt = readAt
      changed = true
    }
  }
  return changed
}

export function sendChatMessage(db, { companyId, role, id, toRole, toId, text }) {
  const senderRole = normalizeChatRole(role)
  const recipientRole = normalizeChatRole(toRole)
  const senderId = String(id || '')
  const recipientId = String(toId || '')
  if (!canChat(db, {
    companyId,
    fromRole: senderRole,
    fromId: senderId,
    toRole: recipientRole,
    toId: recipientId
  })) {
    const error = new Error('Bu foydalanuvchiga xabar yuborish mumkin emas.')
    error.status = 403
    throw error
  }
  const cleaned = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
  if (!cleaned) {
    const error = new Error('Xabar matnini kiriting.')
    error.status = 400
    throw error
  }
  if (cleaned.length > 2000) {
    const error = new Error('Xabar 2000 belgidan oshmasligi kerak.')
    error.status = 400
    throw error
  }
  const message = {
    id: newId(),
    companyId,
    fromRole: senderRole,
    fromId: senderId,
    toRole: recipientRole,
    toId: recipientId,
    text: cleaned,
    createdAt: new Date().toISOString(),
    readAt: null
  }
  if (!Array.isArray(db.chatMessages)) db.chatMessages = []
  db.chatMessages.push(message)
  return { chatMessage: serializeMessage(db, companyId, message, senderRole, senderId) }
}
