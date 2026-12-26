// The brand hangs in the same wind as the laundry: the letters by their tops, the sock from the peg.
const TIP = [196.5, 85];
const WORD_HEIGHT = 486;

const words = [...document.querySelectorAll('.word')].map((path) => {
  const parts = path.getAttribute('d').split(/(-?\d+ -?\d+)/);
  return { path, parts: parts.map((part, i) => (i % 2 ? part.split(' ').map(Number) : part)) };
});
const socks = document.querySelectorAll('.sock');

export function blowBrand(time, wind) {
  for (const { path, parts } of words) {
    path.setAttribute('d', parts.map((part) => {
      if (typeof part === 'string') return part;
      const [x, y] = part;
      const hang = Math.max(0, y / WORD_HEIGHT) ** 2;
      const push = (6 + 17 * Math.sin(time * 1.9 - x * 0.0028) + 6 * Math.sin(time * 3.1 - x * 0.005)) * hang * wind;
      return `${(x + push).toFixed(1)} ${y}`;
    }).join(''));
  }
  const angle = -(2 + 5 * Math.sin(time * 1.7) + 2 * Math.sin(time * 2.9)) * Math.min(wind, 2);
  for (const sock of socks) sock.setAttribute('transform', `rotate(${angle.toFixed(2)} ${TIP.join(' ')})`);
}
