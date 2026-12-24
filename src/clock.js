// Works out what time it is where the card lives, and whether the sun is up.
const DAY_STARTS = 7
const DAY_ENDS = 19

export const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export function isZone(zone) {
  try {
    return Boolean(zone) && Boolean(new Intl.DateTimeFormat('en', { timeZone: zone }))
  } catch {
    return false
  }
}

export const cityName = (zone) => zone.split('/').slice(1).reverse().join(', ').replaceAll('_', ' ') || zone

export function zonesByRegion() {
  const regions = new Map([['Other', ['UTC']]])
  for (const zone of Intl.supportedValuesOf?.('timeZone') ?? [localZone]) {
    if (zone === 'UTC') continue
    const region = zone.includes('/') ? zone.split('/')[0] : 'Other'
    if (!regions.has(region)) regions.set(region, [])
    regions.get(region).push(zone)
  }
  return [...regions].sort(([a], [b]) => (a === 'Other') - (b === 'Other') || a.localeCompare(b))
}

export function readClock(zone, now = new Date()) {
  const timeZone = zone || localZone
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' })
      .formatToParts(now)
      .map((p) => [p.type, Number(p.value)]),
  )
  const daysLeft = Math.round((Date.UTC(parts.year, 11, 25) - Date.UTC(parts.year, parts.month - 1, parts.day)) / 864e5)
  let note = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  if (daysLeft === 0) note = 'Christmas Day'
  else if (daysLeft === 1) note = 'Christmas Eve'
  else if (daysLeft > 1 && daysLeft < 25) note = `${daysLeft} days to Christmas`
  return {
    isDay: parts.hour >= DAY_STARTS && parts.hour < DAY_ENDS,
    time: new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(now),
    city: cityName(timeZone),
    note,
  }
}
