const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const Store = require('electron-store');

const DEFAULT_CONFIG = {
  template: {
    title: '登录手机号码修改申请书',
    fontFamily: '"CustomGuoBiaoFangSong", "GBFangSong", "FangSong GB2312", FangSong, STFangsong, serif',
    fontSize: 18,
    textColor: '#111111',
    contentHtml: '{{name}}',
    textBox: {
      x: 160,
      y: 220,
      width: 320,
      height: 56,
    },
  },
  stamp: {
    source: 'upload',
    imagePath: '',
    content: '',
    fontKey: 'guobiao-fangsong',
    color: '#ff2f2f',
    realistic: false,
    randomizePosition: false,
    box: {
      x: 416,
      y: 268,
      width: 210,
      height: 210,
    },
  },
  outputDir: '',
  exportSettings: {
    format: 'png',
    width: 2480,
    height: 3508,
    jpegQuality: 100,
  },
  exportHistory: [],
};

const storeRoot = app.isPackaged
  ? app.getPath('userData')
  : path.join(app.getAppPath(), '.runtime-data');

fs.mkdirSync(storeRoot, { recursive: true });

const store = new Store({
  cwd: storeRoot,
  name: 'application-form-config',
  defaults: DEFAULT_CONFIG,
});

function getConfig() {
  const storedTemplate = store.get('template') || {};
  const storedStamp = store.get('stamp') || {};
  const storedExportSettings = store.get('exportSettings') || {};
  return {
    template: {
      ...DEFAULT_CONFIG.template,
      textBox: {
        ...DEFAULT_CONFIG.template.textBox,
        ...(storedTemplate.textBox || {}),
      },
    },
    stamp: {
      ...DEFAULT_CONFIG.stamp,
      ...storedStamp,
      fontKey: storedStamp.fontKey === 'electronic-seal'
        ? DEFAULT_CONFIG.stamp.fontKey
        : (storedStamp.fontKey || DEFAULT_CONFIG.stamp.fontKey),
      color: storedStamp.color || DEFAULT_CONFIG.stamp.color,
      realistic: Boolean(storedStamp.realistic),
      box: {
        ...DEFAULT_CONFIG.stamp.box,
        ...(storedStamp.box || {}),
      },
    },
    outputDir: store.get('outputDir') || '',
    exportSettings: {
      ...DEFAULT_CONFIG.exportSettings,
      ...storedExportSettings,
    },
    exportHistory: Array.isArray(store.get('exportHistory')) ? store.get('exportHistory') : [],
  };
}

function saveConfig(payload = {}) {
  const current = getConfig();
  const next = {
    template: {
      textBox: {
        ...current.template.textBox,
        ...((payload.template || {}).textBox || {}),
      },
    },
    stamp: {
      source: payload.stamp?.source ?? current.stamp.source,
      imagePath: payload.stamp?.imagePath ?? current.stamp.imagePath,
      content: payload.stamp?.content ?? current.stamp.content,
      fontKey: payload.stamp?.fontKey ?? current.stamp.fontKey,
      color: payload.stamp?.color ?? current.stamp.color,
      realistic: payload.stamp?.realistic ?? current.stamp.realistic,
      randomizePosition: payload.stamp?.randomizePosition ?? current.stamp.randomizePosition,
      box: {
        ...current.stamp.box,
        ...((payload.stamp || {}).box || {}),
      },
    },
    outputDir: payload.outputDir ?? current.outputDir,
    exportSettings: {
      ...current.exportSettings,
      ...(payload.exportSettings || {}),
    },
    exportHistory: current.exportHistory,
  };
  store.set('template', { textBox: next.template.textBox });
  store.set('stamp', next.stamp);
  store.set('outputDir', next.outputDir);
  store.set('exportSettings', next.exportSettings);
  return getConfig();
}

function pushExportHistory(item) {
  const current = getConfig();
  const history = [item, ...current.exportHistory].slice(0, 30);
  store.set('exportHistory', history);
  return history;
}

module.exports = {
  DEFAULT_CONFIG,
  getConfig,
  saveConfig,
  pushExportHistory,
};
