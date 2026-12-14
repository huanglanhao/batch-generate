import officialSealTemplateUrl from '../assets/stamps/official-seal-template.png';
import sealFontUrl from '../assets/fonts/电子印章字体_mianfeiziti.com.ttf';
import guobiaoFangSongFontUrl from '../assets/fonts/国标仿宋_mianfeiziti.com.ttf';
import songtiFontUrl from '../assets/fonts/宋体_mianfeiziti.com.ttf';
import xiaoheSongtiExtraLightFontUrl from '../assets/fonts/小合简化体 宋体 Extra Light_mianfeiziti.com.ttf';
import xiaoheSongtiLightFontUrl from '../assets/fonts/小合简化体 宋体 Light_mianfeiziti.com.ttf';
import yongzhongSongtiFontUrl from '../assets/fonts/永中宋体_mianfeiziti.com.ttf';

const DEFAULT_EXPORT_SIZE = 512;
export const DEFAULT_STAMP_COLOR = '#ff2f2f';
const STAMP_COLOR_OPTIONS = [
  { value: '#ff2f2f', label: '红色' },
  { value: '#d7000f', label: '朱红' },
  { value: '#8e1515', label: '深红' },
  { value: '#1d4f91', label: '蓝色' },
  { value: '#1c1c1c', label: '黑色' },
];
const GENERATED_SEAL_TEXT_CENTER_Y_OFFSET = -4;
export const SEAL_DIAMETER_MM = 40;
export const SEAL_FONT_HEIGHT_MM = 6.5;
export const SEAL_MIN_FONT_HEIGHT_MM = (12 * 25.4) / 72;
export const SEAL_TEXT_EDGE_GAP_MM = 0.8;
export const SEAL_ARC_MIN_DEGREES = 250;
export const SEAL_ARC_MAX_DEGREES = 270;
const TEMPLATE_OUTER_DIAMETER_RATIO = 499 / 500;
const TEMPLATE_BORDER_RATIO = 11 / 500;
const GENERATED_SEAL_END_ANGLE_NUDGE_DEGREES = 6;
const GENERATED_SEAL_END_NUDGE_START = 0.72;
const GENERATED_SEAL_EXTREME_END_RELAX_DEGREES = 3.5;
const GENERATED_SEAL_EXTREME_END_START = 0.84;
const DEFAULT_STAMP_FONT_KEY = 'guobiao-fangsong';
const STAMP_FONT_OPTIONS = [
  {
    key: 'guobiao-fangsong',
    label: '国标仿宋',
    family: 'GeneratedGuobiaoFangSongStampFont',
    source: guobiaoFangSongFontUrl,
  },
  {
    key: 'songti',
    label: '宋体',
    family: 'GeneratedSongtiStampFont',
    source: songtiFontUrl,
  },
  {
    key: 'xiaohe-songti-extra-light',
    label: '小合简化体宋体 Extra Light',
    family: 'GeneratedXiaoheSongtiExtraLightStampFont',
    source: xiaoheSongtiExtraLightFontUrl,
  },
  {
    key: 'xiaohe-songti-light',
    label: '小合简化体宋体 Light',
    family: 'GeneratedXiaoheSongtiLightStampFont',
    source: xiaoheSongtiLightFontUrl,
  },
  {
    key: 'yongzhong-songti',
    label: '永中宋体',
    family: 'GeneratedYongzhongSongtiStampFont',
    source: yongzhongSongtiFontUrl,
  },
  {
    key: 'electronic-seal',
    label: '电子印章字体',
    family: 'GeneratedElectronicSealFont',
    source: sealFontUrl,
  },
];

const stampFontReadyPromiseMap = new Map();
const colorizedTemplateUrlCache = new Map();
let sealTemplateImagePromise = null;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

async function loadSealTemplateImage() {
  if (!sealTemplateImagePromise) {
    sealTemplateImagePromise = loadImage(officialSealTemplateUrl);
  }
  return sealTemplateImagePromise;
}

function getStampFontOptionByKey(fontKey = DEFAULT_STAMP_FONT_KEY) {
  return STAMP_FONT_OPTIONS.find((option) => option.key === fontKey)
    || STAMP_FONT_OPTIONS.find((option) => option.key === DEFAULT_STAMP_FONT_KEY)
    || STAMP_FONT_OPTIONS[0];
}

