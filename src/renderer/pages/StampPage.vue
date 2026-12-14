<script setup>
import { computed, ref, watch } from 'vue';
import DocumentPreviewCard from '../components/DocumentPreviewCard.vue';
import { useAppStore } from '../stores/app-store';
import {
  colorizeSealTemplateUrl,
  generateStampPreviewUrl,
  getOfficialSealTemplateUrl,
  getStampColorOptions,
  getStampFontOptions,
  normalizeStampColor,
  normalizeStampFontKey,
  normalizeStampText,
} from '../utils/stamp-generator';

const appStore = useAppStore();
const generatedStampContent = ref(appStore.stamp.content || '');
const selectedStampFontKey = ref(normalizeStampFontKey(appStore.stamp.fontKey));
const selectedStampColor = ref(normalizeStampColor(appStore.stamp.color));
const previewGeneratedStamp = ref(null);
const officialSealTemplateUrl = getOfficialSealTemplateUrl();
const tintedSealTemplateUrl = ref(officialSealTemplateUrl);
const stampFontOptions = getStampFontOptions();
const stampColorOptions = getStampColorOptions();
let stampPreviewRequestId = 0;
let stampColorInputTimer = null;
const selectedStampFontLabel = computed(() => {
  const normalizedFontKey = normalizeStampFontKey(selectedStampFontKey.value);
  return stampFontOptions.find((option) => option.key === normalizedFontKey)?.label || '国标仿宋';
});
const selectedStampColorLabel = computed(() => {
  const normalizedColor = normalizeStampColor(selectedStampColor.value);
  return stampColorOptions.find((option) => option.value === normalizedColor)?.label || `自定义 ${normalizedColor}`;
});
const isCustomStampColor = computed(() => (
  !stampColorOptions.some((option) => option.value === normalizeStampColor(selectedStampColor.value))
));

const stampFileLabel = computed(() => {
  if (appStore.stamp.source === 'generated' && appStore.stamp.previewUrl) {
    return '当前使用文字生成印章';
  }
  return appStore.stamp.imagePath || '未导入盖章图片';
});
const hasGeneratedPreview = computed(() => Boolean(previewGeneratedStamp.value?.previewUrl));
const stampPreviewMeta = computed(() => {
  const colorLabel = `当前颜色：${selectedStampColorLabel.value}`;
  if (!hasGeneratedPreview.value) return colorLabel;
  return `当前字体：${selectedStampFontLabel.value} · ${colorLabel}`;
});

watch(
  () => appStore.stamp.content,
  (nextValue) => {
    if (!previewGeneratedStamp.value) {
      generatedStampContent.value = nextValue || '';
    }
  },
);

watch(
  () => appStore.stamp.fontKey,
  (nextValue) => {
    if (!previewGeneratedStamp.value) {
      selectedStampFontKey.value = normalizeStampFontKey(nextValue);
    }
  },
  { immediate: true },
);

watch(
  () => appStore.stamp.color,
  (nextValue) => {
    if (!previewGeneratedStamp.value) {
      selectedStampColor.value = normalizeStampColor(nextValue);
    }
  },
  { immediate: true },
);

watch(
  [selectedStampColor, () => appStore.stamp.realistic],
  async ([nextColor, nextRealistic]) => {
    const requestColor = normalizeStampColor(nextColor);
    const requestRealistic = Boolean(nextRealistic);
    const nextUrl = await colorizeSealTemplateUrl(requestColor, { realistic: requestRealistic });
    if (normalizeStampColor(selectedStampColor.value) !== requestColor) return;
    if (Boolean(appStore.stamp.realistic) !== requestRealistic) return;
    tintedSealTemplateUrl.value = nextUrl;
  },
  { immediate: true },
);

watch(selectedStampFontKey, async (nextValue, previousValue) => {
  if (!generatedStampContent.value || nextValue === previousValue) return;
  if (!previewGeneratedStamp.value) return;
  await refreshGeneratedPreview();
});

function handleRandomizePositionChange(event) {
  appStore.setStampRandomizePosition(event.target.checked);
}

async function handleRealisticChange(event) {
  const enabled = event.target.checked;
  try {
    await appStore.setStampRealistic(enabled);
    await refreshGeneratedPreview();
  } catch (error) {
    window.alert(`更新仿真效果失败：${error?.message || '未知错误'}`);
  }
}

