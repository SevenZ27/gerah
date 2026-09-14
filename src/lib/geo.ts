const R = 6371

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

export function nearestCity<T extends { lat: number; lon: number }>(lat: number, lon: number, cities: T[]): { city: T; km: number } {
  let best = cities[0]
  let bestKm = Infinity
  for (const c of cities) {
    const km = haversineKm(lat, lon, c.lat, c.lon)
    if (km < bestKm) {
      best = c
      bestKm = km
    }
  }
  return { city: best, km: bestKm }
}
