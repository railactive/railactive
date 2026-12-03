import { existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const devOnlyFiles = [
  join(rootDir, 'dist', 'data', 'openroads.pmtiles'),
  join(rootDir, 'dist', 'data', 'north_south_greenway_clean.gpkg')
];

for (const filePath of devOnlyFiles) {
  if (existsSync(filePath)) {
    rmSync(filePath, { force: true });
    console.log(`[prune-prod] Removed dev-only asset: ${filePath}`);
  }
}