async function ensureSealFontLoaded(fontKey = DEFAULT_STAMP_FONT_KEY) {
  if (typeof document === 'undefined' || !document.fonts || typeof FontFace !== 'function') {
    return;
  }
  const fontOption = getStampFontOptionByKey(fontKey);
  if (!stampFontReadyPromiseMap.has(fontOption.key)) {
    const fontReadyPromise = (async () => {
      const fontFace = new FontFace(
        fontOption.family,
        `url(${fontOption.source}) format("truetype")`,
      );
      const loadedFont = await fontFace.load();
      document.fonts.add(loadedFont);
      await document.fonts.load(`48px ${fontOption.family}`);
    })().catch((error) => {
      stampFontReadyPromiseMap.delete(fontOption.key);
      throw error;
    });
    stampFontReadyPromiseMap.set(fontOption.key, fontReadyPromise);
  }
  await stampFontReadyPromiseMap.get(fontOption.key);
}

export function normalizeStampColor(color) {
  const value = String(color || '').trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(value);
  if (shortMatch) {
    const [red, green, blue] = shortMatch[1].split('');
    return `#${red}${red}${green}${green}${blue}${blue}`.toLowerCase();
  }
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value.toLowerCase();
  return DEFAULT_STAMP_COLOR;
}

export function getStampColorOptions() {
  return STAMP_COLOR_OPTIONS.map((option) => ({ ...option }));
}

function hash01(x, y, seed) {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const v00 = hash01(x0, y0, seed);
  const v10 = hash01(x0 + 1, y0, seed);
  const v01 = hash01(x0, y0 + 1, seed);
  const v11 = hash01(x0 + 1, y0 + 1, seed);
  return v00 * (1 - ux) * (1 - uy)
    + v10 * ux * (1 - uy)
    + v01 * (1 - ux) * uy
    + v11 * ux * uy;
}

function fractalNoise(x, y, seed) {
  let value = 0;
  let amplitude = 0.55;
  let frequency = 1;
  for (let octave = 0; octave < 4; octave += 1) {
    value += amplitude * smoothNoise(x * frequency, y * frequency, seed + octave * 101);
    frequency *= 2;
    amplitude *= 0.5;
  }
  return value;
}

function hashSeed(value) {
  let hash = 2166136261;
  const text = String(value || '');
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 1;
}

function stretchNoise(value, amount) {
  return Math.max(0, Math.min(1, (value - 0.5) * amount + 0.5));
}

export function realisticInkCoverage(x, y, seed = 1) {
  const blotch = stretchNoise(fractalNoise(x / 96, y / 96, seed), 1.9);
  const streak = stretchNoise(fractalNoise(x / 30, y / 48, seed + 23), 1.45);
  const grain = hash01(Math.floor(x / 2), Math.floor(y / 2), seed + 41);
  const pressAngle = ((seed % 997) / 997) * Math.PI * 2;
  const press = Math.sin(x * 0.009 * Math.cos(pressAngle) + y * 0.009 * Math.sin(pressAngle)) * 0.5 + 0.5;
  const pressure = Math.max(0, Math.min(1, blotch * 0.72 + streak * 0.2 + press * 0.08));
  const curved = pressure < 0.46
    ? 0.1 + pressure * 0.78
    : 0.7 + (pressure - 0.46) * 0.7;
  return Math.max(0.06, Math.min(1, curved * (0.95 + grain * 0.07)));
}

export function applyRealisticInk(ctx, width, height, seed = 1) {
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const alpha = data[index + 3];
      if (alpha < 6) continue;
      const coverage = realisticInkCoverage(x, y, seed);
      const normalizedAlpha = alpha / 255;
      const edgeWear = normalizedAlpha > 0.82 ? 1 : (0.7 + normalizedAlpha * 0.32);
      const nextAlpha = alpha * coverage * edgeWear;
      data[index + 3] = Math.max(0, Math.min(255, Math.round(nextAlpha)));
    }
  }
  ctx.putImageData(image, 0, 0);
}

function drawColoredSealTemplate(ctx, templateImage, width, height, color) {
  ctx.drawImage(templateImage, 0, 0, width, height);
  const normalizedColor = normalizeStampColor(color);
  if (normalizedColor === DEFAULT_STAMP_COLOR) return;

  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = normalizedColor;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
}

export async function colorizeSealTemplateUrl(color, { realistic = false } = {}) {
  const normalizedColor = normalizeStampColor(color);
  const useRealisticInk = Boolean(realistic);
  if ((normalizedColor === DEFAULT_STAMP_COLOR && !useRealisticInk) || typeof document === 'undefined') {
    return officialSealTemplateUrl;
  }
  const cacheKey = `${normalizedColor}:${useRealisticInk ? 'realistic' : 'flat'}`;
  if (colorizedTemplateUrlCache.has(cacheKey)) {
    return colorizedTemplateUrlCache.get(cacheKey);
  }

  const templateImage = await loadSealTemplateImage();
  const width = templateImage.naturalWidth || templateImage.width || DEFAULT_EXPORT_SIZE;
  const height = templateImage.naturalHeight || templateImage.height || width;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return officialSealTemplateUrl;

  ctx.clearRect(0, 0, width, height);
  drawColoredSealTemplate(ctx, templateImage, width, height, normalizedColor);
  if (useRealisticInk) applyRealisticInk(ctx, width, height, hashSeed('template'));
  const previewUrl = canvas.toDataURL('image/png');
  colorizedTemplateUrlCache.set(cacheKey, previewUrl);
  return previewUrl;
}

