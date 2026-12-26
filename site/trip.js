// The 48 hours of a bag: the scroll runs the clock, and a sheet on the line hides each change of place.
const PASSES = [[0.2, 0.44], [0.58, 0.82]];
const within = (value, from, to) => Math.min(1, Math.max(0, (value - from) / (to - from)));

export function startTrip(trip) {
  const moments = [...trip.querySelectorAll('.moment')];
  const sheet = trip.querySelector('.sheet');
  const hours = trip.querySelector('.hours b');
  let near = false;
  trip.classList.add('moves');
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !near) requestAnimationFrame(frame);
    near = entry.isIntersecting;
  }).observe(trip);

  function frame(now) {
    if (!near) return;
    requestAnimationFrame(frame);
    const { top, height } = trip.getBoundingClientRect();
    const seen = within(-top, 0, height - window.innerHeight);
    const place = PASSES.filter(([from, to]) => seen >= (from + to) / 2).length;
    moments.forEach((moment, i) => moment.classList.toggle('seen', i === place));
    hours.textContent = Math.round(within(seen, 0.08, 0.9) * 48);
    const crossed = within(seen, ...PASSES[seen < 0.5 ? 0 : 1]);
    const x = window.innerWidth - crossed * (window.innerWidth + sheet.offsetWidth);
    sheet.style.transform = `translateX(${x}px) skewX(${1.4 * Math.sin(now / 700) + 0.6 * Math.sin(now / 310)}deg)`;
    sheet.style.visibility = crossed > 0 && crossed < 1 ? 'visible' : 'hidden';
  }
}
