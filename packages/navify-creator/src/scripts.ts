import fs from 'fs'
import path from 'path'
import { ICustomAppSettings, IExtensionSettings } from './helpers/models'
import buildCustomApp from './buildCustomApp'
import buildExtension from './buildExtension'
import { externalGlobalPlugin } from 'esbuild-plugin-external-global'
const postCssPlugin = require("esbuild-plugin-postcss2");
const autoprefixer = require("autoprefixer");

const build = async (watch: boolean, minify: boolean, outDirectory?: string, inDirectory?: string) => {
  if (!inDirectory) inDirectory = './src';
  const settingsPath = path.join(inDirectory, 'settings.json');
  if (!fs.existsSync(settingsPath)) {
    throw new Error(`Missing settings file: ${settingsPath}`);
  }

  const settings: ICustomAppSettings & IExtensionSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
  if (!settings.nameId || !/^[a-z][a-z0-9_-]*$/.test(settings.nameId)) {
    throw new Error('settings.json must contain a valid nameId.');
  }
  const isExtension = !Object.keys(settings).includes("icon");
  const id = settings.nameId.replace(/\-/g, 'D');
  
  if (isExtension) {
    console.log("Extension detected");
  } else {
    console.log("Custom App detected");
  }
  
  if (!outDirectory) {
    const navifyResult = require('child_process').spawnSync('navify', ['-c'], { encoding: 'utf8' });
    if (navifyResult.error || navifyResult.status !== 0) {
      throw new Error('Navify was not found on PATH. Install Navify or pass --out to choose an output folder.');
    }
    const navifyDirectory = path.dirname(navifyResult.stdout.trim());
    if (isExtension) {
      outDirectory = path.join(navifyDirectory, "Extensions");
    } else {
      outDirectory = path.join(navifyDirectory, "CustomApps", settings.nameId);
    }
  }

  if (!fs.existsSync(outDirectory)){
    fs.mkdirSync(outDirectory, { recursive: true });
  }

  const esbuildOptions = {
    platform: 'browser',
    external: ['react', 'react-dom'],
    bundle: true,
    globalName: id,
    plugins: [
      postCssPlugin.default({
        plugins: [autoprefixer],
        modules: {
          generateScopedName: `[name]__[local]___[hash:base64:5]_${id}`
        },
      }),
      externalGlobalPlugin({
        'react': 'Navify.React',
        'react-dom': 'Navify.ReactDOM',
      })
    ],
  }

  if (isExtension) {
    await buildExtension(settings, outDirectory, watch, esbuildOptions, minify, inDirectory);
  } else {
    await buildCustomApp(settings, outDirectory, watch, esbuildOptions, minify, inDirectory);
  }
  

  if (watch) {
    console.log('Watching...');
  }
};

export { build };
