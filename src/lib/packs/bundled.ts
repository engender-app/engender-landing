/* The packs that exist, as scripts/sync-packs.mjs copied them from the
   Journal: every data/<cc>/ folder is one pack, pack.json its structure and
   each other file one language's text, named by the language. The same
   reading as the Journal's own src/lib/data/packs.ts. */
import type { BundledPack, Pack, PackTexts } from './packSchema.ts';

const files = import.meta.glob<PackTexts | Pack>('./data/*/*.json', { eager: true, import: 'default' });

export const BUNDLED_PACKS: readonly BundledPack[] = Object.keys(files)
  .filter((path) => path.endsWith('/pack.json'))
  .sort()
  .map((path) => {
    const folder = path.slice(0, -'pack.json'.length);
    const texts: Record<string, PackTexts> = {};
    for (const [file, content] of Object.entries(files)) {
      if (file.startsWith(folder) && file !== path) texts[file.slice(folder.length, -'.json'.length)] = content as PackTexts;
    }
    return { pack: files[path] as Pack, texts };
  });
