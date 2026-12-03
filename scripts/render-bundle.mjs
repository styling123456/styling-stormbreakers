// Package only the runtime files for the Render service that uses the official Node image.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const destination = process.argv[2];
if (!destination) throw new Error('Usage: node scripts/render-bundle.mjs /path/to/game.b64');
const compressed = execFileSync('tar', ['-czf', '-', 'dist', 'dist-server/server.mjs'], {
  env: { ...process.env, COPYFILE_DISABLE: '1' },
  maxBuffer: 2 * 1024 * 1024,
});
const text = compressed.toString('base64');
if (text.length > 1024 * 1024) throw new Error('The bundle exceeds the Render secret-file limit.');
writeFileSync(resolve(destination), text);
console.log(
  text.length + ' bytes · SHA256 ' + createHash('sha256').update(compressed).digest('hex'),
);
