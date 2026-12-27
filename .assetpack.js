import { pixiPipes } from '@assetpack/core/pixi';

/** art/ (what the artist hands over) -> public/assets/ (what the game loads). */
export default {
  entry: './art',
  output: './public/assets',
  ignore: ['**/*.psd', '**/*.kra', '**/*.md', '**/.DS_Store'],
  pipes: pixiPipes({
    cacheBust: true,
    resolutions: { default: 1 },
    compression: { png: true, webp: { quality: 86 } },
    texturePacker: { texturePacker: { nameStyle: 'short', removeFileExtension: true, padding: 4 } },
    manifest: { output: './public/assets/manifest.json', createShortcuts: true, trimExtensions: true },
  }),
};
