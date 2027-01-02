function groupHue(group) {
  const key = String(group.id || group.name || '')
  let hash = 0
  for (const character of key) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return hash % 360
}

function hslHex(hue, saturation, lightness) {
  const normalizedHue = ((hue % 360) + 360) % 360
  const s = saturation / 100
  const l = lightness / 100
  const chroma = (1 - Math.abs(2 * l - 1)) * s
  const x = chroma * (1 - Math.abs((normalizedHue / 60) % 2 - 1))
  const segment = Math.floor(normalizedHue / 60)
  const rgb = segment === 0 ? [chroma, x, 0]
    : segment === 1 ? [x, chroma, 0]
      : segment === 2 ? [0, chroma, x]
        : segment === 3 ? [0, x, chroma]
          : segment === 4 ? [x, 0, chroma]
            : [chroma, 0, x]
  const match = l - chroma / 2
  return `#${rgb.map((value) => Math.round((value + match) * 255).toString(16).padStart(2, '0')).join('')}`
}

function groupColor(hue) {
  return {
    bg: hslHex(hue, 48, 84),
    border: hslHex(hue, 62, 48),
    text: '#17212b',
    accent: hslHex(hue, 64, 42),
    hover: hslHex(hue, 50, 78)
  }
}

export function scheduleGroupColor(group) {
  return groupColor(groupHue(group))
}

export function buildScheduleGroupColors(groups) {
  const assigned = new Map()
  const assignedHues = []
  const minimumHueGap = Math.min(18, 270 / Math.max(groups.length, 1))
  for (const group of [...groups].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
    let hue = groupHue(group)
    let attempts = 0
    while (
      attempts < 360 &&
      assignedHues.some((existingHue) => {
        const distance = Math.abs(existingHue - hue)
        return Math.min(distance, 360 - distance) < minimumHueGap
      })
    ) {
      hue = (hue + 137.508) % 360
      attempts += 1
    }
    assignedHues.push(hue)
    assigned.set(group.id, groupColor(hue))
  }
  return assigned
}
