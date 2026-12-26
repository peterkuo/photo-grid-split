// Original minimalist 3x3 grid icon for photo-grid-split (Grid Splitter).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function roundedRectSignedDist(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - hw + r;
  const qy = Math.abs(y - cy) - hh + r;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return out + inside - r;
}

function mix(a, b, t) {
  return Math.round(a + (b - a) * Math.max(0, Math.min(1, t)));
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const bg = [0x2d, 0x5a, 0x48];       // deep moss-slate
  const fg = [0xf5, 0xf3, 0xec];       // warm paper
  const fgAccent = [0xd8, 0xb8, 0x7a]; // subtle golden horizon accent

  const pad = n * 0.21;
  const gap = n * 0.042;
  const cell = (n - pad * 2 - gap * 2) / 3;
  const radius = n * 0.032;

  for (let y = 0; y < n; y++) {
    const rowOffset = y * (n * 3 + 1);
    data[rowOffset] = 0;
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let cov = 0;
      let isAccent = false;

      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const cx = pad + c * (cell + gap) + cell / 2;
          const cy = pad + r * (cell + gap) + cell / 2;
          const d = roundedRectSignedDist(px, py, cx, cy, cell / 2, cell / 2, radius);
          if (d < 0.75) {
            const tileCov = Math.max(0, Math.min(1, 0.75 - d));
            if (tileCov > cov) {
              cov = tileCov;
              // Quiet visual cue: highlight the top-right start/end tile softly
              isAccent = (r === 1 && c === 1);
            }
          }
        }
      }

      const target = isAccent ? fgAccent : fg;
      const idx = rowOffset + 1 + x * 3;
      data[idx] = mix(bg[0], target[0], cov);
      data[idx + 1] = mix(bg[1], target[1], cov);
      data[idx + 2] = mix(bg[2], target[2], cov);
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