async function handleSelectStampFile() {
  previewGeneratedStamp.value = null;
  await appStore.selectStampFile();
}

async function handleClearStamp() {
  previewGeneratedStamp.value = null;
  await appStore.clearStampFile();
}

async function refreshGeneratedPreview() {
  if (!previewGeneratedStamp.value || !generatedStampContent.value) return;
  const requestId = ++stampPreviewRequestId;
  const normalizedText = normalizeStampText(generatedStampContent.value);
  const normalizedFontKey = normalizeStampFontKey(selectedStampFontKey.value);
  const normalizedColor = normalizeStampColor(selectedStampColor.value);
  const previewUrl = await generateStampPreviewUrl({
    text: normalizedText,
    fontKey: normalizedFontKey,
    color: normalizedColor,
    realistic: appStore.stamp.realistic,
  });
  if (requestId !== stampPreviewRequestId || !normalizedText) return;
  previewGeneratedStamp.value = {
    content: normalizedText,
    fontKey: normalizedFontKey,
    color: normalizedColor,
    previewUrl,
  };
}

function handleStampColorInput(event) {
  selectedStampColor.value = normalizeStampColor(event.target.value);
  window.clearTimeout(stampColorInputTimer);
  stampColorInputTimer = window.setTimeout(() => {
    refreshGeneratedPreview();
  }, 80);
}

async function commitStampColor(color) {
  const normalizedColor = normalizeStampColor(color);
  selectedStampColor.value = normalizedColor;
  window.clearTimeout(stampColorInputTimer);
  try {
    await refreshGeneratedPreview();
    await appStore.setStampColor(normalizedColor);
  } catch (error) {
    window.alert(`更新盖章颜色失败：${error?.message || '未知错误'}`);
  }
}

async function handlePasteStampContent() {
  try {
    const clipboardText = window.applicationFormApi?.readClipboardText
      ? await window.applicationFormApi.readClipboardText()
      : (await navigator.clipboard?.readText?.() || '');
    const nextValue = String(clipboardText || '').trim();
    if (!nextValue) {
      window.alert('剪贴板中没有可粘贴的文字');
      return;
    }
    generatedStampContent.value = nextValue;
  } catch (error) {
    window.alert(`粘贴失败：${error?.message || '未知错误'}`);
  }
}

async function handleGenerateStamp() {
  const normalizedText = normalizeStampText(generatedStampContent.value);
  if (!normalizedText) {
    window.alert('请输入盖章内容');
    return;
  }
  const normalizedFontKey = normalizeStampFontKey(selectedStampFontKey.value);
  const normalizedColor = normalizeStampColor(selectedStampColor.value);
  try {
    const previewUrl = await generateStampPreviewUrl({
      text: normalizedText,
      fontKey: normalizedFontKey,
      color: normalizedColor,
      realistic: appStore.stamp.realistic,
    });
    previewGeneratedStamp.value = {
      content: normalizedText,
      fontKey: normalizedFontKey,
      color: normalizedColor,
      previewUrl,
    };
    selectedStampFontKey.value = normalizedFontKey;
    selectedStampColor.value = normalizedColor;
    generatedStampContent.value = normalizedText;
    await appStore.saveGeneratedStamp(normalizedText, previewUrl, normalizedFontKey, normalizedColor);
  } catch (error) {
    window.alert(`生成盖章失败：${error?.message || '未知错误'}`);
  }
}

async function handleSaveGeneratedStamp() {
  if (!previewGeneratedStamp.value?.previewUrl) {
    window.alert('请先生成盖章预览');
    return;
  }
  try {
    const filePath = await window.applicationFormApi.saveGeneratedStampImage({
      fileName: previewGeneratedStamp.value.content,
      dataUrl: previewGeneratedStamp.value.previewUrl,
    });
    if (!filePath) return;
    appStore.showNotification(`印章 PNG 已保存：${filePath}`);
  } catch (error) {
    window.alert(`保存生成印章失败：${error?.message || '未知错误'}`);
  }
}
</script>

