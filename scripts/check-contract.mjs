import { readFile } from 'node:fs/promises';

const rust = await readFile(new URL('../src/lib.rs', import.meta.url), 'utf8');
const generated = await readFile(new URL('../src/generated/contracts.ts', import.meta.url), 'utf8');
const expected = [
  ['SCHEMA_VERSION', /pub const SCHEMA_VERSION: u16 = (\d+);/, /SCHEMA_VERSION = (\d+)/],
  ['CURVE_POINTS', /pub const CURVE_POINTS: usize = (\d+);/, /CURVE_POINTS = (\d+)/],
  ['MAX_INPUT_BYTES', /pub const MAX_INPUT_BYTES: usize = (\d+) \* (\d+);/, /MAX_INPUT_BYTES = (\d+)/]
];
for (const [name, rustPattern, tsPattern] of expected) {
  const rustMatch = rust.match(rustPattern);
  const tsMatch = generated.match(tsPattern);
  if (!rustMatch || !tsMatch) throw new Error(`missing ${name} contract constant`);
  const rustValue = name === 'MAX_INPUT_BYTES' ? Number(rustMatch[1]) * Number(rustMatch[2]) : Number(rustMatch[1]);
  if (rustValue !== Number(tsMatch[1])) throw new Error(`${name} drift: Rust=${rustValue}, TypeScript=${tsMatch[1]}`);
}
console.log('Rust/TypeScript contract constants match');
