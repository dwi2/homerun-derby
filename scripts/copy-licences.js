// The published game contains these libraries, so their licences go with it.
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('_site/licences', { recursive: true });
copyFileSync('LICENSE', '_site/LICENSE');
copyFileSync('node_modules/three/LICENSE', '_site/licences/three.txt');
copyFileSync('node_modules/@dimforge/rapier3d/LICENSE', '_site/licences/rapier.txt');
