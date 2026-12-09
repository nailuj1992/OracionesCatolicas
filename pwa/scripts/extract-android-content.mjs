#!/usr/bin/env node
/**
 * Phase 1 — extract content from the Android project into platform-neutral JSON.
 *
 * Reads (source of truth, never modified):
 *   android/app/src/main/res/values/strings.xml          -> English
 *   android/app/src/main/res/values-b+es/strings.xml     -> Spanish
 *   android/app/src/main/java/.../mapper/RosaryMapper.java
 *   android/app/src/main/java/.../mapper/NinthMapper.java
 *   android/app/src/main/res-{simple,rosary,ninth}/layout/*.xml (+ res/layout includes)
 *
 * Writes:
 *   pwa/src/i18n/en.json, pwa/src/i18n/es.json   flat { key: text } dictionaries
 *   pwa/src/content/rosary.json                   mystery groups -> mysteries -> paragraph keys
 *   pwa/src/content/ninth.json                    novena days, joys
 *   pwa/src/content/prayers.json                  fixed prayer screens -> sections -> line keys
 *
 * Content files hold only i18n keys, never text, so one structure serves every language.
 *
 * Usage (from pwa/):  node scripts/extract-android-content.mjs
 * No dependencies. Re-run any time the Android strings change.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PWA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID_MAIN = resolve(PWA_DIR, '../android/app/src/main');
const OUT_I18N = join(PWA_DIR, 'src/i18n');
const OUT_CONTENT = join(PWA_DIR, 'src/content');

const LOCALES = {
  en: 'res/values/strings.xml',
  es: 'res/values-b+es/strings.xml',
};

// ---------------------------------------------------------------------------
// strings.xml parsing — mirrors Android's resource string rules:
//   1. XML entities decoded (&amp; &lt; &gt; &quot; &apos; &#NN;)
//   2. outside "double quotes", runs of whitespace collapse to one space; ends trimmed
//   3. unescaped " are removed (they only toggle whitespace preservation)
//   4. backslash escapes: \n \t \' \" \\ \@ \? \uXXXX
//   5. printf placeholders %s / %1$s -> {0} / {0} (positional, web-friendly)
// ---------------------------------------------------------------------------

function decodeEntities(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function androidUnescape(raw) {
  const s = decodeEntities(raw);
  let out = '';
  let inQuotes = false;
  let pendingSpace = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length) {
      if (pendingSpace) { out += ' '; pendingSpace = false; }
      const n = s[++i];
      switch (n) {
        case 'n': out += '\n'; break;
        case 't': out += '\t'; break;
        case 'u': out += String.fromCharCode(parseInt(s.slice(i + 1, i + 5), 16)); i += 4; break;
        default: out += n; // \' \" \\ \@ \?
      }
      continue;
    }
    if (c === '"') { inQuotes = !inQuotes; continue; }
    if (!inQuotes && /\s/.test(c)) { pendingSpace = out.length > 0; continue; }
    if (pendingSpace) { out += ' '; pendingSpace = false; }
    out += c;
  }
  // Escaped \n next to collapsed whitespace leaves stray spaces around line breaks.
  return out.replace(/ *\n */g, '\n');
}

function convertPlaceholders(text) {
  let seq = 0;
  return text.replace(/%(?:(\d+)\$)?s/g, (_, pos) => `{${pos ? Number(pos) - 1 : seq++}}`);
}

