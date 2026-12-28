import { useEffect, useRef, useState } from 'react'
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
  route,
  location,
  focusOffset = 0,
  focusOffsetY = 0,
  className = ''
}) {
  const { t } = useLanguage()
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layersRef = useRef(null)
  const satelliteLayerRef = useRef(null)
  const streetLayerRef = useRef(null)
  const roadsLayerRef = useRef(null)
  const callbacksRef = useRef({})
  const [baseLayer, setBaseLayer] = useState('streets')
  const [roadsVisible, setRoadsVisible] = useState(true)
  callbacksRef.current = { onChooseLocation, onSelectCenter }

  useEffect(() => {
    const map = L.map(containerRef.current, { scrollWheelZoom: true, zoomControl: false }).setView(UZBEKISTAN_CENTER, 6)
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    const satelliteLayer = L.tileLayer('https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/10842/{z}/{y}/{x}', {
      attribution: 'Imagery &copy; Esri, World Imagery Wayback (2026-05-28); imagery acquisition dates vary by location',
      maxZoom: 23
    }).addTo(map)
    const streetLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 23
    })
    const roadsLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Roads &copy; Esri, HERE, Garmin, and OpenStreetMap contributors',
      maxNativeZoom: 15,
      maxZoom: 23
    }).addTo(map)
    const layers = L.layerGroup().addTo(map)
    map.on('click', (event) => callbacksRef.current.onChooseLocation?.(event.latlng))
    mapRef.current = map
    layersRef.current = layers
    satelliteLayerRef.current = satelliteLayer
    streetLayerRef.current = streetLayer
    roadsLayerRef.current = roadsLayer

    return () => {
      map.remove()
      mapRef.current = null
      layersRef.current = null
      satelliteLayerRef.current = null
      streetLayerRef.current = null
      roadsLayerRef.current = null
    }
  }, [])

  useEffect(() => {
    const container = mapRef.current?.getContainer()
    container?.querySelector('.leaflet-control-zoom-in')?.setAttribute('aria-label', t('Kattalashtirish'))
    container?.querySelector('.leaflet-control-zoom-out')?.setAttribute('aria-label', t('Kichraytirish'))
  }, [t])

  useEffect(() => {
    const map = mapRef.current
    const selectedLayer = baseLayer === 'satellite' ? satelliteLayerRef.current : streetLayerRef.current
    const hiddenLayer = baseLayer === 'satellite' ? streetLayerRef.current : satelliteLayerRef.current
    if (!map || !selectedLayer || !hiddenLayer) return
    if (map.hasLayer(hiddenLayer)) map.removeLayer(hiddenLayer)
    if (!map.hasLayer(selectedLayer)) map.addLayer(selectedLayer)
  }, [baseLayer])

  useEffect(() => {
    const map = mapRef.current
    const roadsLayer = roadsLayerRef.current
    if (!map || !roadsLayer) return
    const shouldShow = baseLayer === 'satellite' ? roadsVisible : true
    if (shouldShow && !map.hasLayer(roadsLayer)) map.addLayer(roadsLayer)
    if (!shouldShow && map.hasLayer(roadsLayer)) map.removeLayer(roadsLayer)
  }, [baseLayer, roadsVisible])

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

    let routeLine
    if (route?.coordinates?.length > 1) {
      routeLine = L.polyline(route.coordinates.map(([longitude, latitude]) => [latitude, longitude]), {
        color: '#e11d48',
        weight: 5,
        opacity: 0.9
      }).addTo(layers)
      const [longitude, latitude] = route.coordinates[0]
      L.circleMarker([latitude, longitude], {
        radius: 8,
        color: '#ffffff',
        weight: 3,
        fillColor: '#16a34a',
        fillOpacity: 1
      }).bindPopup(t('Boshlanish nuqtasi')).addTo(layers)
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
    const focusMapOn = (target, zoom) => {
      const projected = map.project(target, zoom)
      projected.x -= focusOffset
      projected.y += focusOffsetY
      map.flyTo(map.unproject(projected, zoom), zoom, { duration: 0.6 })
    }
    if (routeLine) {
      map.fitBounds(routeLine.getBounds(), {
        paddingTopLeft: [40 + focusOffset, 40],
        paddingBottomRight: [40, 40 + focusOffsetY],
        maxZoom: 16
      })
    } else if (selectedCenter) {
      const target = L.latLng(selectedCenter.latitude, selectedCenter.longitude)
      focusMapOn(target, Math.max(map.getZoom(), 16))
    } else if (location) {
      const target = L.latLng(Number(location.latitude), Number(location.longitude))
      focusMapOn(target, Math.max(map.getZoom(), 16))
    } else if (centers.length > 1) {
      map.fitBounds(centers.map((center) => [center.latitude, center.longitude]), {
        paddingTopLeft: [36 + focusOffset, 36],
        paddingBottomRight: [36, 36 + focusOffsetY],
        maxZoom: 13
      })
    } else if (centers.length === 1) {
      const target = L.latLng(centers[0].latitude, centers[0].longitude)
      focusMapOn(target, 16)
    }
  }, [centers, focusOffset, focusOffsetY, location?.latitude, location?.longitude, location?.label, onSelectCenter, route, selectedCenterId, t])

  const layerButtonClass = (active) => `map-layer-button rounded-xl px-3 py-2 text-[10px] font-extrabold shadow-sm transition ${active ? 'is-active bg-slate-900 text-white' : 'bg-white/95 text-slate-700 hover:bg-white'}`

  return (
    <div className={`relative h-full min-h-[300px] w-full ${className}`}>
      <div ref={containerRef} role="region" aria-label={t('O‘quv markazlari xaritasi')} className="absolute inset-0" />
      <div role="group" aria-label={t('Xarita turi')} className="map-layer-switcher absolute right-3 top-20 z-[1000] flex flex-wrap gap-1 rounded-2xl border-2 border-white/90 bg-white/90 p-1.5 shadow-lg backdrop-blur">
        <button type="button" aria-pressed={baseLayer === 'satellite'} onClick={() => setBaseLayer('satellite')} className={layerButtonClass(baseLayer === 'satellite')}>{t('Sun’iy yo‘ldosh')}</button>
        <button type="button" aria-pressed={baseLayer === 'streets'} onClick={() => setBaseLayer('streets')} className={layerButtonClass(baseLayer === 'streets')}>{t('Ko‘cha xaritasi')}</button>
        {baseLayer === 'satellite' && <button type="button" aria-pressed={roadsVisible} onClick={() => setRoadsVisible((visible) => !visible)} className={layerButtonClass(roadsVisible)}>{t('Yo‘llar')}</button>}
      </div>
    </div>
  )
}
