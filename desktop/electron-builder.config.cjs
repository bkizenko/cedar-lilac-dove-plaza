'use strict';
// electron-builder configuration. Name, appId, version and copyright come from product.json.
// Steam launches the executable straight from a depot folder, so every platform builds an
// unpacked "dir" target; Windows additionally gets nsis and portable for non-Steam testing.
const product = require('./product.json');

module.exports = {
  appId: product.appId,
  productName: product.name,
  copyright: product.copyright,
  executableName: product.executableName,
  artifactName: '${productName}-${version}-${os}-${arch}.${ext}',
  directories: { output: 'dist' },
  files: ['main.mjs', 'preload.cjs', 'brand.mjs', 'product.json', 'lib/**', 'steam/**', 'package.json'],
  extraResources: [{ from: 'game', to: 'game', filter: ['**/*'] }],
  asar: true,
  extraMetadata: { version: product.version },
  win: {
    target: [{ target: 'dir', arch: ['x64'] }, { target: 'nsis', arch: ['x64'] }, { target: 'portable', arch: ['x64'] }],
  },
  nsis: { oneClick: false, allowToChangeInstallationDirectory: true },
  mac: {
    target: [{ target: 'dir', arch: ['universal'] }],
    category: 'public.app-category.games',
  },
  linux: {
    target: [{ target: 'dir', arch: ['x64'] }],
    category: 'Game',
  },
};
