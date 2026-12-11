# Arandanos HP

Consulta de cosecha de arandanos. Agrupa los kilos por dia y por trabajador
a partir de los datos de [cosecha.frutoslaaguada.cl](https://cosecha.frutoslaaguada.cl/index.php).

https://brunosilva9.github.io/blueberrywatery/

## Como funciona

El sitio de origen no manda headers CORS y solo responde a `POST`, asi que el
navegador no puede consultarlo directamente: la peticion sale, el sitio
responde, y el navegador descarta la respuesta por falta de
`Access-Control-Allow-Origin`. Por eso hay un proxy en medio.

```
navegador  --1 peticion-->  blueberry-proxy  --N POST espaciados-->  cosecha.frutoslaaguada.cl
           <----JSON------                   <----HTML-------------
```

El proxy ([brunosilva9/blueberry-proxy](https://github.com/brunosilva9/blueberry-proxy))
hace el POST por RUT de forma secuencial con 600 ms entre medio, parsea el HTML
con cheerio, cachea 10 minutos y devuelve JSON ya normalizado (incluye la fecha
en formato ISO). La app hace una sola peticion a `GET /cosecha?ruts=a,b,c`.

Es importante que el espaciado viva en el proxy y no en el navegador: desde el
cliente no hay forma real de controlar el ritmo contra el sitio de origen.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173/blueberrywatery/
```

El proxy acepta cualquier origen `localhost`, asi que `npm run dev` funciona sin
configuracion extra. Para apuntar a otro proxy, copia `.env.example` a `.env` y
ajusta `VITE_API_BASE`.

## Deploy

```bash
npm run deploy   # build con Vite + gh-pages sobre dist/
```
