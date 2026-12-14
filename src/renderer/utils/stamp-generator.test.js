import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STAMP_COLOR,
  SEAL_ARC_MAX_DEGREES,
  SEAL_ARC_MIN_DEGREES,
  SEAL_DIAMETER_MM,
  SEAL_FONT_HEIGHT_MM,
  SEAL_MIN_FONT_HEIGHT_MM,
  SEAL_TEXT_EDGE_GAP_MM,
  buildArcTextLayout,
  getSealRingMetrics,
  realisticInkCoverage,
  getStampColorOptions,
  getStampFontOptions,
  normalizeStampColor,
  normalizeStampFontKey,
  normalizeStampText,
} from './stamp-generator';

describe('stamp generator', () => {
  it('removes whitespace from stamp text', () => {
    expect(normalizeStampText('  中山 悟然 \n 电子商务有限公司  ')).toBe('中山悟然电子商务有限公司');
  });

  it('sizes a 40mm seal with 6.5mm text on a 250 to 270 degree arc', () => {
    const exportSize = 512;
    const pxPerMm = exportSize / SEAL_DIAMETER_MM;
    const shortLayout = buildArcTextLayout('中山公司', exportSize);
    const longLayout = buildArcTextLayout('中'.repeat(16), exportSize);
    const { innerRadius } = getSealRingMetrics(exportSize);

    expect(shortLayout.characters).toEqual(['中', '山', '公', '司']);
    expect(shortLayout.fontSize).toBeCloseTo(SEAL_FONT_HEIGHT_MM * pxPerMm, 5);
    expect(shortLayout.arcSpanDegrees).toBeCloseTo(SEAL_ARC_MIN_DEGREES, 5);
    expect((innerRadius - (shortLayout.radius + shortLayout.fontSize / 2)) / pxPerMm).toBeCloseTo(SEAL_TEXT_EDGE_GAP_MM, 5);
    expect(longLayout.characters).toHaveLength(16);
    expect(longLayout.fontSize).toBeLessThan(shortLayout.fontSize);
    expect(longLayout.fontSize).toBeGreaterThanOrEqual(SEAL_MIN_FONT_HEIGHT_MM * pxPerMm - 0.05);
    expect(longLayout.arcSpanDegrees).toBeLessThanOrEqual(SEAL_ARC_MAX_DEGREES + 0.05);
    expect(longLayout.angleStep).toBeGreaterThan(0);
  });

  it('normalizes stamp font keys and exposes selectable font options', () => {
    expect(normalizeStampFontKey('electronic-seal')).toBe('electronic-seal');
    expect(normalizeStampFontKey('guobiao-fangsong')).toBe('guobiao-fangsong');
    expect(normalizeStampFontKey('songti')).toBe('songti');
    expect(normalizeStampFontKey('xiaohe-songti-extra-light')).toBe('xiaohe-songti-extra-light');
    expect(normalizeStampFontKey('xiaohe-songti-light')).toBe('xiaohe-songti-light');
    expect(normalizeStampFontKey('yongzhong-songti')).toBe('yongzhong-songti');
    expect(normalizeStampFontKey('unknown')).toBe('guobiao-fangsong');
    expect(getStampFontOptions()).toEqual([
      { key: 'guobiao-fangsong', label: '国标仿宋' },
      { key: 'songti', label: '宋体' },
      { key: 'xiaohe-songti-extra-light', label: '小合简化体宋体 Extra Light' },
      { key: 'xiaohe-songti-light', label: '小合简化体宋体 Light' },
      { key: 'yongzhong-songti', label: '永中宋体' },
      { key: 'electronic-seal', label: '电子印章字体' },
    ]);
  });

  it('varies realistic ink coverage while keeping the same spot stable', () => {
    const samples = [];
    for (let y = 0; y < 80; y += 4) {
      for (let x = 0; x < 80; x += 4) {
        samples.push(realisticInkCoverage(x, y, 7));
      }
    }
    const min = Math.min(...samples);
    const max = Math.max(...samples);
    const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;

    expect(realisticInkCoverage(12, 28, 7)).toBe(realisticInkCoverage(12, 28, 7));
    expect(realisticInkCoverage(12, 28, 7)).not.toBe(realisticInkCoverage(12, 28, 8));
    expect(max - min).toBeGreaterThan(0.45);
    expect(mean).toBeGreaterThan(0.35);
    expect(mean).toBeLessThan(0.9);
    expect(min).toBeGreaterThan(0);
    expect(max).toBeLessThanOrEqual(1);
  });

  it('keeps the current seal red as the default stamp color', () => {
    expect(DEFAULT_STAMP_COLOR).toBe('#ff2f2f');
    expect(normalizeStampColor('#ff2f2f')).toBe('#ff2f2f');
    expect(normalizeStampColor('#FF2F2F')).toBe('#ff2f2f');
    expect(normalizeStampColor('#abc')).toBe('#aabbcc');
    expect(normalizeStampColor('red')).toBe('#ff2f2f');
    expect(normalizeStampColor('')).toBe('#ff2f2f');
    expect(getStampColorOptions()[0]).toEqual({ value: '#ff2f2f', label: '红色' });
  });
});
