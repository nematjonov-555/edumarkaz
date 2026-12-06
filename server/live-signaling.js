import { WebSocketServer } from 'ws'

const rooms = new Map()
const waitingRooms = new Map()

function cleanText(value, max = 80) {
  return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max)
}

function cleanId(value) {
  return String(value || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120)
}

function send(ws, payload) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload))
  }
}

function publicClient(client) {
  return {
    id: client.id,
    name: client.name,
    role: client.role,
    cameraOn: client.cameraOn,
    micOn: client.micOn,
    screenOn: client.screenOn,
    cameraStreamId: client.cameraStreamId,
    micStreamId: client.micStreamId,
    screenStreamId: client.screenStreamId
  }
}

function publicWaiting(client) {
  return {
    id: client.id,
    name: client.name,
    since: client.since
  }
}

function waitingList(code) {
  return [...(waitingRooms.get(code)?.values() || [])].map(publicWaiting)
}

function sendWaiting(room, code) {
  const students = waitingList(code)
  for (const peer of room.values()) {
    if (peer.role === 'teacher') send(peer.ws, { type: 'waiting-list', students })
  }
}

function randomId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

export function attachLiveSignaling(server) {
  const wss = new WebSocketServer({ noServer: true })

  server.on('upgrade', (request, socket, head) => {
    let pathname
    try {
      pathname = new URL(request.url || '', 'http://localhost').pathname
    } catch {
      socket.destroy()
      return
    }
    if (!['/ws/live', '/api/ws/live'].includes(pathname)) return
    wss.handleUpgrade(request, socket, head, (ws) => wss.emit('connection', ws, request))
  })

  wss.on('connection', (ws, request) => {
    let url
    try {
      url = new URL(request.url || '', 'http://localhost')
    } catch {
      ws.close(1008, 'invalid url')
      return
    }

    const code = cleanId(url.searchParams.get('room'))
    if (!code) {
      ws.close(1008, 'room required')
      return
    }

    const id = randomId()
    const client = {
      id,
      ws,
      name: cleanText(url.searchParams.get('name')) || 'Mehmon',
      role: url.searchParams.get('role') === 'teacher' ? 'teacher' : 'student',
      cameraOn: false,
      micOn: false,
      screenOn: false,
      cameraStreamId: '',
      micStreamId: '',
      screenStreamId: ''
    }

    const room = rooms.get(code) || new Map()
    rooms.set(code, room)

    const existing = [...room.values()]
    client.approved = client.role === 'teacher'
    client.since = new Date().toISOString()

    if (client.approved) {
      send(ws, { type: 'welcome', id, approved: true, peers: existing.map(publicClient), students: waitingList(code) })
      room.set(id, client)
      for (const peer of existing) {
        send(peer.ws, { type: 'peer-joined', peer: publicClient(client) })
      }
      sendWaiting(room, code)
    } else {
      const waiting = waitingRooms.get(code) || new Map()
      waitingRooms.set(code, waiting)
      waiting.set(id, client)
      send(ws, { type: 'welcome', id, approved: false, peers: [], students: [] })
      send(ws, { type: 'waiting', message: 'Ustoz sizni darsga kiritguncha kuting.' })
      sendWaiting(room, code)
    }

    ws.isAlive = true
    ws.on('pong', () => { ws.isAlive = true })

    ws.on('message', (raw) => {
      let message
      try {
        message = JSON.parse(raw.toString())
      } catch {
        return
      }
      if (!message || typeof message !== 'object') return

      if (message.type === 'approve' || message.type === 'reject') {
        if (client.role !== 'teacher' || !client.approved) return
        const targetId = cleanId(message.id)
        const waiting = waitingRooms.get(code)
        const target = waiting?.get(targetId)
        if (!target) return
        waiting.delete(targetId)
        if (waiting.size === 0) waitingRooms.delete(code)
        if (message.type === 'reject') {
          send(target.ws, { type: 'rejected', message: 'Siz darsga kiritilmadingiz.' })
          try { target.ws.close(1008, 'rejected') } catch { /* ignore */ }
          sendWaiting(room, code)
          return
        }
        target.approved = true
        room.set(targetId, target)
        send(target.ws, {
          type: 'approved',
          id: targetId,
          peers: [...room.values()].filter((peer) => peer.id !== targetId).map(publicClient)
        })
        for (const peer of room.values()) {
          if (peer.id !== targetId) send(peer.ws, { type: 'peer-joined', peer: publicClient(target) })
        }
        sendWaiting(room, code)
        return
      }

      if (!client.approved) return

      if (message.type === 'offer' || message.type === 'answer') {
        const target = room.get(String(message.to || ''))
        if (!target || !message.description) return
        send(target.ws, {
          type: message.type,
          from: client.id,
          description: message.description
        })
        return
      }

      if (message.type === 'ice') {
        const target = room.get(String(message.to || ''))
        if (!target || !message.candidate) return
        send(target.ws, {
          type: 'ice',
          from: client.id,
          candidate: message.candidate
        })
        return
      }

      if (message.type === 'media') {
        client.cameraOn = Boolean(message.cameraOn)
        client.micOn = Boolean(message.micOn)
        client.screenOn = Boolean(message.screenOn)
        client.cameraStreamId = cleanId(message.cameraStreamId)
        client.micStreamId = cleanId(message.micStreamId)
        client.screenStreamId = cleanId(message.screenStreamId)
        const state = {
          type: 'peer-media',
          id: client.id,
          cameraOn: client.cameraOn,
          micOn: client.micOn,
          screenOn: client.screenOn,
          cameraStreamId: client.cameraStreamId,
          micStreamId: client.micStreamId,
          screenStreamId: client.screenStreamId
        }
        for (const peer of room.values()) {
          if (peer.id !== client.id) send(peer.ws, state)
        }
      }
    })

    ws.on('close', () => {
      if (client.approved) {
        room.delete(id)
        for (const peer of room.values()) {
          send(peer.ws, { type: 'peer-left', id })
        }
        if (room.size === 0 && !waitingRooms.get(code)?.size) rooms.delete(code)
      } else {
        const waiting = waitingRooms.get(code)
        waiting?.delete(id)
        if (waiting?.size === 0) waitingRooms.delete(code)
        if (room.size === 0 && !waitingRooms.get(code)?.size) rooms.delete(code)
      }
      sendWaiting(room, code)
    })

    ws.on('error', () => {
      try { ws.close() } catch { /* ignore */ }
    })
  })

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate()
        continue
      }
      ws.isAlive = false
      try { ws.ping() } catch { /* ignore */ }
    }
  }, 30000)

  wss.on('close', () => clearInterval(heartbeat))

  return wss
}
