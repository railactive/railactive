import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const prodCyclewaySrc = join(rootDir, 'dist', 'data', 'north_south_cycleway.json');
const privateApiDir = join(rootDir, 'api', '_private');
const privateCyclewayDst = join(privateApiDir, 'north_south_cycleway.json');

// Move production dataset behind authenticated /api/data Function so it is not publicly served
if (existsSync(prodCyclewaySrc)) {
  mkdirSync(privateApiDir, { recursive: true });
  copyFileSync(prodCyclewaySrc, privateCyclewayDst);
  console.log(`[prune-prod] Staged protected dataset for /api/data: ${privateCyclewayDst}`);
}

const isDevDeploy = process.argv.includes('--dev');
const filesToPruneFromStatic = [
  ...(isDevDeploy
    ? []
    : [
        join(rootDir, 'dist', 'data', 'openroads.pmtiles'),
        join(rootDir, 'dist', 'data', 'north_south_greenway_clean.gpkg')
      ]),
  join(rootDir, 'dist', 'data', 'north_south_cycleway.json'),
  join(rootDir, 'dist', 'data', 'north_south_corridor.json'),
  join(rootDir, 'dist', 'data', 'north_south_corridor_v2.json')
];

for (const filePath of filesToPruneFromStatic) {
  if (existsSync(filePath)) {
    rmSync(filePath, { force: true });
    console.log(`[prune-prod] Removed from public static dist: ${filePath}`);
  }
}
