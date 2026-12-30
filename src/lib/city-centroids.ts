/**
 * City-level approximate centroid coordinates ONLY.
 * SAKSI·19 never stores or exposes exact street/GPS coordinates.
 * Coordinates are [longitude, latitude] for MapLibre GL and projection math.
 */
const CITY_CENTROIDS: Record<string, [number, number]> = {
  // Indonesia
  'bandung, indonesia': [107.6191, -6.9175],
  'jakarta, indonesia': [106.8456, -6.2088],
  'yogyakarta, indonesia': [110.3695, -7.7956],
  'surabaya, indonesia': [112.7521, -7.2575],
  'medan, indonesia': [98.6722, 3.5952],
  'makassar, indonesia': [119.4327, -5.1477],
  'denpasar, indonesia': [115.2126, -8.6705],
  'semarang, indonesia': [110.4203, -6.9667],
  'palembang, indonesia': [104.7754, -2.9761],
  // Southeast Asia
  'singapore, singapore': [103.8198, 1.3521],
  'kuala lumpur, malaysia': [101.6869, 3.139],
  'manila, philippines': [120.9842, 14.5995],
  'cebu city, philippines': [123.8854, 10.3157],
  'cebu, philippines': [123.8854, 10.3157],
  'ho chi minh city, vietnam': [106.6297, 10.8231],
  'da nang, vietnam': [108.2022, 16.0544],
  'hanoi, vietnam': [105.8342, 21.0278],
  'bangkok, thailand': [100.5018, 13.7563],
  // East & South Asia
  'seoul, south korea': [126.978, 37.5665],
  'tokyo, japan': [139.6917, 35.6895],
  'taipei, taiwan': [121.5654, 25.033],
  'new delhi, india': [77.209, 28.6139],
  'mumbai, india': [72.8777, 19.076],
  'bengaluru, india': [77.5946, 12.9716],
  // Africa & Middle East
  'lagos, nigeria': [3.3792, 6.5244],
  'enugu, nigeria': [7.5139, 6.4584],
  'nairobi, kenya': [36.8219, -1.2921],
  'cairo, egypt': [31.2357, 30.0444],
  'dubai, united arab emirates': [55.2708, 25.2048],
  // Europe
  'london, united kingdom': [-0.1276, 51.5072],
  'berlin, germany': [13.405, 52.52],
  'paris, france': [2.3522, 48.8566],
  'amsterdam, netherlands': [4.9041, 52.3676],
  'madrid, spain': [-3.7038, 40.4168],
  // Americas
  'san francisco, united states': [-122.4194, 37.7749],
  'new york, united states': [-74.006, 40.7128],
  'palo alto, united states': [-122.143, 37.4419],
  'toronto, canada': [-79.3832, 43.6532],
  'sao paulo, brazil': [-46.6333, -23.5505],
  'cusco, peru': [-71.9675, -13.5319],
  'mexico city, mexico': [-99.1332, 19.4326],
  'sydney, australia': [151.2093, -33.8688],
};

const COUNTRY_FALLBACK: Record<string, [number, number]> = {
  indonesia: [113.9213, -0.7893],
  philippines: [121.774, 12.8797],
  vietnam: [108.2772, 14.0583],
  malaysia: [101.9758, 4.2105],
  singapore: [103.8198, 1.3521],
  thailand: [100.9925, 15.87],
  'south korea': [127.7669, 35.9078],
  japan: [138.2529, 36.2048],
  india: [78.9629, 20.5937],
  nigeria: [8.6753, 9.082],
  kenya: [37.9062, -0.0236],
  egypt: [30.8025, 26.8206],
  germany: [10.4515, 51.1657],
  'united kingdom': [-3.436, 55.3781],
  france: [2.2137, 46.2276],
  'united states': [-95.7129, 37.0902],
  canada: [-106.3468, 56.1304],
  brazil: [-51.9253, -14.235],
  peru: [-75.0152, -9.19],
  australia: [133.7751, -25.2744],
};

export function resolveCityCentroid(
  city: string,
  country: string,
): [number, number] | null {
  const key = `${city.trim().toLowerCase()}, ${country.trim().toLowerCase()}`;
  if (CITY_CENTROIDS[key]) return CITY_CENTROIDS[key];
  const countryKey = country.trim().toLowerCase();
  if (COUNTRY_FALLBACK[countryKey]) return COUNTRY_FALLBACK[countryKey];
  return null;
}
