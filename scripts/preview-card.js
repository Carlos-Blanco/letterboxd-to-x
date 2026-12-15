// Genera una tarjeta en local para revisar el diseño, sin publicar nada.
//
//   npm run preview-card -- "Interstellar" 2014 4.5 <url-póster> [url-fondo] [salida.png]
import { writeFile } from 'node:fs/promises';
import { renderCard } from '../src/card.js';

const [title = 'Interstellar', year = '2014', rating = '4.5',
  posterUrl = 'https://image.tmdb.org/t/p/w780/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
  backdropUrl = 'https://image.tmdb.org/t/p/w1280/xJHokMbljvjADYdit5fK5VQsXEG.jpg',
  output = 'card-preview.png'] = process.argv.slice(2);

await writeFile(output, await renderCard({ title, year, rating: Number(rating), posterUrl, backdropUrl }));
console.log(`Tarjeta guardada en ${output}`);
