import fs from 'node:fs';
import path from 'node:path';

const source = path.resolve('dist');
const destination = path.resolve('public');

if (!fs.existsSync(source)) {
  throw new Error('Build folder "dist" does not exist. Run the Vite build first.');
}

fs.cpSync(source, destination, {
  recursive: true,
  force: true,
});

console.log('Frontend build copied to public successfully.');
