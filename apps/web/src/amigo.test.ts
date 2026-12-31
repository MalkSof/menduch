import { describe, expect, it } from 'vitest';
// The link between two friends (apps/web/public/amigos) ships as a plain module, without types.
// @ts-expect-error plain module
import { Amigo } from '../public/amigos/amigo.js';

describe('an invitation in the address', () => {
  it.each([
    ['#ABCDEF', 'ABCDEF'],
    ['#abcdef', 'ABCDEF'],
    ['', null],
    ['#menu', null],
    ['#ABCDEFG', null],
  ])('%s is %s', (hash, code) => {
    location.hash = hash;
    expect(Amigo.invitacion()).toBe(code);
  });
});
