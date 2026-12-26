import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const SCREENS = [[360, 640], [390, 844], [820, 1180], [844, 390], [1024, 768], [1280, 640], [1440, 900], [1920, 950], [2560, 1300]];
const MONDAY_NOON = new Date('2026-12-28T12:00:00-03:00');

/** A forecast from Monday 28 December in which only Wednesday is wet. */
function forecast() {
  const time = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, 11, 28 + i)).toISOString().slice(0, 10));
  return {
    daily: {
      time,
      sunshine_duration: time.map((_, i) => (i === 2 ? 0 : 50400)),
      sunset: time.map((day) => `${day}T20:10`),
      precipitation_probability_max: time.map((_, i) => (i === 2 ? 95 : 0)),
    },
  };
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MONDAY_NOON);
  await page.route('**/api.open-meteo.com/**', (route) => route.fulfill({ json: forecast() }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const step = (page, amount) => page.locator(`[data-step="${amount}"]`);

test('la portada dice qué hace Broche y lleva al pedido', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Lavamos tu ropa y la secamos al sol/);
  await expect(page.locator('.first .cta')).toHaveAttribute('href', '#pedido');
});

test('sumar bolsas cambia el precio y no mueve los botones', async ({ page }) => {
  await page.goto('./');
  await step(page, 1).scrollIntoViewIfNeeded();
  const before = await step(page, 1).boundingBox();
  for (const total of ['$19.000', '$28.500', '$38.000', '$38.000']) {
    // The button is aria-disabled at the last bag, and pressing it then has to do nothing.
    await step(page, 1).click({ force: true });
    await expect(page.locator('.count strong')).toHaveText(total);
    expect(await step(page, 1).boundingBox()).toEqual(before);
  }
});

test('el día de lluvia no cuelga ropa', async ({ page }) => {
  await page.goto('./');
  const wednesday = page.locator('.day').nth(2);
  await expect(wednesday).toContainText('Llueve');
  await expect(wednesday.locator('.peg')).toHaveCount(2);
  await expect(page.locator('.day').nth(1).locator('.peg')).toHaveCount(0);
});

test('el pedido junta barrio, día y bolsas, y avisa que no se envía', async ({ page }) => {
  await page.goto('./');
  await step(page, 1).click();
  await page.locator('.names').getByText('Fisherton').click();
  await page.locator('.day').nth(3).click();
  await expect(page.getByRole('combobox', { name: 'Barrio' })).toHaveValue('Fisherton');
  await page.locator('.order-form .cta').click();
  await expect(page.getByRole('alert')).toHaveText('Falta la calle con el número.');
  await page.getByLabel('Calle y número').fill('Salta 2140');
  await page.getByLabel('WhatsApp').fill('341 555 0142');
  await page.locator('.order-form .cta').click();
  await expect(page.locator('.done')).toContainText('El jueves pasamos.');
  await expect(page.locator('.done')).toContainText('Por Salta 2140, de 9 a 11. 2 bolsas, $19.000.');
  await expect(page.locator('.done')).toContainText('el pedido no se envió');
});

test('sin pronóstico se puede pedir igual', async ({ page }) => {
  await page.route('**/api.open-meteo.com/**', (route) => route.abort());
  await page.goto('./');
  await expect(page.locator('.result')).toHaveText(/^Pasamos hoy, de 18 a 20\./);
});

test('no hay fallas de accesibilidad', async ({ page }) => {
  await page.goto('./');
  await page.addScriptTag({ path: AXE });
  const { violations } = await page.evaluate(() => window.axe.run());
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target).join(' ')}`)).toEqual([]);
});

for (const [width, height] of SCREENS) {
  test(`entra en ${width} × ${height} y carga todo bajo /broche/`, async ({ page }) => {
    const broken = [];
    page.on('pageerror', (error) => broken.push(error.message));
    page.on('response', (response) => response.status() >= 400 && broken.push(response.url()));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width, height });
    await page.goto('/broche/');
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((done) => setTimeout(done, 60));
      }
    });
    expect(broken).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(await page.evaluate(() => [...document.images].filter((image) => !image.naturalWidth).map((image) => image.src))).toEqual([]);
    const cut = await page.evaluate(() => [...document.querySelectorAll('h1, h2, a, button, input, select')].filter((element) => {
      const { left, right, width: wide } = element.getBoundingClientRect();
      return wide > 0 && (left < 0 || right > innerWidth);
    }).map((element) => element.outerHTML.slice(0, 80)));
    expect(cut).toEqual([]);
    const covered = await page.evaluate(() => {
      const socks = document.querySelector('.pair img').getBoundingClientRect();
      return [...document.querySelectorAll('.end a, .end h2')].filter((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return left < socks.right && right > socks.left && top < socks.bottom && bottom > socks.top;
      }).map((element) => element.textContent);
    });
    expect(covered).toEqual([]);
  });
}
