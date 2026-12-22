import path from 'node:path'
import config from '../../../../tsconfig.base.json' with { type: 'json' }

// The declaration bundler resolves inherited paths relative to the package tsconfig.
const declarationAliases = Object.fromEntries(
  Object.entries(config.compilerOptions.paths)
    .filter(([name]) => name.startsWith('@pubstudio/'))
    .map(([name, [file]]) => [
      name,
      path.resolve(import.meta.dirname, '../../../../', file),
    ]),
)

export const declarationOptions = {
  // Let API Extractor use its own lib files because TypeScript 7 ships a native compiler.
  bundleTypes: { invokeOptions: { typescriptCompilerFolder: undefined } },
  pathsToAliases: false,
  aliases: declarationAliases,
}
