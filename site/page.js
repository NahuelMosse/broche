import { blowBrand } from './brand.js';
import { dayName, hourNow, isSunday, loadSky, planOf, plusDays, today } from './sun.js';
import { startTrip } from './trip.js';

const PRICE = 9500;
const MOST_BAGS = 4;
// Each garment with the height, in its own picture, where the cloth folds over the rope.
const GARMENTS = [['camisa', 12], ['remera', 12], ['jardinero', 18], ['repasador', 13], ['vestido', 12], ['bermuda', 16], ['medias', 19]];
const find = (selector) => document.querySelector(selector);
const money = (amount) => `$${amount.toLocaleString('es-AR')}`;
const upper = (text) => text[0].toUpperCase() + text.slice(1);
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const form = find('.order-form');
const order = { bags: 1, zone: 'Centro', hours: '18 a 20', day: null, sky: null };

const lastHour = () => Number(order.hours.split(' a ')[1]);
const canPickUp = (date) => !isSunday(date) && (date !== today() || hourNow() < lastHour() - 1);
const plural = (count) => (count === 1 ? '1 bolsa' : `${count} bolsas`);

function whenIs(date) {
  if (date === today()) return 'hoy';
  return date === plusDays(today(), 1) ? 'mañana' : `el ${dayName(date)}`;
}

function firstPickup() {
  let date = today();
  while (!canPickUp(date)) date = plusDays(date, 1);
  return date;
}

function showBags() {
  document.querySelectorAll('.bags img').forEach((bag, i) => bag.classList.toggle('away', i >= order.bags));
  find('.bags').style.setProperty('--bags', order.bags);
  find('.count strong').textContent = money(order.bags * PRICE);
  find('.count output span').textContent = plural(order.bags);
  find('[data-step="-1"]').setAttribute('aria-disabled', order.bags === 1);
  find('[data-step="1"]').setAttribute('aria-disabled', order.bags === MOST_BAGS);
}

function skyOver(date) {
  const sky = order.sky?.get(date);
  if (isSunday(date)) return 'Cerrado';
  if (!sky) return '';
  return sky.dry ? `${sky.sun} h sol` : 'Llueve';
}

// How low the rope hangs at a day, of `days` that share it.
const sagAt = (i, days) => (1 - (((i + 0.5) / days) * 2 - 1) ** 2).toFixed(3);

// On a day of rain nothing hangs: only the pegs stay on the line.
function hang(date, i) {
  if (order.sky?.get(date)?.dry === false) return '<img class="peg" src="assets/broche-suelto.webp" alt=""><img class="peg" src="assets/broche-suelto.webp" alt="">';
  const [name, fold] = GARMENTS[i];
  return `<img src="assets/prenda-${name}.webp" style="--fold:${fold}%" alt="">`;
}

function drawWeek() {
  find('.line').innerHTML = Array.from({ length: 7 }, (_, i) => {
    const date = plusDays(today(), i);
    return `<label class="day" data-date="${date}" style="--i:${i};--sag:${sagAt(i, 7)};--sag-short:${sagAt(i % 4, 4)}">
      <input type="radio" name="day" value="${date}" ${canPickUp(date) ? '' : 'disabled'}>${hang(date, i)}
      <span><b>${upper(dayName(date)).slice(0, 3)} ${Number(date.slice(8))}</b><small>${skyOver(date)}</small></span></label>`;
  }).join('');
}

function showPlan() {
  if (!order.day || !canPickUp(order.day)) order.day = firstPickup();
  const { dries, back } = planOf(order.day, order.sky);
  const label = (date) => `${upper(whenIs(date).replace('el ', ''))}, de ${order.hours}`;
  document.querySelectorAll('.day').forEach((day) => {
    day.classList.toggle('back', day.dataset.date === back);
    day.querySelector('input').checked = day.dataset.date === order.day;
  });
  const sun = order.sky?.get(dries)?.sun;
  find('.result').textContent = `Pasamos ${whenIs(order.day)}, de ${order.hours}. Se seca ${whenIs(dries)}${sun ? `, con ${sun} horas de sol,` : ''} y vuelve ${whenIs(back)}.`;
  form.querySelector('.cta span span').textContent = label(order.day);
  find('.first .cta span span').textContent = label(firstPickup());
  find('.when').textContent = `Por ${order.zone} pasamos de lunes a sábado, de ${order.hours}.`;
}

function showToday() {
  const sky = order.sky.get(today());
  const next = [...order.sky].find(([date, { dry }]) => date > today() && dry);
  if (sky.dry && hourNow() < Number(sky.sunset.slice(0, 2))) find('.today').textContent = `Hoy hay sol hasta las ${sky.sunset}: es día de colgar.`;
  else if (next) find('.today').textContent = `${sky.dry ? '' : 'Hoy llueve. '}${upper(whenIs(next[0]))} hay ${next[1].sun} horas de sol.`;
}

function chooseZone(zone) {
  const option = find(`.names [value="${zone}"]`);
  option.checked = true;
  form.elements.zone.value = zone;
  Object.assign(order, { zone, hours: option.dataset.hours });
  drawWeek();
  showPlan();
}

function sendOrder(event) {
  event.preventDefault();
  const { street, phone } = form.elements;
  const checks = [
    [street, /\S+\s+\d+/.test(street.value), 'Falta la calle con el número.'],
    [phone, phone.value.replace(/\D/g, '').length >= 7, 'Falta un teléfono para avisarte que llegamos.'],
  ];
  for (const [field, right] of checks) field.setAttribute('aria-invalid', !right);
  const wrong = checks.find(([, right]) => !right);
  find('.wrong').textContent = wrong ? wrong[2] : '';
  if (wrong) return wrong[0].focus();
  const { back } = planOf(order.day, order.sky);
  find('.done strong').textContent = `${upper(whenIs(order.day))} pasamos.`;
  find('.done p').textContent = `Por ${street.value}, de ${order.hours}. ${plural(order.bags)}, ${money(order.bags * PRICE)}. Vuelve ${whenIs(back)}. Es una página de muestra: el pedido no se envió.`;
  showDone(true);
}

function showDone(done) {
  form.hidden = done;
  find('.done').hidden = !done;
  (done ? find('.done button') : form.elements.street).focus({ preventScroll: true });
}

for (const button of document.querySelectorAll('[data-step]')) {
  button.addEventListener('click', () => {
    order.bags = Math.min(MOST_BAGS, Math.max(1, order.bags + Number(button.dataset.step)));
    showBags();
  });
}
form.elements.zone.innerHTML = [...document.querySelectorAll('.names input')].map(({ value }) => `<option>${value}</option>`).join('');
find('.names').addEventListener('change', (event) => chooseZone(event.target.value));
form.elements.zone.addEventListener('change', (event) => chooseZone(event.target.value));
find('.line').addEventListener('change', (event) => {
  order.day = event.target.value;
  showPlan();
});
form.addEventListener('submit', sendOrder);
find('.done button').addEventListener('click', () => showDone(false));

showBags();
chooseZone('Centro');
loadSky().then((sky) => {
  order.sky = sky;
  drawWeek();
  showPlan();
  showToday();
}, () => {});

if (!still) {
  startTrip(find('.trip'));
  let seen = false;
  const blow = (now) => {
    if (!seen) return;
    blowBrand(now / 1000, 1.4);
    requestAnimationFrame(blow);
  };
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !seen) requestAnimationFrame(blow);
    seen = entry.isIntersecting;
  }).observe(find('.end'));
}
