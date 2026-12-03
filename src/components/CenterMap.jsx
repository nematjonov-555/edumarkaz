import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useLanguage } from '../lib/language.jsx'

const UZBEKISTAN_CENTER = [41.31, 69.28]
const EMPTY_CENTERS = []

function popupContent(center, onSelectCenter, t) {
  const content = document.createElement('div')
  const title = document.createElement('p')
  title.className = 'font-bold'
  title.textContent = center.name
  content.append(title)

  const address = document.createElement('p')
  address.className = 'mt-1 text-xs'
  address.textContent = center.address
  content.append(address)

  if (onSelectCenter) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'mt-2 text-xs font-bold text-blue-700'
    button.textContent = t('Markazni ko‘rish')
    button.addEventListener('click', () => onSelectCenter(center.id))
    content.append(button)
  }
  return content
}

export default function CenterMap({
  centers = EMPTY_CENTERS,
  selectedCenterId = '',
  onSelectCenter,
  onChooseLocation,
  location,
  className = ''
}) {
  const { t } = useLanguage()
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layersRef = useRef(null)
  const callbacksRef = useRef({})
  callbacksRef.current = { onChooseLocation, onSelectCenter }

  useEffect(() => {
    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView(UZBEKISTAN_CENTER, 6)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map)
    const layers = L.layerGroup().addTo(map)
    map.on('click', (event) => callbacksRef.current.onChooseLocation?.(event.latlng))
    mapRef.current = map
    layersRef.current = layers

    return () => {
      map.remove()
      mapRef.current = null
      layersRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const layers = layersRef.current
    if (!map || !layers) return
    layers.clearLayers()

    if (location) {
      L.circleMarker([Number(location.latitude), Number(location.longitude)], {
        radius: 11,
        color: '#ffffff',
        weight: 3,
        fillColor: '#2563eb',
        fillOpacity: 1
      })
        .bindPopup(location.label || t('Tanlangan manzil'))
        .addTo(layers)
    }

    for (const center of centers) {
      const marker = L.circleMarker([center.latitude, center.longitude], {
        radius: center.id === selectedCenterId ? 12 : 9,
        color: '#ffffff',
        weight: 3,
        fillColor: center.id === selectedCenterId ? '#f97316' : '#2563eb',
        fillOpacity: 1
      })
        .bindPopup(popupContent(center, onSelectCenter ? (id) => callbacksRef.current.onSelectCenter?.(id) : null, t))
        .addTo(layers)
      if (onSelectCenter) marker.on('click', () => callbacksRef.current.onSelectCenter?.(center.id))
    }

    const selectedCenter = centers.find((center) => center.id === selectedCenterId)
    if (selectedCenter) {
      map.flyTo([selectedCenter.latitude, selectedCenter.longitude], Math.max(map.getZoom(), 13), { duration: 0.6 })
    } else if (location) {
      map.flyTo([Number(location.latitude), Number(location.longitude)], Math.max(map.getZoom(), 13), { duration: 0.6 })
    } else if (centers.length > 1) {
      map.fitBounds(centers.map((center) => [center.latitude, center.longitude]), { padding: [36, 36], maxZoom: 13 })
    } else if (centers.length === 1) {
      map.flyTo([centers[0].latitude, centers[0].longitude], 12, { duration: 0.6 })
    }
  }, [centers, location?.latitude, location?.longitude, location?.label, onSelectCenter, selectedCenterId, t])

  return <div ref={containerRef} className={`h-full min-h-[300px] w-full ${className}`} />
}
