// Run the installed WeChat React renderer and Taro DOM, including native tap priority.
// Only platform APIs and component-name exports are replaced; React/Context/style propagation are real.
import { createRequire, Module } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { build } from 'esbuild'

const require = createRequire(import.meta.url)
const appRoot = fileURLToPath(new URL('../..', import.meta.url))
const apiSource = `
  export const storage = new Map(); export const tabStyles = []; export const hideListeners = new Set();
  export const modals = []; export const toasts = []; export const requests = []; let failWrites = false; let confirmation = true;
  let report = null; export const setReport = value => { report = value };
  export const setWriteFailure = value => { failWrites = value }; export const setConfirmation = value => { confirmation = value };
  export const useDidShow = () => {}; export const useDidHide = () => {};
  const api = {
    getStorageSync: key => storage.get(key), setStorageSync: (key, value) => { if (failWrites) throw new Error('storage unavailable'); storage.set(key, value) },
    removeStorageSync: key => storage.delete(key),
    onAppHide: fn => hideListeners.add(fn), offAppHide: fn => hideListeners.delete(fn),
    setTabBarStyle: value => { tabStyles.push(value); return Promise.resolve() }, setTabBarItem: () => Promise.resolve(),
    getSystemInfoSync: () => ({ windowWidth: 375 }), nextTick: fn => setTimeout(fn, 0),
    pxTransform: value => value + 'rpx',
    getImageInfo: async () => ({ width: 100, height: 100 }), removeSavedFile: async () => {},
    request: options => { requests.push(options); return Object.assign(Promise.resolve({ statusCode: 200, data: { state: 'succeeded', result: report } }), { abort: () => {} }) },
    showToast: value => toasts.push(value),
    showModal: options => { modals.push(options); const result = { confirm: confirmation, cancel: !confirmation }; if (options.success) options.success(result); return Promise.resolve(result) }
  }; export default api;
`
const result = await build({
  stdin: { contents: `
    export { default as React } from 'react';
    export * as renderer from '@tarojs/react';
    export * as runtime from '@tarojs/runtime';
    export { hooks } from '@tarojs/shared';
    export * as api from '@tarojs/taro';
    export { AppProvider, useApp } from './src/store/AppContext';
    export { default as SettingsSheet } from './src/components/SettingsSheet';
    export { default as PageShell } from './src/components/PageShell';
    export { THEMES } from './src/constants';
    export { default as CustomScheduleCard } from './src/components/CustomScheduleCard';
    export { default as Schedule } from './src/pages/schedule';
    export { default as Timetable } from './src/pages/index';
    export { default as Stats } from './src/pages/stats';
    export { default as AddCourseSheet } from './src/components/AddCourseSheet';
    export * as storageUtils from './src/utils/storage';
    export { installBundledTimetable } from './src/utils/bundledImport';
    export { IMPORT_ID, IMPORTED_COURSES, IMPORTED_SEMESTER } from './scripts/fixtures/timetable';
  `, resolveDir: appRoot, loader: 'tsx' },
  absWorkingDir: appRoot, bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic',
  define: { 'process.env.TARO_ENV': '"weapp"', 'process.env.TARO_PLATFORM': '"mini"', 'process.env.NODE_ENV': '"development"', 'SERVICE_BASE_URL': '"http://127.0.0.1:8787"',
    ...Object.fromEntries(['ENABLE_INNER_HTML', 'ENABLE_ADJACENT_HTML', 'ENABLE_SIZE_APIS', 'ENABLE_TEMPLATE_CONTENT', 'ENABLE_CLONE_NODE', 'ENABLE_CONTAINS', 'ENABLE_MUTATION_OBSERVER'].map(key => [key, 'false'])) },
  external: ['react', 'react/jsx-runtime', 'react-reconciler', 'react-reconciler/*'],
  logLevel: 'silent',
  plugins: [{ name: 'native-fixture', setup(builder) {
    builder.onResolve({ filter: /^@timetable-data$/ }, () => ({ path: path.join(appRoot, 'scripts/fixtures/timetable.ts') }))
    builder.onResolve({ filter: /^react-dom$/ }, () => ({ path: require.resolve('@tarojs/react') }))
    builder.onResolve({ filter: /^@tarojs\/taro$/ }, () => ({ path: 'taro-api', namespace: 'fixture' }))
    builder.onResolve({ filter: /^@tarojs\/components$/ }, () => ({ path: 'components', namespace: 'fixture' }))
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: name }) => ({ contents: name === 'taro-api' ? apiSource :
      `export const View='view', Text='text', Image='image', ScrollView='scroll-view', Canvas='canvas', Slider='slider', Input='input', Textarea='textarea', Picker='picker', Switch='switch';`, loader: 'js' }))
    builder.onLoad({ filter: /\.(scss|png)$/ }, ({ path: name }) => ({ contents: `export default ${JSON.stringify(name)}`, loader: 'js' }))
  } }]
})
const fixtureModule = new Module(path.join(appRoot, 'scripts', 'native-fixture.cjs'))
fixtureModule.filename = path.join(appRoot, 'scripts', 'native-fixture.cjs')
fixtureModule.paths = Module._nodeModulePaths(appRoot)
fixtureModule._compile(result.outputFiles[0].text, fixtureModule.filename)
export const { React, renderer, runtime, hooks, api, AppProvider, useApp, SettingsSheet, PageShell, THEMES, CustomScheduleCard, Schedule, Timetable, Stats, AddCourseSheet, storageUtils, installBundledTimetable, IMPORT_ID, IMPORTED_COURSES, IMPORTED_SEMESTER } = fixtureModule.exports
