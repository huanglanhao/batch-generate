/* @vitest-environment jsdom */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import {
  buildBootstrapStamp,
  buildBootstrapTemplate,
  useAppStore,
} from './app-store';

describe('app store bootstrap defaults', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    window.alert = vi.fn();
    window.applicationFormApi = {
      selectOutputDir: vi.fn(),
      capturePreviewPage: vi.fn(),
      writeExportImages: vi.fn(),
      saveConfig: vi.fn(),
      pushExportHistory: vi.fn(),
    };
  });

  it('restores document typography defaults on bootstrap', () => {
    const template = buildBootstrapTemplate({
      title: '自定义申请书',
      fontFamily: '"SimHei", sans-serif',
      fontSize: 12,
      textColor: '#ff0000',
      contentHtml: '<div><span style="font-size: 12px; color: #ff0000;">自定义内容</span></div>',
      textBox: {
        x: 12,
        y: 34,
        width: 320,
        height: 56,
      },
    });

    expect(template.title).toBe('自定义申请书');
    expect(template.fontFamily).toBe('"CustomGuoBiaoFangSong", "GBFangSong", "FangSong GB2312", FangSong, STFangsong, serif');
    expect(template.fontSize).toBe(18);
    expect(template.textColor).toBe('#111111');
    expect(template.contentHtml).toContain('font-size: 12px;');
    expect(template.contentHtml).toContain('color: rgb(255, 0, 0);');
    expect(template.contentHtml).toContain('自定义内容');
    expect(template.textBox).toEqual({
      x: 12,
      y: 34,
      width: 320,
      height: 56,
    });
  });

  it('restores default stamp box while keeping the selected stamp image', () => {
    const stamp = buildBootstrapStamp({
      source: 'generated',
      imagePath: '/tmp/company-stamp.png',
      content: '中山悟然电子商务有限公司',
      fontKey: 'guobiao-fangsong',
      randomizePosition: true,
      randomSeedNonce: 3,
      box: {
        x: 1,
        y: 2,
        width: 3,
        height: 4,
      },
    });

    expect(stamp.source).toBe('generated');
    expect(stamp.imagePath).toBe('/tmp/company-stamp.png');
    expect(stamp.content).toBe('中山悟然电子商务有限公司');
    expect(stamp.fontKey).toBe('guobiao-fangsong');
    expect(stamp.color).toBe('#ff2f2f');
    expect(stamp.previewUrl).toBe('');
    expect(stamp.randomizePosition).toBe(true);
    expect(stamp.randomSeedNonce).toBe(3);
    expect(stamp.box).toEqual({
      x: 416,
      y: 268,
      width: 210,
      height: 210,
    });
  });

  it('migrates the previous default stamp font to 国标仿宋', () => {
    const stamp = buildBootstrapStamp({
      source: 'upload',
      imagePath: '/tmp/company-stamp.png',
      fontKey: 'electronic-seal',
    });

    expect(stamp.fontKey).toBe('guobiao-fangsong');
    expect(stamp.color).toBe('#ff2f2f');
  });

  it('keeps a chosen stamp color and falls back to the current red', () => {
    expect(buildBootstrapStamp({ color: '#1D4F91' }).color).toBe('#1d4f91');
    expect(buildBootstrapStamp({ color: '#abc' }).color).toBe('#aabbcc');
    expect(buildBootstrapStamp({ color: 'blue' }).color).toBe('#ff2f2f');
  });

  it('exports documents through the preview capture pipeline', async () => {
    const store = useAppStore();
    store.records = [
      { rowIndex: 2, name: '张三' },
      { rowIndex: 3, name: '李四' },
    ];
    store.exportSettings = {
      format: 'png',
      width: 2480,
      height: 3508,
      jpegQuality: 100,
    };

    window.applicationFormApi.selectOutputDir.mockResolvedValue('/tmp/output');
    window.applicationFormApi.capturePreviewPage
      .mockResolvedValueOnce('data:image/png;base64,AAA')
      .mockResolvedValueOnce('data:image/png;base64,BBB');
    window.applicationFormApi.writeExportImages.mockResolvedValue({
      outputDir: '/tmp/output',
      files: ['/tmp/output/张三.png', '/tmp/output/李四.png'],
    });
    window.applicationFormApi.saveConfig.mockResolvedValue({
      template: store.template,
      stamp: {
        source: store.stamp.source,
        imagePath: store.stamp.imagePath,
        content: store.stamp.content,
        fontKey: store.stamp.fontKey,
        randomizePosition: store.stamp.randomizePosition,
        randomSeedNonce: store.stamp.randomSeedNonce,
        box: store.stamp.box,
      },
      outputDir: '/tmp/output',
      exportSettings: store.exportSettings,
    });
    window.applicationFormApi.pushExportHistory.mockResolvedValue([]);

    await store.exportDocuments();

    expect(window.applicationFormApi.capturePreviewPage).toHaveBeenCalledTimes(2);
    expect(window.applicationFormApi.capturePreviewPage).toHaveBeenNthCalledWith(1, expect.objectContaining({
      pageName: '张三',
      pageNumber: 1,
      exportSettings: {
        format: 'png',
        width: 2480,
        height: 3508,
        jpegQuality: 100,
      },
    }));
    expect(window.applicationFormApi.capturePreviewPage).toHaveBeenNthCalledWith(2, expect.objectContaining({
      pageName: '李四',
      pageNumber: 2,
      exportSettings: {
        format: 'png',
        width: 2480,
        height: 3508,
        jpegQuality: 100,
      },
    }));
    expect(window.applicationFormApi.writeExportImages).toHaveBeenCalledWith({
      outputDir: '/tmp/output',
      items: [
        { fileName: '张三.png', dataUrl: 'data:image/png;base64,AAA' },
        { fileName: '李四.png', dataUrl: 'data:image/png;base64,BBB' },
      ],
    });
  });

  it('exports the current document when no names or stamp are imported', async () => {
    const store = useAppStore();
    store.records = [];
    store.stamp = {
      ...store.stamp,
      imagePath: '',
      previewUrl: '',
    };
    store.template = {
      ...store.template,
      title: '登录手机号码修改申请书',
    };
    store.exportSettings = {
      format: 'jpg',
      width: 2480,
      height: 3508,
      jpegQuality: 100,
    };

    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 14, 22, 24, 30));

    window.applicationFormApi.selectOutputDir.mockResolvedValue('/tmp/output');
    window.applicationFormApi.capturePreviewPage.mockResolvedValue('data:image/jpeg;base64,CCC');
    window.applicationFormApi.writeExportImages.mockResolvedValue({
      outputDir: '/tmp/output',
      files: ['/tmp/output/20261214222430.jpg'],
    });
    window.applicationFormApi.saveConfig.mockResolvedValue({
      template: store.template,
      stamp: store.stamp,
      outputDir: '/tmp/output',
      exportSettings: store.exportSettings,
    });
    window.applicationFormApi.pushExportHistory.mockResolvedValue([]);

    await store.exportDocuments();

    expect(window.applicationFormApi.capturePreviewPage).toHaveBeenCalledTimes(1);
    expect(window.applicationFormApi.capturePreviewPage).toHaveBeenCalledWith(expect.objectContaining({
      pageName: '',
      pageNumber: 1,
      stamp: expect.objectContaining({
        imagePath: '',
        previewUrl: '',
      }),
    }));
    expect(window.applicationFormApi.writeExportImages).toHaveBeenCalledWith({
      outputDir: '/tmp/output',
      items: [
        { fileName: '20261214222430.jpg', dataUrl: 'data:image/jpeg;base64,CCC' },
      ],
    });

    vi.useRealTimers();
  });

  it('saves generated stamp only after explicit confirmation', async () => {
    const store = useAppStore();
    window.applicationFormApi.saveConfig.mockResolvedValue({
      template: store.template,
      stamp: {
        source: 'generated',
        imagePath: '',
        content: '中山悟然电子商务有限公司',
        fontKey: 'guobiao-fangsong',
        color: '#1d4f91',
        randomizePosition: false,
        randomSeedNonce: 0,
        box: store.stamp.box,
      },
      outputDir: '',
      exportSettings: store.exportSettings,
    });

    const saved = await store.saveGeneratedStamp(
      '中山悟然电子商务有限公司',
      'data:image/png;base64,SEAL',
      'guobiao-fangsong',
      '#1d4f91',
    );

    expect(saved).toBe(true);
    expect(store.stamp.source).toBe('generated');
    expect(store.stamp.content).toBe('中山悟然电子商务有限公司');
    expect(store.stamp.fontKey).toBe('guobiao-fangsong');
    expect(store.stamp.color).toBe('#1d4f91');
    expect(store.stamp.previewUrl).toBe('data:image/png;base64,SEAL');
    expect(window.applicationFormApi.saveConfig).toHaveBeenCalledWith(expect.objectContaining({
      stamp: expect.objectContaining({
        source: 'generated',
        content: '中山悟然电子商务有限公司',
        fontKey: 'guobiao-fangsong',
        color: '#1d4f91',
        imagePath: '',
      }),
    }));
  });

  it('persists the selected stamp color', async () => {
    const store = useAppStore();
    window.applicationFormApi.saveConfig.mockImplementation(async (payload) => ({
      template: store.template,
      stamp: payload.stamp,
      outputDir: '',
      exportSettings: store.exportSettings,
    }));

    await store.setStampColor('#1D4F91');

    expect(store.stamp.color).toBe('#1d4f91');
    expect(window.applicationFormApi.saveConfig).toHaveBeenCalledWith(expect.objectContaining({
      stamp: expect.objectContaining({
        color: '#1d4f91',
      }),
    }));
  });

  it('persists the realistic stamp ink option', async () => {
    const store = useAppStore();
    window.applicationFormApi.saveConfig.mockImplementation(async (payload) => ({
      template: store.template,
      stamp: payload.stamp,
      outputDir: '',
      exportSettings: store.exportSettings,
    }));

    await store.setStampRealistic(true);

    expect(store.stamp.realistic).toBe(true);
    expect(window.applicationFormApi.saveConfig).toHaveBeenCalledWith(expect.objectContaining({
      stamp: expect.objectContaining({
        realistic: true,
      }),
    }));
  });

  it('imports one page name per non-empty line', () => {
    const store = useAppStore();
    store.workbookPath = '/tmp/old.xlsx';
    store.matchedColumnName = 'template_name';
    store.activePageIndex = 3;

    expect(store.importNamesFromText('  店铺甲  \n\n店铺乙\r\n   \n店铺丙')).toBe(true);
    expect(store.records).toEqual([
      { rowIndex: 1, name: '店铺甲' },
      { rowIndex: 2, name: '店铺乙' },
      { rowIndex: 3, name: '店铺丙' },
    ]);
    expect(store.workbookPath).toBe('');
    expect(store.matchedColumnName).toBe('');
    expect(store.activePageIndex).toBe(0);
    expect(store.importNamesFromText(' \n  ')).toBe(false);
    expect(store.records).toHaveLength(3);
  });

  it('keeps the current names when the workbook dialog is cancelled', async () => {
    const store = useAppStore();
    store.records = [{ rowIndex: 1, name: '店铺甲' }];
    window.applicationFormApi.selectExcelFile = vi.fn().mockResolvedValue(null);
    window.applicationFormApi.parseWorkbook = vi.fn();

    await expect(store.importWorkbook()).resolves.toBe(false);
    expect(window.applicationFormApi.parseWorkbook).not.toHaveBeenCalled();
    expect(store.records).toEqual([{ rowIndex: 1, name: '店铺甲' }]);
  });
});