<template>
  <div class="page-grid page-grid-wide">
    <section class="panel card-stack">
      <div class="section-title-row">
        <div>
          <h2>印章资源</h2>
          <p class="stamp-resource-desc">建议导入透明背景 PNG。实际画框与定位操作已整合到“文档生成工作台”页面。</p>
        </div>

      </div>

      <div class="info-box info-box-inline stamp-file-box">
        <span class="info-label">印章文件</span>
        <strong class="stamp-file-path">{{ stampFileLabel }}</strong>
        <button
          v-if="appStore.stamp.previewUrl || appStore.stamp.imagePath"
          type="button"
          class="stamp-file-remove-btn"
          title="清空当前印章"
          aria-label="清空当前印章"
          @click="handleClearStamp"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M9 3h6l1 2h4v2H4V5h4l1-2Zm1 7h2v7h-2v-7Zm4 0h2v7h-2v-7ZM7 10h2v7H7v-7Zm-1 10h12l1-12H5l1 12Z"
              fill="currentColor"
            />
          </svg>
        </button>
      </div>

      <section class="stamp-config-card">
        <div class="stamp-generator-header">
          <div>
            <h3>盖章配置</h3>
            <p>单独设置印章在页面中的显示位置、尺寸与导入资源。</p>
          </div>
        </div>

        <div class="field-grid two-columns stamp-config-grid">
          <label class="field-item">
            <span>X 坐标</span>
            <input v-model.number="appStore.stamp.box.x" type="number" />
          </label>
          <label class="field-item">
            <span>Y 坐标</span>
            <input v-model.number="appStore.stamp.box.y" type="number" />
          </label>
          <label class="field-item">
            <span>宽度</span>
            <input v-model.number="appStore.stamp.box.width" type="number" />
          </label>
          <label class="field-item">
            <span>高度</span>
            <input v-model.number="appStore.stamp.box.height" type="number" />
          </label>
        </div>

        <label class="field-checkbox stamp-config-checkbox">
          <input
            :checked="appStore.stamp.randomizePosition"
            type="checkbox"
            @change="handleRandomizePositionChange"
          />
          <span>盖章在框内随机位置显示，取消勾选则居中显示</span>
        </label>

        <div class="section-actions stamp-actions">
          <button class="primary-btn" @click="handleSelectStampFile">导入盖章</button>
          <button class="primary-btn stamp-save-btn" @click="appStore.persistConfig">保存盖章配置</button>
        </div>
      </section>

      <section class="stamp-generator-card">
        <div class="stamp-generator-header">
          <div>
            <h3>盖章生成</h3>
            <p>输入企业名称后，可直接生成环绕五角星的电子印章。</p>
          </div>
          <span class="stamp-source-pill">
            {{ hasGeneratedPreview ? '当前为本地预览' : (appStore.stamp.source === 'generated' ? '当前使用生成印章' : '当前使用导入印章') }}
          </span>
        </div>

        <div class="field-item stamp-generator-input">
          <span>盖章内容</span>
          <div class="stamp-content-input-wrap">
            <input
              v-model.trim="generatedStampContent"
              type="text"
              placeholder="请输入盖章内容，例如：中山XX电子商务有限公司"
            />
            <button
              type="button"
              class="stamp-paste-btn"
              title="粘贴"
              aria-label="粘贴剪贴板内容"
              @click="handlePasteStampContent"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M9 3h6a2 2 0 0 1 2 2h1a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h1a2 2 0 0 1 2-2Zm0 2a1 1 0 0 0 0 2h6a1 1 0 1 0 0-2H9Zm-3 4v10h12V7h-1v1a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V7H6Z"
                />
              </svg>
            </button>
          </div>
        </div>

        <label class="field-item stamp-font-field">
          <span>盖章字体</span>
          <div class="stamp-font-select-wrap">
            <select v-model="selectedStampFontKey" class="stamp-font-select">
              <option
                v-for="option in stampFontOptions"
                :key="option.key"
                :value="option.key"
              >
                {{ option.label }}
              </option>
            </select>
          </div>
        </label>

        <div class="field-item stamp-color-field">
          <span>盖章颜色</span>
          <div class="stamp-color-palette" role="group" aria-label="盖章颜料盘">
            <button
              v-for="option in stampColorOptions"
              :key="option.value"
              type="button"
              class="stamp-color-swatch"
              :class="{ 'is-selected': selectedStampColor === option.value }"
              :style="{ backgroundColor: option.value }"
              :title="option.label"
              :aria-label="option.label"
              :aria-pressed="selectedStampColor === option.value"
              @click="commitStampColor(option.value)"
            >
              <svg v-if="selectedStampColor === option.value" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12.5 9.2 17 19 7" />
              </svg>
            </button>
            <label
              class="stamp-color-custom"
              :class="{ 'is-selected': isCustomStampColor }"
              title="自定义颜色"
            >
              <input
                :value="selectedStampColor"
                type="color"
                aria-label="自定义盖章颜色"
                @input="handleStampColorInput"
                @change="commitStampColor($event.target.value)"
              />
            </label>
            <span class="stamp-color-value">{{ selectedStampColorLabel }}</span>
          </div>
        </div>

        <label class="field-checkbox stamp-realistic-checkbox">
          <input
            :checked="appStore.stamp.realistic"
            type="checkbox"
            @change="handleRealisticChange"
          />
          <span>仿真，墨迹深浅不均匀，更接近真实盖章</span>
        </label>

        <div class="stamp-template-preview-card">
          <span class="stamp-template-label">{{ hasGeneratedPreview ? '本地预览' : '原始模版' }}</span>
          <span class="stamp-template-meta">{{ stampPreviewMeta }}</span>
          <img
            :src="previewGeneratedStamp?.previewUrl || tintedSealTemplateUrl"
            :alt="hasGeneratedPreview ? '本地预览生成印章' : '电子印章模版'"
          />
        </div>

        <div class="section-actions stamp-generate-actions">
          <button class="primary-btn" @click="handleGenerateStamp">生成盖章</button>
          <button class="primary-btn stamp-preview-save-btn" :disabled="!hasGeneratedPreview" @click="handleSaveGeneratedStamp">导出PNG印章</button>
        </div>
      </section>
    </section>

    <DocumentPreviewCard
      :page-name="appStore.records[0]?.name || '示例名称'"
      :page-number="1"
      :template="appStore.template"
      :stamp="appStore.stamp"
      :scale="0.62"
      show-rulers
    />
  </div>