function parseStringsXml(path) {
  const xml = readFileSync(path, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const dict = {};
  for (const m of xml.matchAll(/<string\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/string>/g)) {
    dict[m[1]] = convertPlaceholders(androidUnescape(m[2]));
  }
  for (const m of xml.matchAll(/<string-array\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/string-array>/g)) {
    dict[m[1]] = [...m[2].matchAll(/<item>([\s\S]*?)<\/item>/g)].map((i) => androidUnescape(i[1]));
  }
  return dict;
}

// ---------------------------------------------------------------------------
// Mapper parsing — the Java mappers wire string keys into structures.
// ---------------------------------------------------------------------------

const MAPPER_DIR = join(ANDROID_MAIN, 'java/com/prayers/app/mapper');

/** Splits a Java file into { methodName: body } for public static methods. */
function javaMethods(src) {
  const methods = {};
  const re = /public static \S+ (\w+)\([^)]*\)[^{]*\{/g;
  let m;
  while ((m = re.exec(src))) {
    let depth = 1;
    let i = re.lastIndex;
    while (depth > 0 && i < src.length) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') depth--;
      i++;
    }
    methods[m[1]] = src.slice(re.lastIndex, i - 1);
  }
  return methods;
}

const stringKeys = (s) => [...s.matchAll(/R\.string\.(\w+)/g)].map((m) => m[1]);

function extractRosary() {
  const methods = javaMethods(readFileSync(join(MAPPER_DIR, 'RosaryMapper.java'), 'utf8'));
  // RosaryHomeActivity passes these two shared strings as `reflection` and `pause`.
  const SHARED = { reflection: 'txt_rosary_reflection', pause: 'txt_rosary_pause' };
  // days = day-of-week (JS Date#getDay, 0 = Sunday) the group is auto-selected, per RosaryHomeActivity.
  const groups = [
    { id: 'joyful', method: 'prepopulateJoyfulMysteries', days: [1, 6] },
    { id: 'sorrowful', method: 'prepopulateSorrowfulMysteries', days: [2, 5] },
    { id: 'glorious', method: 'prepopulateGloriousMysteries', days: [0, 3] },
    { id: 'luminous', method: 'prepopulateLuminousMysteries', days: [4] },
  ];
  return {
    groups: groups.map(({ id, method, days }) => {
      const body = methods[method];
      if (!body) throw new Error(`RosaryMapper.${method} not found`);
      const mysteries = [...body.matchAll(/new Mystery\(([^;]+)\);/g)].map((mm, index) => {
        // Args: VALUE, name, ...paragraphs — paragraphs may be R.string refs or reflection/pause vars.
        const args = mm[1].split(/,(?![^(]*\))/).map((a) => a.trim());
        const [, nameArg, ...paraArgs] = args;
        const paragraphKeys = paraArgs.map((a) => SHARED[a] ?? stringKeys(a)[0]);
        if (paragraphKeys.some((k) => !k)) throw new Error(`Unparsed paragraph in ${method}: ${mm[1]}`);
        return { index, titleKey: stringKeys(nameArg)[0], paragraphKeys };
      });
      const groupCall = body.match(/new Mysteries\(([^;]+)\);/)[1];
      const [titleKey, scheduleKey] = stringKeys(groupCall);
      return {
        id,
        titleKey,
        scheduleKey,
        singularKey: `txt_rosary_${id}_mystery_single`,
        daysOfWeek: days,
        image: { portrait: `${id}_vert`, landscape: `${id}_horiz` },
        mysteries,
      };
    }),
  };
}

function extractNinth() {
  const methods = javaMethods(readFileSync(join(MAPPER_DIR, 'NinthMapper.java'), 'utf8'));
  const order = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'];
  const days = order.map((name, index) => {
    const body = methods[`prepopulate${name}Day`];
    if (!body) throw new Error(`NinthMapper.prepopulate${name}Day not found`);
    const arr = (v) => stringKeys(body.match(new RegExp(`String\\[\\] ${v} = \\{([^}]*)\\}`))[1]);
    const [titleKey, scheduleKey] = stringKeys(body.match(/new NinthDay\(([^;]+)\);/)[1]);
    return { index, titleKey, scheduleKey, considerationKeys: arr('considerations'), paragraphKeys: arr('paragraphs') };
  });
  const joyBody = methods.getJoysForEveryday;
  const joys = [...joyBody.matchAll(/new Joy\(([^;]+)\)\);/g)].map((m) => stringKeys(m[1]));
  return {
    // NinthHomeActivity auto-selects day N on December (15 + N), i.e. Dec 16–24.
    calendar: { month: 12, firstDay: 16 },
    days,
    joys: {
      answerKey: joys[0][1],
      lineKeys: joys.map((j) => j[0]),
    },
  };
}

// ---------------------------------------------------------------------------
// Layout parsing — fixed prayers live directly in layout XML as @string refs.
// A title_* key starts a new section; following keys are that section's lines.
// ---------------------------------------------------------------------------

function layoutPath(name) {
  for (const dir of ['res/layout', 'res-simple/layout', 'res-rosary/layout', 'res-ninth/layout']) {
    const p = join(ANDROID_MAIN, dir, `${name}.xml`);
    if (existsSync(p)) return p;
  }
  return null;
}

