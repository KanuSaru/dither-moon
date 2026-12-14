# dither-moon

[![npm](https://img.shields.io/npm/v/dither-moon)](https://www.npmjs.com/package/dither-moon) [![tests](https://github.com/KanuSaru/dither-moon/actions/workflows/tests.yml/badge.svg)](https://github.com/KanuSaru/dither-moon/actions/workflows/tests.yml)

[English](README.md) · Español

Mira la Luna de esta noche: **[moon.erickdonado.com](https://moon.erickdonado.com/es/)**

La Luna en su fase real, ahora mismo, dibujada en pixel art de 1 bit con tramado (dithering).

- **Una etiqueta para cualquier página web**: `<dither-moon>`, un solo script, sin paso de compilación. Funciona en Neocities, Nekoweb, GitHub Pages o donde sea.
- **Un componente de React**: `<DitherMoon />`, solo en el cliente, funciona en Next.js.
- **Solo las cuentas de la fase**: `moonPhase()`, `nextFullMoon()`, `nextNewMoon()`, y `moonTimes()` para la salida y puesta de la Luna. Sin dependencias.

La superficie es el mapa de la Luna de la NASA, así que aparecen los mares y cráteres reales, y el relieve de los cráteres atrapa la luz a lo largo de la línea de sombra. La fase sale de las posiciones del Sol y la Luna, no de un mes promedio: las lunas nuevas y llenas caen a pocos minutos de las horas publicadas (ver `test/`).

## Cualquier página web

```html
<script src="https://cdn.jsdelivr.net/npm/dither-moon@2/dist/dither-moon.js"></script>

<dither-moon style="width: 240px; color: #e7e2d6"></dither-moon>
```

Dale tamaño con `width` en CSS; se mantiene cuadrada. Los píxeles toman el `color` CSS del elemento.

Ese script pesa 49 KB, y 33 KB son el mapa de la Luna de la NASA, incrustado para que nada se descargue de la NASA.

Agrega `info` para mostrar debajo la fase, cuánto está iluminada y la próxima luna llena:

```html
<dither-moon info lang="es" style="width: 200px"></dither-moon>
<!-- Gibosa menguante · 73% iluminada · Luna llena en 25 días -->

<dither-moon info style="width: 200px"></dither-moon>
<!-- Waning gibbous · 73% lit · Full moon in 25 days -->
```

Dale un lugar y también dice cuándo sale y se pone la Luna ahí hoy, en la zona horaria del visitante:

```html
<dither-moon info lang="es" latitude="4.71" longitude="-74.07"></dither-moon>
<!-- … · Se pone 6:31 · sale 18:46 -->
```

El texto usa la fuente y el color de la página, o los de la etiqueta: `<dither-moon info style="font-family: Georgia, serif">`. Sin `lang` sigue el idioma de la página (inglés o español). Dale estilo con `dither-moon::part(info) { … }`.

## React

```bash
npm install dither-moon
```

```jsx
import { DitherMoon } from "dither-moon/react";

<DitherMoon style={{ width: 240, color: "#e7e2d6" }} info lang="es" />
```

## Solo la fase

```js
import { moonPhase, nextFullMoon, nextNewMoon, nextPhase, moonTimes } from "dither-moon";

moonPhase();             // ahora
moonPhase("2026-12-24"); // cualquier fecha
// {
//   phaseName: "Waxing gibbous", phaseIndex: 3, waxing: true,
//   illumination: 0.83, cycle: 0.37, age: 10.9, phaseAngle: 48.2, distanceKm: 371204, date
// }

nextFullMoon();          // Date
nextNewMoon();           // Date
nextPhase(0.25);         // próximo cuarto creciente (0 nueva, 0.25 cuarto creciente, 0.5 llena, 0.75 cuarto menguante)
```

La salida y la puesta de la Luna en un día (de medianoche a medianoche en la zona horaria del dispositivo), con un par de minutos de diferencia con los almanaques como mucho. La latitud norte y la longitud este son positivas:

```js
moonTimes(new Date(), 4.71, -74.07);
// { rise: Date, set: Date, alwaysUp: false, alwaysDown: false }
```

Una fecha escrita como `"2026-12-24"` es ese día donde está el dispositivo. Algunos días una de las dos no ocurre (`null`), y muy al norte o al sur la Luna puede quedarse arriba o abajo todo el día.

Para un texto propio, `moonInfo()` da las mismas líneas como texto, y con un lugar, también `times`:

```js
moonInfo(new Date(), "es");
// { phase: "Gibosa menguante", lit: "73% iluminada", next: "Luna llena en 25 días" }
moonInfo(new Date(), "es", { latitude: 4.71, longitude: -74.07 }).times;
// "Se pone 6:31 · sale 18:46"
```

`phaseIndex` va de 0 a 7 (luna nueva, luna creciente, cuarto creciente, gibosa creciente, luna llena, gibosa menguante, cuarto menguante, luna menguante), útil para traducir el nombre. `PHASE_NAMES` tiene los nombres en inglés.

## Opciones

Como atributos de la etiqueta (`pixel-size="4"`), props en React (`pixelSize={4}`) u opciones de `createMoon`.

| Opción | Por defecto | Qué hace |
| --- | --- | --- |
| `date` | ahora | El momento a mostrar. Sin ella, la Luna se mantiene al día. |
| `color` | `color` de CSS | Color de los píxeles. |
| `pixel-size` | `auto` | Píxeles de pantalla por píxel de luna. `auto` es 2 cuando es pequeña, si no 3. |
| `surface` | `nasa` | `nasa`, o tu propio mapa en JS (mira `mapSampler`). |
| `drift` | `sway` | `sway` la mece suavemente, como la libración real de la Luna, acelerada. `spin` la hace girar suavemente, una vuelta cada 18 segundos más o menos. `none` la deja quieta. |
| `speed` | `1` | Velocidad del movimiento. |
| `stars` | `1` | Densidad de estrellas. `0` para ninguna. |
| `fps` | `9` | Cuadros por segundo de `sway` y las estrellas. Bajo a propósito. `spin` sigue a la pantalla, como al arrastrar. |
| `seed` | `0` | Cambia de lugar las estrellas. |
| `relief` | `1` | Relieve de los cráteres en la línea de sombra. `0` para plana. |
| `hemisphere` | `north` | `south` la gira como se ve desde el hemisferio sur. |
| `motion` | `auto` | `auto` la deja quieta para quienes desactivan el movimiento. `always` o `never`. |
| `label` | fase y % iluminada | Descripción accesible, por ejemplo una traducción. |
| `interactive` | `true` | Arrastra (o usa las flechas) para girar la Luna y ver la cara oculta. `false` para desactivarlo. |
| `info` | apagado | Muestra debajo de la imagen la fase, el % iluminado y la próxima luna llena. |
| `lang` | idioma de la página (React: `en`) | Idioma del texto: `en` o `es`. |
| `latitude`, `longitude` | ninguno | Con `info`, también cuándo sale y se pone la Luna ahí hoy. |
| `settle` | `6` | Segundos después de soltarla antes de que vuelva despacio a la cara que mira a la Tierra. `0` la deja donde la dejaste. |

La animación se pausa cuando la Luna está fuera de la pantalla o la pestaña está oculta.

## JavaScript sin framework

```js
import { createMoon } from "dither-moon";

const moon = createMoon(document.querySelector("canvas"), { hemisphere: "south" });
moon.update({ date: new Date("2026-12-24") });
moon.phase;     // lo que se muestra
moon.destroy();
```

El canvas llena el ancho de su contenedor (o de `container`).

## Cómo se dibuja

Cada píxel dentro del disco es un punto en una esfera, iluminado desde la dirección del Sol para la fase actual con la reflectancia de Lommel–Seeliger (el modelo que se usa para la Luna: se mantiene igual de brillante hasta el borde, a diferencia de una bola mate), con el brillo del mapa de albedo de la NASA y la normal de la superficie inclinada según el mapa de elevación. El resultado se reduce a 1 bit con una matriz de Bayer de 4×4 (tramado ordenado). El canvas es pequeño y se agranda con `image-rendering: pixelated`.

El mapa de la NASA se simplifica antes de incrustarlo: se suaviza un poco y luego se empuja hacia dos tonos, para que las tierras altas salgan sólidas y los mares como un patrón de puntos parejo. A unos 100 píxeles de ancho, todo el detalle de los cráteres pequeños y sus rayos solo se vuelve ruido. Para volver a generar los mapas incrustados (por ejemplo desde otro mapa de la NASA):

```bash
python3 scripts/build-nasa-data.py lroc_color_poles_2k.jpg ldem_3_8bit.jpg
```

## Desde 1.x

La 2.0 dibuja solo la Luna de la NASA. En la etiqueta script, cambia `@1` por `@2`, y `dither-moon.lite.js` por `dither-moon.js`: la versión lite ya no existe. `surface="procedural"` ahora recibe el mapa de la NASA, y `seed` sigue cambiando de lugar las estrellas. `proceduralSampler` ya no se exporta, así que quita cualquier import suyo.

## Desarrollo

```bash
npm test         # precisión de las fases comparada con fechas de eclipses, y la etiqueta y el componente de React en una página de prueba
npm run build    # dist/dither-moon.js
```

Abre `demo/index.html` para verla, o la demo en vivo en [moon.erickdonado.com](https://moon.erickdonado.com/es/).

## Créditos

Mapas de la Luna: [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), Scientific Visualization Studio de la NASA (mosaico a color de LRO y elevación de LOLA), dominio público. Reducidos a escala de grises e incrustados (unos 33 KB), así que nada se descarga de la NASA mientras funciona.

Hecho por [Kanu](https://github.com/KanuSaru). Licencia MIT.
