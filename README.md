# Broche

Landing de Broche, una lavandería a domicilio **ficticia** de Rosario que seca la ropa al sol. La página lleva a pedir el retiro: elegís cuántas bolsas, tu barrio y el día.

Publicada en https://nahuelmosse.github.io/broche/.

Es HTML, CSS y JavaScript sin build, en `site/`. Todas las rutas son relativas, así que funciona bajo el subpath de GitHub Pages.

## Qué es real y qué no

- La lavandería, los precios, las zonas y los horarios son inventados. El formulario no manda nada, y lo dice.
- Las fotos están generadas con IA. Las personas que aparecen no existen.
- El pronóstico de la semana es el de Rosario, y sale de [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Si no responde, se puede pedir igual.

Las tipografías son Sansita y Asap, con licencia SIL Open Font License (`site/assets/*-OFL.txt`).

## Tests

```sh
npm install
npx playwright install chromium
npx playwright test
```

Levantan la página con `apps/e2e/serve.mjs`, en la raíz y bajo `/broche/`. Con `APP_URL` corren contra otra dirección.
