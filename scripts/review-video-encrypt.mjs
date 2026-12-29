// Encrypts the App Review screen recording for one run of «iOS upload → review-video»
// (see scripts/asc-review-video.mjs). The public key is the one the run published as its
// commit status "review-video/<run id>":
//   node scripts/review-video-encrypt.mjs <public key> <recording.mp4> <review-video.bin>
// Then push review-video.bin, alone, to a new branch named review-video-<run id>.
import { readFileSync, writeFileSync } from 'node:fs';
import { encryptFor } from './review-video-crypto.mjs';

const [publicKey, input, output] = process.argv.slice(2);
if (!publicKey || !input || !output) {
  throw new Error('Usage: node scripts/review-video-encrypt.mjs <public key> <recording.mp4> <review-video.bin>');
}
writeFileSync(output, encryptFor(publicKey, readFileSync(input)));
console.log(`Encrypted ${input} into ${output}`);
