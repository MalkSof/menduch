import { parseSync } from 'vite';

/**
 * Turns a Spanish page or game module of `public/` into its English copy, from a dictionary of
 * phrases. The Spanish file stays the only source: `pages.ts` runs this at build time and
 * `en.test.ts` fails when a phrase has no translation.
 *
 * A phrase is what a person reads in one go:
 * - in HTML, a run of text with its inline tags, without their attributes: `Tocá <b>Jugar</b>`.
 *   A translation can move the tags around; the nth `<b>` gets the attributes of the nth `<b>`.
 * - in JavaScript, a whole string. The values of a template are `{0}`, `{1}`...: `Ganó {0}`. A
 *   translation can write `{0:nth}` for 1st, 2nd, 3rd.
 */
export type Dictionary = Readonly<Record<string, string>>;

export interface Lookup {
  /** The English for a phrase, or undefined. */
  get(phrase: string): string | undefined;
  /** Called with each phrase that looks like text for people and has no English. */
  missing(phrase: string): void;
}

const INLINE = /^(?:a|abbr|b|br|cite|code|em|i|img|kbd|small|span|strong|sup|sub)$/i;
/** Attributes that people read or hear. */
const SPOKEN = new Set(['aria-label', 'alt', 'title', 'placeholder', 'data-label']);
const META =
  /^(?:description|author|application-name|apple-mobile-web-app-title|(?:og|twitter):(?:title|description|image:alt))$/;
/** Keys of structured data whose value is prose. The rest are names from schema.org or addresses. */
const LD_TEXT =
  /^(?:name|headline|description|text|genre|gamePlatform|operatingSystem|alternateName|about|keywords|articleSection|caption|abstract|featureList|jobTitle|slogan)$/;

