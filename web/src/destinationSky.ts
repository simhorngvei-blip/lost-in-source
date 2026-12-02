import type { Place } from './domain';

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';
// Known destinations use IANA zones, including DST. Unknown places retain the
// trip's explicitly configured zone; never guess civil time from longitude.
const zones: [RegExp, string][] = [
  [/tokyo|osaka|kyoto|japan/i, 'Asia/Tokyo'], [/seoul|korea/i, 'Asia/Seoul'],
  [/hong kong/i, 'Asia/Hong_Kong'], [/taipei|taiwan/i, 'Asia/Taipei'],
  [/shanghai|beijing/i, 'Asia/Shanghai'], [/singapore/i, 'Asia/Singapore'],
  [/kuala lumpur|malaysia/i, 'Asia/Kuala_Lumpur'], [/bali/i, 'Asia/Makassar'],
  [/cairo|giza|luxor|egypt/i, 'Africa/Cairo'], [/dubai/i, 'Asia/Dubai'],
  [/marrake|morocco/i, 'Africa/Casablanca'], [/new york/i, 'America/New_York'],
  [/london/i, 'Europe/London'], [/paris/i, 'Europe/Paris'], [/rome/i, 'Europe/Rome'],
  [/zurich|switzerland|swiss/i, 'Europe/Zurich'], [/oslo|norway/i, 'Europe/Oslo'],
  [/iceland/i, 'Atlantic/Reykjavik'], [/sydney/i, 'Australia/Sydney'],
  [/queenstown|new zealand/i, 'Pacific/Auckland'], [/cape town|johannesburg|south africa/i, 'Africa/Johannesburg'],
];
export function destinationZone(place: Place, configured?: string) {
  const known = zones.find(([test]) => test.test(`${place.name} ${place.country}`))?.[1];
  const zone = known || configured;
  if (!zone) return undefined;
  try { new Intl.DateTimeFormat('en', {timeZone: zone}).format(); return zone; } catch { return undefined; }
}

export function skyAt(place: Place, now = new Date(), configuredZone?: string) {
  const zone = destinationZone(place, configuredZone);
  const valid = Number.isFinite(place.lat) && Number.isFinite(place.lon) && Math.abs(place.lat!) <= 90 && Math.abs(place.lon!) <= 180;
  let elevation: number | null = null, rising = true;
  if (valid) {
    // NOAA fractional-year approximation, UTC coordinates. No network, location
    // permission, weather API or traveller-device time zone is involved.
    // https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF
    const year = now.getUTCFullYear();
    const day = (Date.UTC(year, now.getUTCMonth(), now.getUTCDate()) - Date.UTC(year, 0, 1)) / 86400000;
    const days = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
    const hours = now.getUTCHours() + now.getUTCMinutes() / 60;
    const g = 2 * Math.PI / days * (day + (hours - 12) / 24);
    const equation = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2*g) - .040849 * Math.sin(2*g));
    const declination = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2*g) + .000907 * Math.sin(2*g) - .002697 * Math.cos(3*g) + .00148 * Math.sin(3*g);
    const solarMinutes = ((hours * 60 + equation + 4 * place.lon!) % 1440 + 1440) % 1440;
    const angle = (solarMinutes / 4 - 180) * Math.PI / 180, lat = place.lat! * Math.PI / 180;
    elevation = Math.asin(Math.max(-1, Math.min(1, Math.sin(lat)*Math.sin(declination) + Math.cos(lat)*Math.cos(declination)*Math.cos(angle)))) * 180 / Math.PI;
    rising = solarMinutes < 720;
  }
  const phase: DayPhase = elevation === null ? 'day' : elevation > 6 ? 'day' : elevation < -6 ? 'night' : rising ? 'dawn' : 'dusk';
  const time = zone ? new Intl.DateTimeFormat('en-GB', {timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(now) : null;
  return {phase, elevation, zone, time, available: valid};
}
