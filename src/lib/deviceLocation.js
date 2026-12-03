export function getBestDevicePosition({ timeout = 9000, targetAccuracy = 25 } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(Object.assign(new Error('Bu qurilma joylashuvni aniqlashni qo‘llab-quvvatlamaydi.'), { code: 0 }))
      return
    }
    let best = null
    let timer
    let watchId
    let settled = false

    const finish = (callback, value) => {
      if (settled) return
      settled = true
      if (watchId != null) navigator.geolocation.clearWatch(watchId)
      if (timer) clearTimeout(timer)
      callback(value)
    }

    const valid = (coords) =>
      Number.isFinite(coords.latitude) && Number.isFinite(coords.longitude) &&
      coords.latitude >= -90 && coords.latitude <= 90 &&
      coords.longitude >= -180 && coords.longitude <= 180

    const betterThan = (next, current) => {
      if (!current) return true
      const nextAccuracy = Number.isFinite(next.coords.accuracy) ? next.coords.accuracy : Infinity
      const currentAccuracy = Number.isFinite(current.coords.accuracy) ? current.coords.accuracy : Infinity
      return nextAccuracy < currentAccuracy
    }

    watchId = navigator.geolocation.watchPosition((position) => {
      if (!valid(position.coords)) return
      if (betterThan(position, best)) best = position
      const accuracy = Number(position.coords.accuracy)
      if (Number.isFinite(accuracy) && accuracy <= targetAccuracy) {
        finish(resolve, best)
      }
    }, (error) => {
      if (best) finish(resolve, best)
      else finish(reject, error)
    }, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: Math.max(timeout, 15000)
    })

    timer = setTimeout(() => {
      if (best) finish(resolve, best)
      else finish(reject, Object.assign(new Error('Joylashuvni aniqlash vaqti tugadi.'), { code: 3 }))
    }, timeout)
  })
}

export function positionPayload(position) {
  if (!position?.coords) return null
  const { latitude, longitude, accuracy } = position.coords
  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    accuracy: Number.isFinite(Number(accuracy)) ? Math.round(Number(accuracy)) : null
  }
}
