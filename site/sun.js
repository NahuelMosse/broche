// The sky over Rosario for the next days, and what it means for a bag of clothes.
const PLACE = 'latitude=-32.95&longitude=-60.65&timezone=America%2FArgentina%2FBuenos_Aires&forecast_days=10';
const SKY = `https://api.open-meteo.com/v1/forecast?daily=sunshine_duration,sunset,precipitation_probability_max&${PLACE}`;
const DRY = { mostRain: 60, leastSun: 4 };

const inRosario = (options) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', ...options }).format();
export const today = () => inRosario({ year: 'numeric', month: '2-digit', day: '2-digit' });
export const hourNow = () => Number(inRosario({ hour: '2-digit', hourCycle: 'h23' }));
export const plusDays = (date, days) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);
export const isSunday = (date) => new Date(date).getUTCDay() === 0;
export const dayName = (date) => new Intl.DateTimeFormat('es-AR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(date));

export async function loadSky() {
  const { daily } = await (await fetch(SKY, { signal: AbortSignal.timeout(6000) })).json();
  return new Map(daily.time.map((date, i) => {
    const sun = Math.round(daily.sunshine_duration[i] / 3600);
    const dry = daily.precipitation_probability_max[i] < DRY.mostRain && sun >= DRY.leastSun;
    return [date, { sun, dry, sunset: daily.sunset[i].slice(11) }];
  }));
}

// It dries on the first dry day after the pickup and comes back the day after, never on a Sunday.
export function planOf(pickup, sky) {
  let dries = plusDays(pickup, 1);
  while (sky?.get(dries)?.dry === false) dries = plusDays(dries, 1);
  let back = plusDays(dries, 1);
  if (isSunday(back)) back = plusDays(back, 1);
  return { dries, back };
}
