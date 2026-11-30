export function googleMapsSearchUrl(name: string, city: string): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(`${name} ${city}`)}`;
}
