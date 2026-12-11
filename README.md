# Arándanos HP

Panel de cosecha de arándanos: kilos por día, por trabajador y por especie, con
los datos de [cosecha.frutoslaaguada.cl](https://cosecha.frutoslaaguada.cl/index.php).

https://brunosilva9.github.io/blueberrywatery/

## Cómo funciona

El sitio de origen no manda headers CORS y solo responde a `POST`, así que el
navegador no puede consultarlo directo: la petición sale, el sitio responde, y el
navegador descarta la respuesta por falta de `Access-Control-Allow-Origin`. De ahí
el proxy.

```
navegador  --1 petición-->  blueberry-proxy  --N POST espaciados-->  cosecha.frutoslaaguada.cl
           <----JSON------                   <----HTML-------------
```

[brunosilva9/blueberry-proxy](https://github.com/brunosilva9/blueberry-proxy)
consulta RUT por RUT con 600 ms entre medio, parsea el HTML y devuelve JSON ya
normalizado, con la fecha en ISO. La app pide todo de una en
`GET /cosecha?ruts=a,b,c`.

El espaciado vive en el proxy a propósito: desde el navegador no hay forma real
de controlar el ritmo contra el sitio de origen.

## Pocas peticiones

Tres capas, de la más barata a la más cara:

1. **localStorage** (`src/lib/cache.js`): 10 minutos por combinación de RUTs.
   Recargar la página dentro de ese rato no sale a la red. Si el cache venció, se
   muestran los datos viejos mientras se revalida, atenuados, sin salto de
   layout.
2. **Deduplicación en vuelo** (`src/lib/useCosecha.js`): dos peticiones iguales
   comparten una sola promesa. Es lo que evita que `StrictMode`, que corre cada
   efecto dos veces en desarrollo, duplique la primera carga.
3. **Cache del proxy**: otros 10 minutos en memoria, compartidos entre todos los
   visitantes, más `Cache-Control: max-age=60`.

Salir a la red solo pasa si el cache venció o si se aprieta Actualizar.

## Diseño del panel

Colores, formas y especificaciones de marca salen de la guía de visualización de
datos, no del gusto: una sola serie en el azul secuencial (`#257de0` en claro,
`#338ced` en oscuro, ambos validados contra sus superficies), barras de 24 px
como máximo con la punta redondeada y la base cuadrada, grilla capilar sólida,
rótulo directo solo en el máximo y una tabla con los mismos datos para que nada
dependa del hover. Modo oscuro incluido.

La geometría del gráfico vive aparte, en `src/lib/chartLayout.js`, para poder
verificar por test que los rótulos no se pisan y que las barras no desbordan en
ningún ancho.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173/blueberrywatery/
npm test         # 29 tests, sin dependencias: node --test
npm run build
```

El proxy acepta cualquier origen `localhost`, así que `npm run dev` anda sin
configuración. Para apuntar a otro proxy, copia `.env.example` a `.env` y ajusta
`VITE_API_BASE`.

## Deploy

```bash
npm run deploy   # vite build + gh-pages sobre dist/
```
