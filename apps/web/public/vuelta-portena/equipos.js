// Barrio contra barrio: cada carrera terminada suma para el tuyo. El servidor valida contra la misma lista (BARRIOS en race-scores.ts).
const CAPITAL = 'Agronomía,Almagro,Balvanera,Barracas,Belgrano,Boedo,Caballito,Chacarita,Coghlan,Colegiales,Constitución,Flores,Floresta,La Boca,La Paternal,Liniers,Mataderos,Monte Castro,Monserrat,Nueva Pompeya,Núñez,Once,Palermo,Parque Avellaneda,Parque Chacabuco,Parque Chas,Parque Patricios,Puerto Madero,Recoleta,Retiro,Saavedra,San Cristóbal,San Nicolás,San Telmo,Vélez Sarsfield,Versalles,Villa Crespo,Villa del Parque,Villa Devoto,Villa General Mitre,Villa Lugano,Villa Luro,Villa Ortúzar,Villa Pueyrredón,Villa Real,Villa Riachuelo,Villa Santa Rita,Villa Soldati,Villa Urquiza'.split(',');
const AFUERA = 'Zona Norte,Zona Oeste,Zona Sur,La Plata,Mar del Plata,Rosario,Córdoba,Mendoza,Tucumán,Resto del mundo'.split(',');
const id = (n) => n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll(' ', '-');
export const EQUIPOS = new Map([...CAPITAL, ...AFUERA].map(n => [id(n), n])); EQUIPOS.set('resto-del-mundo', 'Resto del mundo');
export function elegirEquipo(actual, alElegir) {
  const s = document.createElement('select'), nada = new Option('Elegí tu barrio', ''); nada.disabled = true; s.append(nada); s.setAttribute('aria-label', 'El barrio para el que corrés');
  for (const [t, l] of [['Capital', CAPITAL], ['Más lejos', AFUERA]]) { const g = document.createElement('optgroup'); g.label = t; g.append(...l.map(n => new Option(EQUIPOS.get(id(n)), id(n)))); s.append(g); }
  s.value = actual || ''; s.onchange = () => alElegir(s.value); return s;
}
const puntos = (n) => `${n.toLocaleString('es-AR')} ${n === 1 ? 'punto' : 'puntos'}`;
// "Palermo va 3.º esta semana, a 30 puntos de Once"
export const comoVa = (m) => `${EQUIPOS.get(m.barrio)} va ${m.rank === 1 ? 'primero' : `${m.rank}.º`} esta semana${!m.above ? ` con ${puntos(m.points)}` : m.above.points === m.points ? `, empatado con ${EQUIPOS.get(m.above.barrio)}` : `, a ${puntos(m.above.points - m.points)} de ${EQUIPOS.get(m.above.barrio)}`}`;
