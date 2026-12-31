import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from './en';
import es from './es';

const src = join(import.meta.dirname, '..');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(
  (f) => /\.(?:vue|ts)$/.test(f) && !f.endsWith('.test.ts'),
);
const has = (messages: unknown, key: string) =>
  key.split('.').reduce<unknown>((at, k) => {
    return typeof at === 'object' && at !== null ? (at as Record<string, unknown>)[k] : undefined;
  }, messages) !== undefined;

/** A key without a text is shown to people as it is: a button once said `room.whatsapp`. */
describe('texts of the app', () => {
  const used = new Set(
    files.flatMap((f) =>
      [...readFileSync(join(src, f), 'utf8').matchAll(/\bt\(\s*'([a-z][\w]*(?:\.\w+)+)'/gi)].map(
        ([, key = '']) => key,
      ),
    ),
  );

  it.each([
    ['Spanish', es],
    ['English', en],
  ])('has every one in %s', (_name, messages) => {
    expect(used.size).toBeGreaterThan(100);
    expect([...used].filter((key) => !has(messages, key))).toEqual([]);
  });
});
