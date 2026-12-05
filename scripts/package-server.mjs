import { writeFile } from 'node:fs/promises';

await writeFile(new URL('../server/dist/index.js', import.meta.url), "import './server/index.js';\n");
