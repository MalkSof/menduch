import { describe, expect, it } from 'vitest';
// Playing against a stranger (apps/web/public/comun/online.js) ships as a plain module.
// @ts-expect-error plain module
import { leerOnline, linkOnline, porElServidor } from '../public/comun/online.js';
// @ts-expect-error plain module
import { CARAS } from '../public/juntos/juegos.js';

const at = (link: string) => leerOnline(new URL(link, 'https://menduch.com/ping-pong/'));

describe('playing against somebody unknown', () => {
  it('takes both people to the same table, each with the animal of the other', () => {
    expect(at(linkOnline({ code: 'ABCDEF', host: true, rival: 2 }))).toEqual({
      rival: CARAS[2],
      mesa: 'ABCDEF',
      otra: false,
    });
    const guest = linkOnline({ code: 'ABCDEF', host: false, rival: 5 });
    expect(guest).toBe('?online=5#ABCDEF');
    expect(at(guest)).toEqual({ rival: CARAS[5], mesa: null, otra: false });
  });
  it('is only a search without a rival, and takes nothing made up from the link', () => {
    expect(at('/ping-pong/')).toBeNull();
    expect(at('?online')).toEqual({ rival: null, mesa: null, otra: false });
    expect(at('?online=otra')).toEqual({ rival: null, mesa: null, otra: true });
    expect(at('?online=99&mesa=hola')).toEqual({ rival: null, mesa: null, otra: false });
  });
  it('never connects them directly', async () => {
    const link = { llama: true, senal: () => Promise.reject(new Error('answered')) };
    porElServidor(link);
    expect(link.llama).toBe(false);
    await expect(link.senal()).resolves.toBeUndefined();
  });
});
