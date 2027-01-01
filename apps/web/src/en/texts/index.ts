import type { Dictionary } from '../translate.ts';
import shared from './common.ts';
import acerca from './acerca.ts';
import ajedrezOnlineConUnAmigo from './ajedrez-online-con-un-amigo.ts';
import baile from './baile.ts';
import basquet from './basquet.ts';
import boxeo from './boxeo.ts';
import buenosAiresEn3d from './buenos-aires-en-3d.ts';
import comoJugarAlTruco from './como-jugar-al-truco.ts';
import comoSeCuentaElEnvido from './como-se-cuenta-el-envido.ts';
import comun from './comun.ts';
import esgrima from './esgrima.ts';
import futbol from './futbol.ts';
import golf from './golf.ts';
import juegoDeCarrerasBuenosAires from './juego-de-carreras-buenos-aires.ts';
import juegosConCamara from './juegos-con-camara.ts';
import juegosConElCelularComoControl from './juegos-con-el-celular-como-control.ts';
import juegosParaJugarConAmigos from './juegos-para-jugar-con-amigos.ts';
import juegosDe2Jugadores from './juegos-de-2-jugadores.ts';
import juegosParaChicos from './juegos-para-chicos.ts';
import juegosComoLaWii from './juegos-como-la-wii.ts';
import juegosDeDeportes from './juegos-de-deportes.ts';
import juntos from './juntos.ts';
import pingPong from './ping-pong.ts';
import pingPongConElCelular from './ping-pong-con-el-celular.ts';
import publicidadEnLosJuegos from './publicidad-en-los-juegos.ts';
import privacidad from './privacidad.ts';
import senasDelTruco from './senas-del-truco.ts';
import tenis from './tenis.ts';
import trucoConChatgptYClaude from './truco-con-chatgpt-y-claude.ts';
import trucoConInteligenciaArtificial from './truco-con-inteligencia-artificial.ts';
import valorDeLasCartasDelTruco from './valor-de-las-cartas-del-truco.ts';
import vueltaPortena from './vuelta-portena.ts';

/** What each folder of `public/` says in English. Phrases of more than one folder go in common.ts. */
export const TEXTS: Readonly<Record<string, Dictionary>> = {
  acerca: acerca,
  'ajedrez-online-con-un-amigo': ajedrezOnlineConUnAmigo,
  basquet: basquet,
  baile,
  futbol: futbol,
  boxeo: boxeo,
  'buenos-aires-en-3d': buenosAiresEn3d,
  'como-jugar-al-truco': comoJugarAlTruco,
  'como-se-cuenta-el-envido': comoSeCuentaElEnvido,
  comun: comun,
  esgrima: esgrima,
  golf: golf,
  'juego-de-carreras-buenos-aires': juegoDeCarrerasBuenosAires,
  'juegos-con-camara': juegosConCamara,
  'juegos-con-el-celular-como-control': juegosConElCelularComoControl,
  'juegos-para-jugar-con-amigos': juegosParaJugarConAmigos,
  'juegos-de-2-jugadores': juegosDe2Jugadores,
  'juegos-para-chicos': juegosParaChicos,
  'juegos-como-la-wii': juegosComoLaWii,
  'juegos-de-deportes': juegosDeDeportes,
  juntos,
  'ping-pong': pingPong,
  'ping-pong-con-el-celular': pingPongConElCelular,
  privacidad,
  'publicidad-en-los-juegos': publicidadEnLosJuegos,
  'senas-del-truco': senasDelTruco,
  tenis: tenis,
  'truco-con-chatgpt-y-claude': trucoConChatgptYClaude,
  'truco-con-inteligencia-artificial': trucoConInteligenciaArtificial,
  'valor-de-las-cartas-del-truco': valorDeLasCartasDelTruco,
  'vuelta-portena': vueltaPortena,
};
export const common: Dictionary = shared;
