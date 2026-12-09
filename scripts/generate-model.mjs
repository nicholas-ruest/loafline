import { mkdir, writeFile } from 'node:fs/promises';

const tag = (field, wire) => varint((field << 3) | wire);
const varint = (value) => {
  const bytes = [];
  let remaining = BigInt(value);
  while (remaining > 127n) {
    bytes.push(Number((remaining & 127n) | 128n));
    remaining >>= 7n;
  }
  bytes.push(Number(remaining));
  return Uint8Array.from(bytes);
};
const concat = (...parts) => {
  const flat = parts.flatMap((part) => Array.from(part));
  return Uint8Array.from(flat);
};
const bytesField = (field, value) => concat(tag(field, 2), varint(value.length), value);
const stringField = (field, value) => bytesField(field, new TextEncoder().encode(value));
const intField = (field, value) => concat(tag(field, 0), varint(value));
const packedInts = (field, values) => bytesField(field, concat(...values.map(varint)));
const floatBytes = (values) => {
  const buffer = new ArrayBuffer(values.length * 4);
  const view = new DataView(buffer);
  values.forEach((value, index) => view.setFloat32(index * 4, value, true));
  return new Uint8Array(buffer);
};
const dimension = (value) => intField(1, value);
const shape = (values) => concat(...values.map((value) => bytesField(1, dimension(value))));
const tensorType = (dims) => concat(intField(1, 1), bytesField(2, shape(dims)));
const valueInfo = (name, dims) => concat(stringField(1, name), bytesField(2, bytesField(1, tensorType(dims))));
const tensor = (name, dims, values) => concat(
  packedInts(1, dims),
  intField(2, 1),
  stringField(8, name),
  bytesField(9, floatBytes(values))
);
const node = (inputs, outputs, name, opType) => concat(
  ...inputs.map((value) => stringField(1, value)),
  ...outputs.map((value) => stringField(2, value)),
  stringField(3, name),
  stringField(4, opType)
);

const featureWeights = [0.8, -0.35, 0.6, 4.8, -0.9, 0.45];
const weights = [];
for (const weight of featureWeights) {
  for (let point = 0; point < 12; point += 1) weights.push(weight * point / 11);
}
const bias = Array.from({ length: 12 }, () => 0);
const graph = concat(
  bytesField(1, node(['features', 'weights'], ['product'], 'residual-matmul', 'MatMul')),
  bytesField(1, node(['product', 'bias'], ['residuals'], 'residual-bias', 'Add')),
  stringField(2, 'loafline-baseline-residual'),
  bytesField(5, tensor('weights', [6, 12], weights)),
  bytesField(5, tensor('bias', [12], bias)),
  bytesField(11, valueInfo('features', [1, 6])),
  bytesField(12, valueInfo('residuals', [1, 12]))
);
const model = concat(
  intField(1, 8),
  stringField(2, 'Loafline Rust-first build'),
  stringField(3, '0.1.0'),
  bytesField(7, graph),
  bytesField(8, intField(2, 13))
);

await mkdir(new URL('../public/model/', import.meta.url), { recursive: true });
await writeFile(new URL('../public/model/residual.onnx', import.meta.url), model);
console.log(`wrote residual.onnx (${model.length} bytes)`);
