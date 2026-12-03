import { WebSocketServer } from 'ws'

const rooms = new Map()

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
    screenOn: client.screenOn,
    cameraStreamId: client.cameraStreamId,
    screenStreamId: client.screenStreamId
  }
}

function randomId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

export function attachLiveSignaling(server) {
  const wss = new WebSocketServer({ server, path: '/ws/live' })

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
      screenOn: false,
      cameraStreamId: '',
      screenStreamId: ''
    }

    const room = rooms.get(code) || new Map()
    rooms.set(code, room)

    const existing = [...room.values()]
    send(ws, { type: 'welcome', id, peers: existing.map(publicClient) })

    room.set(id, client)
    for (const peer of existing) {
      send(peer.ws, { type: 'peer-joined', peer: publicClient(client) })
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
        client.screenOn = Boolean(message.screenOn)
        client.cameraStreamId = cleanId(message.cameraStreamId)
        client.screenStreamId = cleanId(message.screenStreamId)
        const state = {
          type: 'peer-media',
          id: client.id,
          cameraOn: client.cameraOn,
          screenOn: client.screenOn,
          cameraStreamId: client.cameraStreamId,
          screenStreamId: client.screenStreamId
        }
        for (const peer of room.values()) {
          if (peer.id !== client.id) send(peer.ws, state)
        }
      }
    })

    ws.on('close', () => {
      room.delete(id)
      if (room.size === 0) rooms.delete(code)
      for (const peer of room.values()) {
        send(peer.ws, { type: 'peer-left', id })
      }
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