export function normalizeStampText(text) {
  return String(text || '')
    .replace(/\s+/g, '')
    .trim();
}

export function getOfficialSealTemplateUrl() {
  return officialSealTemplateUrl;
}

export function getGeneratedSealFontFamily() {
  return getStampFontOptionByKey(DEFAULT_STAMP_FONT_KEY).family;
}

export function normalizeStampFontKey(fontKey) {
  return getStampFontOptionByKey(fontKey).key;
}

export function getStampFontOptions() {
  return STAMP_FONT_OPTIONS.map((option) => ({
    key: option.key,
    label: option.label,
  }));
}

export function getSealRingMetrics(exportSize) {
  const outerRadius = exportSize * TEMPLATE_OUTER_DIAMETER_RATIO / 2;
  const border = exportSize * TEMPLATE_BORDER_RATIO;
  return {
    outerRadius,
    border,
    innerRadius: outerRadius - border,
  };
}

export function fitSealTextLayout({
  glyphWidthsAtReference,
  referenceFontPx,
  exportSize,
} = {}) {
  const widthsAtReference = Array.isArray(glyphWidthsAtReference) ? glyphWidthsAtReference : [];
  const referenceSize = Math.max(1, Number(referenceFontPx) || 1);
  const canvasSize = Math.max(1, Number(exportSize) || 1);
  const pxPerMm = canvasSize / SEAL_DIAMETER_MM;
  const { innerRadius } = getSealRingMetrics(canvasSize);
  const gapPx = SEAL_TEXT_EDGE_GAP_MM * pxPerMm;
  const maxFontPx = SEAL_FONT_HEIGHT_MM * pxPerMm;
  const minFontPx = SEAL_MIN_FONT_HEIGHT_MM * pxPerMm;

  function evaluate(fontPx) {
    const safeFontPx = Math.max(1, fontPx);
    const widths = widthsAtReference.map((width) => Math.max(1, Number(width) || 1) * safeFontPx / referenceSize);
    const textRadius = Math.max(1, innerRadius - gapPx - (safeFontPx / 2));
    const glyphSum = widths.reduce((sum, width) => sum + width, 0);
    const gapCount = Math.max(0, widths.length - 1);
    let tracking = safeFontPx * 0.04;
    let total = glyphSum + (gapCount * tracking);
    let arcDegrees = textRadius > 0 ? (total / textRadius) * (180 / Math.PI) : 0;
    if (arcDegrees < SEAL_ARC_MIN_DEGREES && gapCount > 0) {
      const targetLength = textRadius * (SEAL_ARC_MIN_DEGREES * Math.PI / 180);
      tracking = Math.max(0, (targetLength - glyphSum) / gapCount);
      total = glyphSum + (gapCount * tracking);
      arcDegrees = SEAL_ARC_MIN_DEGREES;
    }
    return {
      fontPx: safeFontPx,
      textRadius,
      tracking,
      arcDegrees,
      widths,
    };
  }

  let chosen = evaluate(maxFontPx);
  if (chosen.arcDegrees > SEAL_ARC_MAX_DEGREES) {
    let low = minFontPx;
    let high = maxFontPx;
    let bestFit = null;
    for (let step = 0; step < 18; step += 1) {
      const mid = (low + high) / 2;
      const candidate = evaluate(mid);
      if (candidate.arcDegrees > SEAL_ARC_MAX_DEGREES) {
        high = mid;
      } else {
        low = mid;
        bestFit = candidate;
      }
    }
    chosen = bestFit || evaluate(minFontPx);
  }

  return chosen;
}

export function buildArcTextLayout(text, exportSize = DEFAULT_EXPORT_SIZE) {
  const characters = Array.from(normalizeStampText(text));
  const referenceFontPx = Math.max(1, Number(exportSize) || DEFAULT_EXPORT_SIZE);
  const fitted = fitSealTextLayout({
    glyphWidthsAtReference: characters.map(() => referenceFontPx),
    referenceFontPx,
    exportSize: referenceFontPx,
  });
  const arcSpanDegrees = fitted.arcDegrees;
  const startAngle = (270 - (arcSpanDegrees / 2)) * (Math.PI / 180);
  const angleStep = characters.length <= 1
    ? 0
    : (arcSpanDegrees * (Math.PI / 180)) / (characters.length - 1);

  return {
    characters,
    fontSize: fitted.fontPx,
    radius: fitted.textRadius,
    tracking: fitted.tracking,
    arcSpanDegrees,
    startAngle,
    angleStep,
  };
}