</template>

<style scoped>
.page-grid-wide {
  grid-template-columns: minmax(100px, 1fr) minmax(0, 1fr);
}

.card-stack {
  gap: 16px;
}

.field-grid.two-columns {
  gap: 12px;
}

.field-item {
  gap: 6px;
}

.field-item span {
  font-size: 13px;
}

.field-item input {
  padding: 10px 14px;
  font-size: 13px;
}

.stamp-file-box {
  padding: 12px 14px;
  grid-template-columns: 96px minmax(0, 1fr) auto;
}

.stamp-generator-card {
  display: grid;
  gap: 12px;
  padding: 16px;
  border: 1px solid rgba(92, 116, 180, 0.12);
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(248, 251, 255, 0.96), rgba(242, 247, 255, 0.92));
}

.stamp-config-card {
  display: grid;
  gap: 12px;
  padding: 16px;
  border: 1px solid rgba(92, 116, 180, 0.12);
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(248, 251, 255, 0.96), rgba(242, 247, 255, 0.92));
}

.stamp-generator-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.stamp-generator-header h3 {
  margin: 0 0 2px;
  font-size: 15px;
  color: #1f2a44;
}

.stamp-generator-header p {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  color: #6a7592;
}

.stamp-resource-desc {
  font-size: 11px;
  line-height: 1.45;
}

.stamp-source-pill {
  flex: none;
  padding: 5px 8px;
  border-radius: 999px;
  background: rgba(59, 93, 201, 0.12);
  color: #3b5dc9;
  font-size: 11px;
  font-weight: 600;
}

.stamp-content-input-wrap {
  position: relative;
}

.stamp-generator-input input {
  min-height: 42px;
  padding-right: 44px;
}

.stamp-paste-btn {
  position: absolute;
  top: 50%;
  right: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #3b5dc9;
  transform: translateY(-50%);
  transition: background 0.2s ease, color 0.2s ease;
}

.stamp-paste-btn:hover {
  background: rgba(59, 93, 201, 0.12);
  color: #27417b;
}

.stamp-paste-btn svg {
  width: 18px;
  height: 18px;
}

.stamp-font-field,
.stamp-color-field {
  gap: 8px;
}

.stamp-color-palette {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid rgba(76, 99, 155, 0.2);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(241, 246, 255, 0.95));
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.92),
    0 10px 24px rgba(59, 93, 201, 0.1);
}

