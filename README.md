# Letterboxd to X

Publica en X las nuevas valoraciones de películas (RSS de Letterboxd) y de libros ([Hardcover.app](https://hardcover.app)), y los trofeos de platino de PlayStation, cada 15 minutos. El post de una valoración incluye el título, las estrellas, el texto de la reseña si existe y la portada.

Publica a través de la API del plan gratuito de [Buffer](https://buffer.com), que envía cada post a la cuenta de X conectada.

Si la reseña no cabe en los 280 caracteres de X, se recorta por palabras. Si Buffer rechaza la portada, el post se publica igualmente solo con texto para que la cola no se quede atascada. Las fuentes son independientes: si falla una, lo de las demás se publica igual.

## Letterboxd

El post lleva el título y el año, `🍿 Acabo de ver 'The Odyssey' (2026)`, seguidos de la reseña si la hay. Las estrellas no van en el texto, sino en la tarjeta; si el post sale sin tarjeta (no se pudo generar o Buffer la rechazó), se añaden debajo del título como antes. Para añadir el enlace al perfil, define `LETTERBOXD_PROFILE_URL` en el workflow.

Solo se publican las entradas del diario que llevan valoración: el RSS también incluye las listas del perfil (`letterboxd-list-*`) y las películas vistas sin puntuar, y esas se ignoran. El bot recuerda en `last-posted.json` la última entrada publicada y publica las que el RSS muestra por encima de ella.

### Tarjeta de la valoración

En lugar del póster suelto, el post de cada película lleva una tarjeta de 1080×1350 generada en el momento: el póster de TMDB sobre fondo carbón con el fondo de la película difuminado, el título y el año debajo, las estrellas doradas con la nota numérica (`4,5/5`) y la firma «DIARIO DE CINE». Se dibuja con [`@napi-rs/canvas`](https://github.com/Brooooooklyn/canvas) y las fuentes de `assets/fonts` (Playfair Display e Inter, licencia OFL).

Como Buffer solo admite imágenes por URL pública, el bot sube cada tarjeta a la rama `cards` de este repositorio (la crea la primera vez, sin historia común con `main`) y pasa su dirección de `raw.githubusercontent.com`. Usa el `GITHUB_TOKEN` del workflow, así que no hace falta ningún secreto nuevo, pero el repositorio tiene que ser público. Si la tarjeta no se puede generar o subir, o se ejecuta en local sin `GITHUB_TOKEN`, el post sale con el póster como antes.

Para revisar el diseño sin publicar nada:

```sh
npm install
npm run preview-card -- "Interstellar" 2014 4.5 <url-del-póster> [url-del-fondo] [salida.png]
```

## Hardcover

El post lleva el título y el autor: `📚 He leído 'Holly', de Stephen King`.

Para conectar tu cuenta de Hardcover:

1. Ve a [hardcover.app/account/api](https://hardcover.app/account/api) y genera un API token.
2. Guárdalo en el secreto `HARDCOVER_API_KEY` de GitHub Actions. Sin este secreto, Hardcover no se consulta.

- Se publica un libro cuando lo marcas como leído (`Read`) y le asignas valoración con estrellas.
- El bot guarda en `hardcover-posted.json` todos los libros ya leídos y valorados. La primera ejecución registra lo que ya tengas en tu cuenta sin publicarlo; los libros nuevos se publicarán a partir de entonces.
- Si aparecen más de 5 valoraciones nuevas de golpe (por ejemplo al importar desde Goodreads), se registran sin publicarlas para evitar inundar la cuenta.
- La portada es la de Hardcover. Si el libro no tiene, el post sale solo con texto.

## PlayStation

Cuando consigues el platino de un juego, el bot publica `🏆 He conseguido el platino de 'ASTRO BOT'` con la imagen del juego en la lista de trofeos.

Sony no ofrece una API pública, así que el bot usa la de su app móvil, igual que [psn-api](https://github.com/achievements-app/psn-api). Se identifica con el NPSSO, el token de tu sesión web:

1. Inicia sesión en [playstation.com](https://www.playstation.com).
2. En el mismo navegador abre [ca.account.sony.com/api/v1/ssocookie](https://ca.account.sony.com/api/v1/ssocookie) y copia el valor de `npsso` (64 caracteres).
3. Guárdalo en el secreto `PSN_NPSSO`. Sin ese secreto, PlayStation no se consulta.

El NPSSO caduca a los dos meses y deja de valer antes si vuelves a iniciar sesión en la web de PlayStation, porque cada inicio de sesión genera uno nuevo. Cuando pasa, la ejecución falla con un mensaje que lo dice y hay que repetir los tres pasos; las películas y los libros se siguen publicando.

Para que no pille por sorpresa, el bot consulta en cada ejecución cuántos días le quedan al NPSSO. Con 7 o menos, el workflow abre el aviso «Renovar el NPSSO de PlayStation» en las *issues* del repositorio, asignado al propietario, que lo recibe por correo. El aviso se cierra solo cuando el bot detecta el NPSSO nuevo. Los platinos conseguidos mientras estaba caducado se publican al renovarlo.

- El bot guarda en `psn-posted.json` los juegos cuyo platino ya ha visto y publica los que aparecen nuevos, en cualquier plataforma (PS5, PS4...).
- Si aparecen más de 5 platinos nuevos a la vez, se registran sin publicarlos, igual que con los libros.

## Configurar Buffer

1. Crea una cuenta gratuita en [buffer.com](https://buffer.com) y conecta tu cuenta de X como canal.
2. Genera una API key en [publish.buffer.com/settings/api](https://publish.buffer.com/settings/api).
3. Comprueba la conexión sin publicar nada:

   ```sh
   BUFFER_API_KEY=... npm run check-buffer
   ```

   Lista los canales conectados y dice en cuál publicará el bot.

El bot crea cada post con `mode: shareNow`, así que sale al momento sin pasar por la cola de Buffer (que en el plan gratuito admite 10 posts programados por canal). La portada se pasa como URL pública y es Buffer quien la descarga y la adjunta.

## Secretos de GitHub Actions

En `Settings → Secrets and variables → Actions` configura:

- `BUFFER_API_KEY`
- `HARDCOVER_API_KEY` (opcional; solo para los libros de Hardcover)
- `BUFFER_CHANNEL_ID` (opcional; sin él se usa la única cuenta de X conectada en Buffer. Solo hace falta si tienes varias: `npm run check-buffer` muestra sus IDs)
- `PSN_NPSSO` (opcional; solo para los trofeos de PlayStation)
- `TMDB_API_READ_ACCESS_TOKEN` (opcional; si falta o TMDB no encuentra una coincidencia exacta, usa la imagen del RSS)

## Portadas

TMDB se consulta por el `tmdb:movieId` que ya trae el RSS de Letterboxd, así que la portada corresponde siempre a la película exacta; si esa ficha no tiene póster se busca por título y año aceptando solo coincidencias exactas, y en último término se usa la imagen del RSS. La API gratuita de TMDB es para uso no comercial y requiere atribución. Incluye el aviso “This product uses the TMDB API but is not endorsed or certified by TMDB” y su logo conforme a [sus requisitos](https://developer.themoviedb.org/docs/faq).

## Límites

El plan gratuito de Buffer incluye [una API key y 3.000 peticiones al mes](https://support.buffer.com/article/859-does-buffer-have-an-api). Cada valoración publicada gasta tres (una si defines `BUFFER_CHANNEL_ID`), y las ejecuciones sin valoraciones nuevas no llaman a Buffer. X admite hasta 50 posts al día desde una cuenta sin verificar.

El bot solo sabe si Buffer ha aceptado el post. Si X lo rechaza después (por ejemplo, por contenido duplicado), el fallo aparece en el panel de Buffer, no en el log del workflow.

## Puesta en marcha

En `Settings → Actions → General`, permite que GitHub Actions lea y escriba en el repositorio para guardar el último elemento procesado. Activa Actions y ejecuta manualmente **Letterboxd to X** una vez: si `last-posted.json`, `hardcover-posted.json` o `psn-posted.json` no existen, esa primera ejecución registra como punto de partida lo que ya hay en cada fuente, sin publicarlo. Las valoraciones nuevas se publicarán en ejecuciones posteriores.

El RSS configurado es `https://letterboxd.com/charlie_white/rss/`; se puede cambiar con `LETTERBOXD_RSS_URL`.

## Ejecución cada 15 minutos

El `schedule` del workflow queda solo como respaldo: GitHub retrasa o descarta muchas ejecuciones programadas, a veces durante horas. Lo que asegura la frecuencia es [cron-job.org](https://cron-job.org), que lanza el workflow cada 15 minutos por la API de GitHub. Las ejecuciones lanzadas así no se desactivan tras 60 días sin actividad en el repositorio, como les pasa a las programadas.

1. Crea un [fine-grained token](https://github.com/settings/personal-access-tokens/new) con acceso solo a este repositorio y el permiso **Actions: Read and write**.
2. En cron-job.org crea un cronjob con:
   - URL: `https://api.github.com/repos/Carlos-Blanco/letterboxd-to-x/actions/workflows/letterboxd.yml/dispatches`
   - Horario: cada 15 minutos
   - Método: `POST`, con el cuerpo `{"ref":"main"}`
   - Cabeceras: `Authorization: Bearer <token>`, `Accept: application/vnd.github+json` y `X-GitHub-Api-Version: 2022-11-28`

GitHub responde `204` cuando acepta la petición. Si coinciden dos ejecuciones, la segunda espera a que termine la primera y parte de la posición que esta acaba de guardar.

## Ejecución local

Requiere Node.js 20 o superior. Instala las dependencias con `npm install`, exporta `BUFFER_API_KEY` (y `HARDCOVER_API_KEY`, `PSN_NPSSO` y `TMDB_API_READ_ACCESS_TOKEN` si quieres) y ejecuta `npm start`. Publica de verdad y actualiza los ficheros `*-posted.json`.