function buildMeasuredArcGlyphLayout(ctx, characters, textRadius, tracking = 0) {
  if (!characters.length || !textRadius) return [];

  const glyphWidths = characters.map((character) => {
    const measuredWidth = Number(ctx.measureText(character).width) || 0;
    return Math.max(1, measuredWidth);
  });
  const letterSpacing = Math.max(0, Number(tracking) || 0);
  const totalArcLength = glyphWidths.reduce((sum, width) => sum + width, 0)
    + (Math.max(0, characters.length - 1) * letterSpacing);

  let currentArcOffset = -totalArcLength / 2;

  return characters.map((character, index) => {
    const glyphWidth = glyphWidths[index];
    const arcCenterOffset = currentArcOffset + (glyphWidth / 2);
    const normalizedOffset = totalArcLength <= 0 ? 0 : (arcCenterOffset / (totalArcLength / 2));
    const endZoneProgress = clamp(
      (Math.abs(normalizedOffset) - GENERATED_SEAL_END_NUDGE_START) / (1 - GENERATED_SEAL_END_NUDGE_START),
      0,
      1,
    );
    const endAngleNudge = (Math.PI / 180)
      * GENERATED_SEAL_END_ANGLE_NUDGE_DEGREES
      * -Math.sign(normalizedOffset)
      * (endZoneProgress ** 1.4);
    const extremeEndProgress = clamp(
      (Math.abs(normalizedOffset) - GENERATED_SEAL_EXTREME_END_START)
        / (1 - GENERATED_SEAL_EXTREME_END_START),
      0,
      1,
    );
    const extremeEndRelax = (Math.PI / 180)
      * GENERATED_SEAL_EXTREME_END_RELAX_DEGREES
      * Math.sign(normalizedOffset)
      * (extremeEndProgress ** 1.2);
    const angle = (-Math.PI / 2)
      + (arcCenterOffset / textRadius)
      + endAngleNudge
      + extremeEndRelax;
    currentArcOffset += glyphWidth + letterSpacing;
    return {
      character,
      angle,
    };
  });
}

export async function generateStampPreviewUrl({
  text,
  fontKey = DEFAULT_STAMP_FONT_KEY,
  color = DEFAULT_STAMP_COLOR,
  realistic = false,
  size = DEFAULT_EXPORT_SIZE,
} = {}) {
  const normalizedText = normalizeStampText(text);
  if (!normalizedText) return '';

  const normalizedFontKey = normalizeStampFontKey(fontKey);
  const normalizedColor = normalizeStampColor(color);
  const fontOption = getStampFontOptionByKey(normalizedFontKey);
  await ensureSealFontLoaded(normalizedFontKey);
  const templateImage = await loadSealTemplateImage();
  const exportSize = Math.max(128, Math.round(Number(size) || DEFAULT_EXPORT_SIZE));
  const scale = exportSize / Math.max(1, templateImage.naturalWidth || templateImage.width || DEFAULT_EXPORT_SIZE);
  const canvas = document.createElement('canvas');
  canvas.width = exportSize;
  canvas.height = exportSize;

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, exportSize, exportSize);
  drawColoredSealTemplate(ctx, templateImage, exportSize, exportSize, normalizedColor);

  const characters = Array.from(normalizedText);
  const centerX = exportSize / 2;
  const centerY = (exportSize / 2) + (GENERATED_SEAL_TEXT_CENTER_Y_OFFSET * scale);
  const referenceFontPx = exportSize;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${referenceFontPx}px "${fontOption.family}", "Microsoft YaHei", sans-serif`;
  const fitted = fitSealTextLayout({
    glyphWidthsAtReference: characters.map((character) => Math.max(1, ctx.measureText(character).width)),
    referenceFontPx,
    exportSize,
  });
  ctx.fillStyle = normalizedColor;
  ctx.font = `${fitted.fontPx}px "${fontOption.family}", "Microsoft YaHei", sans-serif`;
  const glyphLayout = buildMeasuredArcGlyphLayout(
    ctx,
    characters,
    fitted.textRadius,
    fitted.tracking,
  );

  glyphLayout.forEach(({ character, angle }) => {
    const x = centerX + Math.cos(angle) * fitted.textRadius;
    const y = centerY + Math.sin(angle) * fitted.textRadius;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + (Math.PI / 2));
    ctx.fillText(character, 0, 0);
    ctx.restore();
  });

  ctx.restore();
  if (realistic) applyRealisticInk(ctx, exportSize, exportSize, hashSeed(normalizedText));
  return canvas.toDataURL('image/png');
}