function layoutStringRefs(name, known) {
  const xml = readFileSync(layoutPath(name), 'utf8');
  const refs = [];
  for (const m of xml.matchAll(/@string\/(\w+)|<include\s+layout="@layout\/(\w+)"/g)) {
    if (m[1] && known.has(m[1])) refs.push(m[1]);
    else if (m[2] && m[2].startsWith('include_body_')) refs.push(...layoutStringRefs(m[2], known));
  }
  return refs;
}

function extractPrayers(known) {
  const screens = {
    // simple prayers
    our_father: 'simple_our_father_activity',
    hail_mary: 'simple_hail_mary_activity',
    glory_be: 'simple_glory_be_activity',
    hail_holy_queen: 'simple_hail_holy_queen_activity',
    st_michael: 'simple_st_michael_activity',
    magnificat: 'simple_magnificat_activity',
    // rosary fixed prayers
    rosary_begin: 'rosary_begin_activity',
    apostles_creed: 'rosary_apostles_creed_activity',
    fatima: 'rosary_fatima_activity',
    rosary_end: 'rosary_end_activity',
    // novena fixed prayers
    ninth_begin: 'ninth_begin_activity',
    ninth_initial_prayer: 'ninth_initial_prayer_activity',
    ninth_virgin_mary_prayer: 'ninth_virgin_mary_prayer_activity',
    ninth_saint_joseph_prayer: 'ninth_saint_joseph_prayer_activity',
    ninth_child_jesus_prayer: 'ninth_child_jesus_prayer_activity',
    ninth_end: 'ninth_end_activity',
  };
  const out = {};
  for (const [id, layout] of Object.entries(screens)) {
    const sections = [];
    for (const key of layoutStringRefs(layout, known)) {
      if (key.startsWith('title_')) sections.push({ titleKey: key, lineKeys: [] });
      else if (sections.length) sections.at(-1).lineKeys.push(key);
    }
    out[id] = { layout, sections };
  }
  return {
    simpleOrder: ['our_father', 'hail_mary', 'glory_be', 'hail_holy_queen', 'st_michael', 'magnificat'],
    screens: out,
  };
}

// ---------------------------------------------------------------------------

function writeJson(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log(`  wrote ${path.slice(PWA_DIR.length + 1)}`);
}

function collectKeys(node, acc = new Set()) {
  if (Array.isArray(node)) node.forEach((n) => collectKeys(n, acc));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (/Key$/.test(k) && typeof v === 'string') acc.add(v);
      else if (/Keys$/.test(k) && Array.isArray(v)) v.forEach((x) => acc.add(x));
      else collectKeys(v, acc);
    }
  }
  return acc;
}

function main() {
  console.log('Extracting Android content ->', PWA_DIR);
  const dicts = Object.fromEntries(
    Object.entries(LOCALES).map(([loc, rel]) => [loc, parseStringsXml(join(ANDROID_MAIN, rel))]),
  );

  // Locale parity check.
  const [base, ...others] = Object.keys(dicts);
  for (const loc of others) {
    const missing = Object.keys(dicts[base]).filter((k) => !(k in dicts[loc]));
    const extra = Object.keys(dicts[loc]).filter((k) => !(k in dicts[base]));
    if (missing.length || extra.length) {
      throw new Error(`Locale mismatch ${base}/${loc}: missing=${missing} extra=${extra}`);
    }
  }

  for (const [loc, dict] of Object.entries(dicts)) writeJson(join(OUT_I18N, `${loc}.json`), dict);

  const known = new Set(Object.keys(dicts[base]));
  const content = {
    rosary: extractRosary(),
    ninth: extractNinth(),
    prayers: extractPrayers(known),
  };

  // Every key referenced by content must exist in the dictionaries.
  for (const [name, data] of Object.entries(content)) {
    const unknown = [...collectKeys(data)].filter((k) => !known.has(k));
    if (unknown.length) throw new Error(`${name}.json references unknown keys: ${unknown.join(', ')}`);
    writeJson(join(OUT_CONTENT, `${name}.json`), data);
  }

  console.log(`Done: ${known.size} keys x ${Object.keys(dicts).length} locales.`);
}

main();
