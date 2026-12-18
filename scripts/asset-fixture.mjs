// Fixture CC0 generata a codice: icosfera con texture procedurale. Opera originale del progetto, nessuna fonte esterna.
import { Document, NodeIO } from '@gltf-transform/core';
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const out = process.argv[2];
const doc = new Document();
const buf = doc.createBuffer();
const N = 48, pos = [], uv = [], idx = [];
for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
  const th = (i / N) * Math.PI, ph = (j / N) * 2 * Math.PI;
  pos.push(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)); uv.push(j / N, i / N);
}
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
// PNG 128x128 a gradiente, scritto a mano (niente dipendenze)
const W = 128, raw = Buffer.alloc((W * 3 + 1) * W);
for (let y = 0; y < W; y++) { raw[y * (W * 3 + 1)] = 0; for (let x = 0; x < W; x++) { const o = y * (W * 3 + 1) + 1 + x * 3; raw[o] = x * 2; raw[o + 1] = y * 2; raw[o + 2] = 180; } }
const crcT = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4); ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
const tex = doc.createTexture('gradiente').setImage(png).setMimeType('image/png');
const mat = doc.createMaterial('m').setBaseColorTexture(tex);
const prim = doc.createPrimitive().setMaterial(mat)
  .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf))
  .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(uv)).setBuffer(buf))
  .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(buf));
const mesh = doc.createMesh('sfera').addPrimitive(prim);
doc.createScene('s').addChild(doc.createNode('n').setMesh(mesh));
await new NodeIO().write(out, doc);
console.log('fixture', out);
