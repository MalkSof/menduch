// The page for advertisers: they type the name of their business, see their sign, and find it on the
// signs of the games they open from here.
import { MUESTRA, pintarCartel, probar, prueba } from '../comun/anunciantes.js';

const $ = (id) => document.getElementById(id);
const x = $('muestra').getContext('2d');
const saludo = 'Hola MalkaDigital, vengo de Menduch y quiero publicitar mi negocio.';

function mostrar() {
  const titulo = $('nombre').value.trim();
  const bajada = $('frase').value.trim();
  const { width, height } = x.canvas;
  probar(titulo ? { titulo, bajada } : null);
  pintarCartel(x, width, height, {
    ...MUESTRA,
    titulo: titulo || 'Tu negocio',
    bajada: bajada || (titulo ? '' : 'Tu frase o tu teléfono'),
  });
  $('nota').textContent = titulo
    ? 'Ahora abrí un juego de acá abajo: tu cartel ya está adentro. Lo ves solo vos.'
    : 'Escribí el nombre y tu cartel aparece acá.';
  const texto = titulo ? `${saludo} Se llama ${titulo}.` : saludo;
  for (const a of document.querySelectorAll('.pedir-aviso')) {
    a.href = `https://wa.me/5491169014504?text=${encodeURIComponent(texto)}`;
  }
}

const antes = prueba();
$('nombre').value = antes?.titulo ?? '';
$('frase').value = antes?.bajada ?? '';
$('nombre').addEventListener('input', mostrar);
$('frase').addEventListener('input', mostrar);
mostrar();
void document.fonts?.ready.then(mostrar);
