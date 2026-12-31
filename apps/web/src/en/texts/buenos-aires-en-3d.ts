import type { Dictionary } from '../translate.ts';

export default {
  'Cómo hicimos Buenos Aires en 3D con datos abiertos | Menduch':
    'How We Built Buenos Aires in 3D With Open Data | Menduch',
  'Quince barrios porteños en el navegador: qué datos abiertos de la Ciudad usamos, cómo los convertimos en 3D con three.js y cómo logramos que ande en un celular.':
    'Fifteen Buenos Aires neighborhoods in the browser: which open data from the city we used, how we turned it into 3D with three.js and how we got it running on a phone.',
  'Cómo hicimos Buenos Aires en 3D con datos abiertos':
    'How we built Buenos Aires in 3D with open data',
  '<a>Vuelta Porteña</a> es un juego de carreras que se abre con un link y te deja manejar por quince barrios de Buenos Aires. Las avenidas, los edificios y los árboles salen de datos públicos de la Ciudad. Acá contamos cómo lo armamos.':
    '<a>Vuelta Porteña</a> is a racing game that opens with a link and lets you drive through fifteen neighborhoods of Buenos Aires. The avenues, the buildings and the trees come from public data of the city. This is how we put it together.',
  'Una avenida de Buenos Aires reconstruida en 3D dentro de Vuelta Porteña':
    'An avenue of Buenos Aires rebuilt in 3D inside Vuelta Porteña',
  'De dónde salen los datos': 'Where the data comes from',
  'El Gobierno de la Ciudad publica en <a>Buenos Aires Data</a> información que cualquiera puede usar citando la fuente. Usamos cuatro cosas:':
    'The city government publishes information on <a>Buenos Aires Data</a> that anyone can use by naming the source. We used four things:',
  '<strong>Las calles,</strong> con su nombre y su trazado, para dibujar los circuitos.':
    '<strong>The streets,</strong> with their names and shapes, to draw the circuits.',
  '<strong>Las manzanas y las veredas,</strong> para saber dónde está cada cordón.':
    '<strong>The blocks and sidewalks,</strong> to know where each curb is.',
  '<strong>La altura de los edificios,</strong> para levantar cada volumen como es.':
    '<strong>The height of the buildings,</strong> to raise each one as it is.',
  '<strong>El arbolado,</strong> con la ubicación, la especie y la altura de cada árbol.':
    '<strong>The street trees,</strong> with the place, species and height of each one.',
  'Los frentes que dan a la pista llevan fotos reales, corregidas de color para que convivan entre sí. Los paredones sin foto, los locales, los kioscos y los autos estacionados son dibujados: son decorado y no reproducen un comercio en particular.':
    'The house fronts along the track have real photos, with their colors adjusted so they look good together. The walls without a photo, the shops, the newsstands and the parked cars are drawn: they are scenery and do not copy any real business.',
  'Los números de cada circuito': 'The numbers of each circuit',
  Barrio: 'Neighborhood',
  Largo: 'Length',
  Árboles: 'Trees',
  'Calles alrededor': 'Streets around',
  Centro: 'Centro',
  '5,9 km': '5.9 km',
  Palermo: 'Palermo',
  '5,5 km': '5.5 km',
  Recoleta: 'Recoleta',
  Once: 'Once',
  '4,3 km': '4.3 km',
  'San Telmo': 'San Telmo',
  '5,1 km': '5.1 km',
  Belgrano: 'Belgrano',
  '4,8 km': '4.8 km',
  Núñez: 'Núñez',
  '6,1 km': '6.1 km',
  Caballito: 'Caballito',
  '4,7 km': '4.7 km',
  Flores: 'Flores',
  '3,7 km': '3.7 km',
  'Villa Devoto': 'Villa Devoto',
  '4,1 km': '4.1 km',
  'Villa del Parque': 'Villa del Parque',
  '4,4 km': '4.4 km',
  Paternal: 'Paternal',
  '3,3 km': '3.3 km',
  Retiro: 'Retiro',
  Barracas: 'Barracas',
  '5,0 km': '5.0 km',
  'Villa Crespo': 'Villa Crespo',
  '5,7 km': '5.7 km',
  'En total son 72 kilómetros de pista y unos 70.000 árboles.':
    'In total there are 72 kilometers of track (45 miles) and about 70,000 trees.',
  'Cómo pasa de una planilla a una avenida': 'From a spreadsheet to an avenue',
  'Un programa toma los datos una sola vez, recorta lo que se ve desde la pista y lo guarda en un archivo comprimido por barrio. Cuando abrís el juego, tu navegador baja nada más que el barrio que elegiste y lo levanta en 3D con <a>three.js</a>.':
    'A program takes the data once, keeps only what you can see from the track and saves it in one compressed file per neighborhood. When you open the game, your browser downloads only the neighborhood you picked and builds it in 3D with <a>three.js</a>.',
  'Lo que da vida a la calle se calcula en el momento. En cada cruce real va una senda peatonal, un semáforo y la chapa con el nombre de la calle que corta. Contra cada cordón van autos, paradas de colectivo y kioscos. Sobre cada frente, toldos y carteles.':
    'What brings the street to life is worked out on the spot. Every real corner gets a crosswalk, a traffic light and a sign with the name of the cross street. Along each curb there are cars, bus stops and newsstands. On each house front, awnings and signs.',
  'Cómo anda en un celular': 'How it runs on a phone',
  '<strong>Se junta todo por tramos.</strong> Miles de objetos se dibujan como unas pocas piezas grandes.':
    '<strong>Everything is grouped by stretches.</strong> Thousands of objects are drawn as a few big pieces.',
  '<strong>Lo que está lejos no se dibuja,</strong> y los árboles del fondo son más simples.':
    '<strong>What is far away is not drawn,</strong> and the trees in the back are simpler.',
  '<strong>La calle se viste mientras elegís el auto,</strong> así el menú aparece enseguida.':
    '<strong>The street gets dressed while you pick your car,</strong> so the menu shows up right away.',
  '<strong>La calidad se acomoda sola.</strong> Si el teléfono no llega, el juego baja la definición y no la fluidez.':
    '<strong>The quality adjusts itself.</strong> If your phone can’t keep up, the game lowers the detail and stays smooth.',
  'Qué nos tomamos con libertad': 'What we changed',
  'Es un juego, no un mapa. Las avenidas son un poco más anchas para que entren seis autos, hay defensas donde en la realidad hay esquinas y los monumentos están simplificados. Los datos tienen su fecha, así que puede haber edificios nuevos que todavía no están.':
    'It is a game, not a map. The avenues are a little wider so six cars fit, there are barriers where in real life there are corners, and the monuments are simplified. The data has its date, so there may be new buildings that are not there yet.',
  'Usá esta nota': 'Use this article',
  'Si escribís sobre datos abiertos, videojuegos argentinos o Buenos Aires, podés citar esta página y usar las imágenes con un link a menduch.com. El código de Menduch es público y está en <a>GitHub</a>.':
    'If you write about open data, Argentine video games or Buenos Aires, you can quote this page and use the images with a link to menduch.com. Menduch’s code is public, on <a>GitHub</a>.',
  'Fuente de los datos: Gobierno de la Ciudad de Buenos Aires, Buenos Aires Data (CC BY).':
    'Data source: Government of the City of Buenos Aires, Buenos Aires Data (CC BY).',
  'Recorrelo manejando': 'See it from the driver’s seat',
  'Buscá tu cuadra. Gratis y sin descargar nada.':
    'Find a street you know. Free, with nothing to download.',
  'Abrir Vuelta Porteña': 'Open Vuelta Porteña',
} satisfies Dictionary;