.stamp-color-swatch,
.stamp-color-custom {
  flex: none;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgba(23, 32, 51, 0.16);
  cursor: pointer;
}

.stamp-color-swatch {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.stamp-color-swatch svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: #fff;
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.stamp-color-swatch.is-selected,
.stamp-color-custom.is-selected {
  box-shadow: 0 0 0 2px #fff, 0 0 0 4px #3258d6;
}

.stamp-color-swatch:focus-visible,
.stamp-color-custom:focus-within {
  outline: none;
  box-shadow: 0 0 0 2px #fff, 0 0 0 4px #3258d6;
}

.stamp-color-custom {
  position: relative;
  background: conic-gradient(#ff2f2f, #ffd000, #21c45a, #2f6bff, #9b4dff, #ff2f2f);
}

.stamp-color-custom input {
  position: absolute;
  inset: 3px;
  width: calc(100% - 6px);
  height: calc(100% - 6px);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}

.stamp-color-custom input::-webkit-color-swatch-wrapper {
  padding: 0;
}

.stamp-color-custom input::-webkit-color-swatch {
  border: 0;
  border-radius: 50%;
}

.stamp-color-value {
  min-width: 0;
  margin-left: auto;
  color: #51607d;
  font-size: 12px;
  font-weight: 600;
}

.stamp-font-select-wrap {
  position: relative;
}

.stamp-font-select-wrap::after {
  content: '';
  position: absolute;
  top: 50%;
  right: 16px;
  width: 8px;
  height: 8px;
  border-right: 2px solid #5470c6;
  border-bottom: 2px solid #5470c6;
  pointer-events: none;
  transform: translateY(-65%) rotate(45deg);
}

.stamp-font-select {
  width: 100%;
  min-height: 44px;
  padding: 0 40px 0 14px;
  border: 1px solid rgba(76, 99, 155, 0.2);
  border-radius: 14px;
  appearance: none;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(241, 246, 255, 0.95));
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.92),
    0 10px 24px rgba(59, 93, 201, 0.1);
  color: #1f2a44;
  font-size: 13px;
  font-weight: 600;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.stamp-font-select:hover {
  border-color: rgba(59, 93, 201, 0.4);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 14px 28px rgba(59, 93, 201, 0.14);
}

.stamp-font-select:focus {
  outline: none;
  border-color: rgba(50, 88, 214, 0.62);
  box-shadow:
    0 0 0 4px rgba(50, 88, 214, 0.12),
    0 14px 28px rgba(59, 93, 201, 0.16);
}

.stamp-template-preview-card {
  display: grid;
  gap: 8px;
  justify-items: center;
  padding: 10px;
  border: 1px solid rgba(92, 116, 180, 0.12);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.72);
}

.stamp-template-label {
  font-size: 11px;
  font-weight: 600;
  color: #51607d;
}

.stamp-template-meta {
  font-size: 10px;
  color: #7d8aa6;
}

.stamp-template-preview-card img {
  width: 152px;
  height: 152px;
  object-fit: contain;
}

.stamp-file-path {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}

.stamp-file-remove-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid rgba(225, 82, 82, 0.24);
  border-radius: 10px;
  background: rgba(225, 82, 82, 0.08);
  color: #d14343;
  cursor: pointer;
  transition: background 0.2s ease, transform 0.2s ease;
}

.stamp-file-remove-btn:hover {
  background: rgba(225, 82, 82, 0.16);
  transform: translateY(-1px);
}

.stamp-file-remove-btn svg {
  width: 16px;
  height: 16px;
}

.stamp-actions {
  align-items: flex-start;
}

.stamp-config-grid {
  margin-top: 4px;
}

.stamp-actions .primary-btn,
.stamp-generate-actions .primary-btn {
  min-height: 32px;
  padding: 6px 14px;
  font-size: 13px;
  border-radius: 12px;
}

.stamp-generate-actions {
  justify-content: flex-start;
  gap: 10px;
}

.stamp-preview-save-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  box-shadow: none;
}

.stamp-save-btn {
  padding: 4px 12px;
  align-self: flex-start;
  line-height: 1;
}

.field-checkbox {
  gap: 8px;
  margin-top: 12px;
  font-size: 13px;
}

.stamp-config-checkbox,
.stamp-realistic-checkbox {
  margin-top: 0;
}
</style>
