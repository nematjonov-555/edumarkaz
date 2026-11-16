import { useEffect, useState } from 'react'
import { apiBlob } from '../lib/api.js'
import { initials } from '../lib/format.js'

export default function ProfileAvatar({ photo, name, className = 'h-10 w-10', fallbackClassName = 'bg-blue-50 text-electric', publicPhoto = false }) {
  const [imageUrl, setImageUrl] = useState('')

  useEffect(() => {
    let active = true
    let objectUrl = ''
    if (!photo) {
      setImageUrl('')
      return undefined
    }
    const path = publicPhoto
      ? `/public/reviews/photos/${encodeURIComponent(photo)}`
      : `/company/profile/photos/${encodeURIComponent(photo)}`
    apiBlob(path)
      .then((blob) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setImageUrl(objectUrl)
      })
      .catch(() => {
        if (active) setImageUrl('')
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [photo, publicPhoto])

  if (imageUrl) return <img src={imageUrl} alt={`${name || 'Foydalanuvchi'} profili`} className={`${className} shrink-0 rounded-full object-cover`} />
  return (
    <span className={`grid ${className} shrink-0 place-items-center rounded-full text-xs font-extrabold ${fallbackClassName}`} aria-label={name || 'Foydalanuvchi'}>
      {initials(name)}
    </span>
  )
}