/** 4.745 in Spanish is 4,745 in English. */
const THOUSANDS = /^\s*\d{1,3}(?:\.\d{3})+\s*$/;

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
const hasLetters = (s: string) => /\p{L}/u.test(s.replace(/<[^>]*>|\{\d+\}|&(?:#?\w+);/gu, ''));

/** Style sheets, shaders, media queries, fonts, key names and selectors that live in scripts. */
const CODE =
  /\{[^{}]*:[^{}]*[;}]|^\((?:pointer|max-width|min-width|orientation|prefers|display-mode)|(?:^|\s)\d*(?:\{\d\})?(?:px|vh|vw)\s|^[.#[]|^(?:Key|Arrow|Shift|Digit)[A-Z]?\w*$|^Space$|sans-serif|^\w+Error$/;

const SHADER =
  /\b(?:varying|uniform|attribute|vec[234]|smoothstep|discard|gl_\w+)\b|^#|\bfloat \w|^\w+(?:\.\w+)? = [\w (]|<\w+_(?:fragment|vertex)>/;

/** Whether a string of a script is for people, and not a name the code uses. */
export function looksLikeText(s: string): boolean {
  if (!hasLetters(s) || CODE.test(s) || SHADER.test(s)) return false;
  if (/[¡¿áéíóúüñÁÉÍÓÚÑ]/.test(s)) return true;
  if (/^\p{Lu}\p{Ll}+/u.test(s.replace(/^(?:\{\d\})+/, ''))) return true;
  // `a {0} m`, `{0}.º de {1}`, `(desde 2011)`.
  if (/(?:^|[\s(])\p{L}+,?\s+(?:\{\d|\d)|\.º|^\p{Ll}+,$/u.test(s)) return true;
  return /\p{L}{2,}[,.:!?]?\s+\p{L}/u.test(s);
}

/**
 * A lone word like `'auto'` is usually a name of the code. It is text when it is one of two words
 * to choose from, as in `n === 1 ? 'auto' : 'autos'`, or `mine && 'vos'`.
 */
const isBareWord = (s: string) => /^\p{Ll}+$/u.test(s) && !looksLikeText(s);

function phrase(raw: string, look: Lookup, strict: boolean): string {
  const key = squash(raw);
  if (!hasLetters(key)) return raw.replace(THOUSANDS, (n) => n.replaceAll('.', ','));
  const found = look.get(key);
  if (found === undefined) {
    if (strict || looksLikeText(key)) look.missing(key);
    return raw;
  }
  const before = /^\s*/.exec(raw)?.[0] ?? '';
  const after = /\s*$/.exec(raw)?.[0] ?? '';
  return before + found + after;
}

// ---------------------------------------------------------------- HTML
interface Token {
  text: string;
  tag?: string;
  close?: boolean;
}

function tokens(html: string): Token[] {
  const out: Token[] = [];
  const re =
    /<!--[\s\S]*?-->|<!doctype[^>]*>|<(script|style)\b[\s\S]*?<\/\1>|<(\/?)([a-z][\w-]*)(?:"[^"]*"|'[^']*'|[^>"'])*>/gi;
  let at = 0;
  for (const m of html.matchAll(re)) {
    if (m.index > at) out.push({ text: html.slice(at, m.index) });
    out.push(
      m[3] === undefined
        ? { text: m[0], tag: m[1]?.toLowerCase() ?? '!' }
        : { text: m[0], tag: m[3].toLowerCase(), close: m[2] === '/' },
    );
    at = m.index + m[0].length;
  }
  if (at < html.length) out.push({ text: html.slice(at) });
  return out;
}

const VOID = /^(?:br|img)$/;

/**
 * A row of links or buttons is not one phrase: `<a>Boxeo</a> · <a>Golf</a>` is two. With words
 * between them, as in `Tocá <b>Jugar</b>`, it is.
 */
function pieces(run: Token[]): Token[][] {
  const out: Token[][] = [[]];
  let depth = 0;
  for (const t of run) {
    const loose = depth === 0 && t.tag === undefined;
    if (loose && hasLetters(t.text)) return [run];
    if (t.tag && !VOID.test(t.tag)) depth += t.close ? -1 : 1;
    if (depth < 0) return [run];
    if (loose) out.push([t], []);
    else {
      out.at(-1)?.push(t);
      if (depth === 0) out.push([]);
    }
  }
  return depth === 0 ? out.filter((p) => p.length) : [run];
}

/** The text of a run, with bare tags; tags that wrap nothing but themselves stay out of it. */
function translateRun(run: Token[], look: Lookup, attrs: (tag: string) => string): string {
  let from = 0;
  let to = run.length;
  const blank = (t: Token | undefined) =>
    t !== undefined && t.tag === undefined && !hasLetters(t.text);
  const all = () => run.map((t) => (t.tag ? attrs(t.text) : phrase(t.text, look, false))).join('');
  if (!run.some((t) => t.tag === undefined && hasLetters(t.text))) return all();
  // Peel what is around the text: spaces, <br>, and pairs of tags that hold the whole run.
  for (;;) {
    const first = run[from];
    const last = run[to - 1];
    if (!first || !last) return all();
    if (blank(first) && !/[({"“«]/.test(first.text)) from++;
    else if (blank(last) && !/[^\s]/.test(last.text)) to--;
    else if (
      first.tag &&
      !first.close &&
      last.tag === first.tag &&
      last.close &&
      whole(run, from, to)
    ) {
      from++;
      to--;
    } else if (first.close || isVoid(first)) from++;
    else if (last.tag && !last.close) to--;
    else if (emptyPair(run, from)) from = emptyPair(run, from);
    else if (emptyPairEnd(run, to)) to = emptyPairEnd(run, to);
    else break;
  }
  const inner = run.slice(from, to);
  const outside = (part: Token[]) => part.map((t) => (t.tag ? attrs(t.text) : t.text)).join('');
  const opens: Record<string, string[]> = {};
  const bare = inner
    .map((t) => {
      if (!t.tag) return t.text;
      if (t.close) return `</${t.tag}>`;
      (opens[t.tag] ??= []).push(attrs(t.text));
      return `<${t.tag}>`;
    })
    .join('');
  const seen: Record<string, number> = {};
  const done = phrase(bare, look, true).replace(/<([a-z]\w*)>/g, (plain, tag: string) => {
    const n = (seen[tag] = (seen[tag] ?? -1) + 1);
    return opens[tag]?.[n] ?? plain;
  });
  return outside(run.slice(0, from)) + done + outside(run.slice(to));
}
const isVoid = (t: Token) => t.tag !== undefined && VOID.test(t.tag);
function whole(run: Token[], from: number, to: number): boolean {
  let depth = 0;
  for (let i = from; i < to; i++) {
    const t = run[i];
    if (!t?.tag || isVoid(t)) continue;
    depth += t.close ? -1 : 1;
    if (depth === 0) return i === to - 1;
  }
  return false;
}
/** `<i></i>` at the edge of a run is a drawing, not a word. */
function emptyPair(run: Token[], from: number): number {
  const a = run[from];
  const b = run[from + 1];
  return a?.tag && !a.close && b?.tag === a.tag && b.close ? from + 2 : 0;
}
function emptyPairEnd(run: Token[], to: number): number {
  const start = emptyPair(run, to - 2);
  return start === to ? to - 2 : 0;
}

export interface HtmlOptions {
  /** A page address or file reference, as written, to what the English page should say. */
  link: (href: string) => string;
}

/** Attribute values are written escaped; phrases are not. */
const unescape = (s: string) =>
  s
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
const escape = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

export function translateHtml(html: string, look: Lookup, { link }: HtmlOptions): string {
  const attrs = (tag: string) => {
    const name = /^<([\w-]+)/.exec(tag)?.[1]?.toLowerCase();
    if (!name) return tag;
    const meta = name === 'meta' && /(?:name|property)="([^"]*)"/.exec(tag)?.[1];
    return tag.replace(
      /(\s)([\w-]+)="([^"]*)"/g,
      (all, gap: string, key: string, value: string) => {
        if (SPOKEN.has(key) || (meta && META.test(meta) && key === 'content')) {
          return `${gap}${key}="${escape(phrase(unescape(value), look, true))}"`;
        }
        if (meta === 'og:locale' && key === 'content') return `${gap}content="en_US"`;
        const address = key === 'href' || key === 'src' || key === 'srcset' || key === 'poster';
        if (address || (meta && /^(?:og|twitter):(?:url|image)$/.test(meta) && key === 'content')) {
          return `${gap}${key}="${link(value)}"`;
        }
        if (key === 'lang' || key === 'hreflang') {
          // The page's own, and the one of the link to the other language.
          return `${gap}${key}="${value === 'en' ? 'es' : 'en'}"`;
        }
        return all;
      },
    );
  };
  let out = '';
  let run: Token[] = [];
  const flush = () => {
    for (const piece of pieces(run)) out += translateRun(piece, look, attrs);
    run = [];
  };
  for (const t of tokens(html)) {
    if (t.tag === undefined || INLINE.test(t.tag)) {
      run.push(t);
      continue;
    }
    flush();
    if (t.tag === 'script' && /^<script[^>]*ld\+json/.test(t.text)) {
      out += translateData(t.text, look, link);
    } else if (t.tag === 'script' && !/^<script[^>]*\ssrc=/.test(t.text)) {
      out += t.text.replace(
        /(<script[^>]*>)([\s\S]*)(<\/script>)/,
        (_m, a: string, js: string, b: string) => {
          return a + translateScript(js, look, link) + b;
        },
      );
    } else out += attrs(t.text);
  }
  flush();
  return out;
}

/** Structured data for search engines. */
function translateData(script: string, look: Lookup, link: (href: string) => string): string {
  return script.replace(
    /(<script[^>]*>)([\s\S]*)(<\/script>)/,
    (_m, a: string, json: string, b: string) => {
      const walk = (value: unknown, key: string): unknown => {
        if (Array.isArray(value)) return value.map((v) => walk(v, key));
        if (value && typeof value === 'object') {
          return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k)]));
        }
        if (typeof value !== 'string') return value;
        if (value === 'es-AR' || value === 'es') return 'en';
        if (value.startsWith('https://menduch.com')) return link(value);
        return LD_TEXT.test(key) ? phrase(value, look, true) : value;
      };
      return `${a}${JSON.stringify(walk(JSON.parse(json), '')).replaceAll('<', '\\u003c')}${b}`;
    },
  );
}

// ---------------------------------------------------------------- JavaScript
interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}
const isNode = (v: unknown): v is Node =>
  typeof v === 'object' && v !== null && typeof (v as Node).type === 'string';

const quote = (s: string) =>
  `'${s.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\n', '\\n')}'`;

/** `{0:nth}` in a translation: 1st, 2nd, 3rd... */
const NTH =
  "((n) => n + ((n % 100 > 10 && n % 100 < 14) ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')))";

export function translateScript(
  code: string,
  look: Lookup,
  link: (href: string) => string = (h) => h,
): string {
  const { program, errors } = parseSync('module.js', code);
  if (errors.length) throw new Error(errors[0]?.message ?? 'syntax error');
  /** A string of the script: markup goes through the HTML rules, the rest is one phrase. */
  const words = (s: string) => {
    if (s === 'es-AR') return 'en-US';
    if (/<[a-z][^>]*>/i.test(s) && !SHADER.test(s)) return translateHtml(s, look, { link });
    // Addresses of the site: whole, or after the host as in `${location.host}/camara/celu.html`.
    const linked = s.replace(
      /(^|\})(\/[\w-]+\/[\w./-]*)/g,
      (_m, a: string, to: string) => a + link(to),
    );
    // `' doblan'`: the spaces say that it goes in a sentence.
    const part = /^(?:\s+\p{Ll}+\s*|\p{Ll}+\s+)$/u.test(s);
    return linked === s ? phrase(s, look, part) : linked;
  };
  const edits: { start: number; end: number; text: string }[] = [];
  const render = (start: number, end: number, own: typeof edits) => {
    let out = '';
    let at = start;
    for (const e of own.toSorted((a, b) => a.start - b.start)) {
      out += code.slice(at, e.start) + e.text;
      at = e.end;
    }
    return out + code.slice(at, end);
  };
  const visit = (node: Node, into: typeof edits, choice = false): void => {
    // `import '../comun/invitar.js'`, `import(...)`, `new URL('./x.js', import.meta.url)`.
    const module = /^(?:Import|Export)\w*$/.test(node.type)
      ? node.source
      : node.type === 'NewExpression' && code.slice(node.start, node.end).includes('import.meta')
        ? (node.arguments as Node[])[0]
        : undefined;
    if (isNode(module) && typeof module.value === 'string') {
      into.push({ start: module.start, end: module.end, text: quote(link(module.value)) });
      return;
    }
    // A pattern that looks for words in a text on the screen has to look for the English ones.
    if (node.type === 'Literal' && isNode(node) && node.regex) {
      const raw = code.slice(node.start, node.end);
      const english = look.get(raw);
      if (english) into.push({ start: node.start, end: node.end, text: english });
      return;
    }
    if (node.type === 'Literal' && typeof node.value === 'string') {
      if (!choice && isBareWord(node.value)) return;
      const text = words(node.value);
      if (text !== node.value) into.push({ start: node.start, end: node.end, text: quote(text) });
      return;
    }
    if (node.type === 'TemplateLiteral') {
      const quasis = node.quasis as { value: { cooked: string } }[];
      const values = (node.expressions as Node[]).map((x) => {
        const inner: typeof edits = [];
        visit(x, inner);
        return render(x.start, x.end, inner);
      });
      const was = quasis
        .map((q, i) => q.value.cooked + (i < values.length ? `{${i}}` : ''))
        .join('');
      const text = words(was);
      const template = text
        .split(/(\{\d+(?::nth)?\})/)
        .map((part) => {
          const [, n, nth] = /^\{(\d+)(:nth)?\}$/.exec(part) ?? [];
          const value = n === undefined ? undefined : values[Number(n)];
          if (value !== undefined) return nth ? `\${${NTH}(${value})}` : `\${${value}}`;
          return part.replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('${', '\\${');
        })
        .join('');
      into.push({ start: node.start, end: node.end, text: `\`${template}\`` });
      return;
    }
    // `.replace('.', ',')` writes decimals the Spanish way.
    if (node.type === 'CallExpression') {
      const [dot, comma] = node.arguments as Node[];
      if (dot?.value === '.' && comma?.value === ',') {
        visit(node.callee as Node, into);
        into.push({ start: comma.start, end: comma.end, text: "'.'" });
        return;
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'type' || key === 'start' || key === 'end') continue;
      // Names of properties and what a comparison looks for are code, not text.
      if (key === 'key' && !node.computed) continue;
      if (node.type === 'SwitchCase' && key === 'test') continue;
      if (node.type === 'BinaryExpression' && /^[!=]==?$/.test(node.operator as string)) {
        if (isNode(value) && value.type === 'Literal' && !looksLikeText(String(value.value)))
          continue;
      }
      if (node.type === 'MemberExpression' && key === 'property') continue;
      if (Array.isArray(value)) {
        for (const v of value) if (isNode(v)) visit(v, into);
      } else if (isNode(value)) {
        const chosen =
          (node.type === 'ConditionalExpression' && key !== 'test') ||
          (node.type === 'LogicalExpression' && node.operator === '&&' && key === 'right');
        visit(value, into, chosen);
      }
    }
  };
  visit(program as unknown as Node, edits);
  return render(0, code.length, edits);
}
