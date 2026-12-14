<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { Application } from 'pixi.js';
import { pixiSceneNineSliceProps } from 'pixifact/compiler';
import { NineImage } from 'pixifact/runtime';
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import type { CompilerScenePreviewCache } from '../preview/compilerSceneRuntimePreview';
import type { ProjectFileTreeNode } from '../services/projectFileTree';
import {
    fitSceneCanvasView, panSceneCanvasView, resizeSceneCanvasGeometry,
    type SceneCanvasGeometry, type SceneCanvasPoint, type SceneCanvasResizeHandle,
} from '../preview/sceneCanvasGeometry';

type SliceKey = typeof pixiSceneNineSliceProps[number];
type Slices = Record<SliceKey, number>;
const props = defineProps<{ source: string; slices: Slices; cache: CompilerScenePreviewCache; projectTree: ProjectFileTreeNode }>();
const emit = defineEmits<{ apply: [slices: Slices]; close: [] }>();
const labels: Record<SliceKey, string> = { leftWidth: '左', rightWidth: '右', topHeight: '上', bottomHeight: '下' };
const previewHandles: Record<SceneCanvasResizeHandle, string> = { nw: '左上角', n: '上边', ne: '右上角', e: '右边', se: '右下角', s: '下边', sw: '左下角', w: '左边' };
const dialog = ref<HTMLDialogElement>();
const closeButton = ref<HTMLButtonElement>();
const originalHost = ref<HTMLDivElement>();
const originalCanvas = ref<HTMLCanvasElement>();
const previewHost = ref<HTMLDivElement>();
const draft = reactive<Record<SliceKey, number | string>>({ ...props.slices });
const previewSize = reactive<{ width: number | string; height: number | string }>({ width: 320, height: 180 });
const previewFrame = ref<SceneCanvasGeometry>();
const imageSize = ref<{ width: number; height: number }>();
const view = reactive({ x: 0, y: 0, scale: 1 });
const loading = ref(true);
const error = ref('');
const previousFocus = document.activeElement as HTMLElement | null;
let disposed = false;
let app: Application | undefined;
let image: NineImage | undefined;
let lease: ReturnType<CompilerScenePreviewCache['acquire']> | undefined;
let observer: ResizeObserver | undefined;
let drag: { pointerId: number; target: HTMLElement; key?: SliceKey; x: number; y: number; view: typeof view; slices: typeof draft } | undefined;
let previewResize: { pointerId: number; target: HTMLElement; handle: SceneCanvasResizeHandle; x: number; y: number; scale: number; geometry: SceneCanvasGeometry } | undefined;

const slices = computed(() => Object.fromEntries(pixiSceneNineSliceProps.map((key) => [key, Number(draft[key])])) as Slices);
const validation = computed(() => {
    if (pixiSceneNineSliceProps.some((key) => draft[key] === '' || !Number.isFinite(slices.value[key]) || slices.value[key] < 0)) return '四边切片必须是有限的非负数。';
    if (imageSize.value && (slices.value.leftWidth + slices.value.rightWidth > imageSize.value.width
        || slices.value.topHeight + slices.value.bottomHeight > imageSize.value.height)) return '左右之和不能超过图片宽度，上下之和不能超过图片高度。';
    if ([previewSize.width, previewSize.height].some((value) => value === '' || !Number.isFinite(Number(value)) || Number(value) <= 0)) return '预览宽高必须是有限的正数。';
    return '';
});
const guides = computed(() => {
    if (!imageSize.value) return [];
    const { width, height } = imageSize.value;
    return pixiSceneNineSliceProps.map((key) => {
        const vertical = key === 'leftWidth' || key === 'rightWidth';
        const coordinate = key === 'rightWidth' ? width - slices.value[key] : key === 'bottomHeight' ? height - slices.value[key] : slices.value[key];
        return { key, vertical, style: vertical
            ? { left: `${view.x + coordinate * view.scale}px`, top: `${view.y}px`, height: `${height * view.scale}px` }
            : { left: `${view.x}px`, top: `${view.y + coordinate * view.scale}px`, width: `${width * view.scale}px` } };
    });
});

function fitOriginal(scale?: number) {
    if (!imageSize.value) return;
    const host = originalHost.value!;
    const nextScale = scale ?? Math.min((host.clientWidth - 48) / imageSize.value.width, (host.clientHeight - 48) / imageSize.value.height, 64);
    Object.assign(view, { scale: nextScale, x: (host.clientWidth - imageSize.value.width * nextScale) / 2, y: (host.clientHeight - imageSize.value.height * nextScale) / 2 });
}

function renderPreview() {
    if (disposed || !app || !image) return;
    image.visible = !validation.value;
    if (image.visible) {
        Object.assign(image, slices.value, { width: Number(previewSize.width), height: Number(previewSize.height) });
        const host = previewHost.value!;
        app.renderer.resize(host.clientWidth, host.clientHeight);
        if (!previewResize) {
            image.position.set(0, 0);
            const fitted = fitSceneCanvasView({ width: host.clientWidth - 32, height: host.clientHeight - 32 }, image);
            app.stage.scale.set(fitted.scale);
            app.stage.position.set(fitted.x + 16, fitted.y + 16);
        }
        previewFrame.value = {
            x: app.stage.x + image.x * app.stage.scale.x, y: app.stage.y + image.y * app.stage.scale.y,
            width: image.width * app.stage.scale.x, height: image.height * app.stage.scale.y,
        };
    }
    app.render();
}
watch([slices, validation, () => previewSize.width, () => previewSize.height], renderPreview);

function resizePreview(handle: SceneCanvasResizeHandle, geometry: SceneCanvasGeometry, delta: SceneCanvasPoint) {
    const changes = resizeSceneCanvasGeometry({}, geometry, handle, delta)!;
    const next = { ...geometry, ...Object.fromEntries(changes.map(({ prop, value }) => [prop, value])) };
    image!.position.set(next.x, next.y);
    Object.assign(previewSize, { width: next.width, height: next.height });
    renderPreview();
}

function beginPreviewResize(event: PointerEvent, handle: SceneCanvasResizeHandle) {
    if (event.button !== 0 || loading.value || error.value || validation.value || drag || previewResize) return;
    event.preventDefault();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);
    previewResize = {
        pointerId: event.pointerId, target, handle, x: event.clientX, y: event.clientY, scale: app!.stage.scale.x,
        geometry: { x: 0, y: 0, width: Number(previewSize.width), height: Number(previewSize.height) },
    };
}

function movePreviewResize(event: PointerEvent) {
    if (!previewResize || previewResize.pointerId !== event.pointerId) return;
    resizePreview(previewResize.handle, previewResize.geometry, {
        x: (event.clientX - previewResize.x) / previewResize.scale,
        y: (event.clientY - previewResize.y) / previewResize.scale,
    });
}

function endPreviewResize(event?: PointerEvent, cancel = false) {
    const current = previewResize;
    if (!current || (event && current.pointerId !== event.pointerId)) return;
    previewResize = undefined;
    if (cancel) Object.assign(previewSize, { width: current.geometry.width, height: current.geometry.height });
    if (current.target.hasPointerCapture(current.pointerId)) current.target.releasePointerCapture(current.pointerId);
    renderPreview();
}

function nudgePreview(event: KeyboardEvent, handle: SceneCanvasResizeHandle) {
    if (validation.value || previewResize) return;
    const delta = { x: event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0,
        y: event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0 };
    if (!delta.x && !delta.y) return;
    event.preventDefault();
    resizePreview(handle, { x: 0, y: 0, width: Number(previewSize.width), height: Number(previewSize.height) }, delta);
}

function wheel(event: WheelEvent) {
    if (!imageSize.value || drag) return;
    const bounds = originalHost.value!.getBoundingClientRect();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.height : 1);
    // 切片需要像素级查看，小图允许比场景画布更大的缩放范围。
    const scale = Math.min(64, Math.max(0.01, view.scale * Math.exp(-delta * 0.002)));
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    Object.assign(view, { scale, x: x - (x - view.x) * scale / view.scale, y: y - (y - view.y) * scale / view.scale });
}

function beginDrag(event: PointerEvent, key?: SliceKey) {
    if (event.button !== 0 || !imageSize.value || loading.value || drag || previewResize || (key && validation.value)) return;
    event.preventDefault();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);
    drag = { pointerId: event.pointerId, target, key, x: event.clientX, y: event.clientY, view: { ...view }, slices: { ...draft } };
}

function moveDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!drag.key) {
        Object.assign(view, panSceneCanvasView(drag.view, { x: event.clientX - drag.x, y: event.clientY - drag.y }));
        return;
    }
    const bounds = originalHost.value!.getBoundingClientRect();
    const horizontal = drag.key === 'leftWidth' || drag.key === 'rightWidth';
    const position = horizontal ? (event.clientX - bounds.left - view.x) / view.scale : (event.clientY - bounds.top - view.y) / view.scale;
    setBorder(drag.key, drag.key === 'rightWidth' ? imageSize.value!.width - position : drag.key === 'bottomHeight' ? imageSize.value!.height - position : position);
}

function setBorder(key: SliceKey, value: number) {
    const opposite = { leftWidth: 'rightWidth', rightWidth: 'leftWidth', topHeight: 'bottomHeight', bottomHeight: 'topHeight' } as const;
    const size = key === 'leftWidth' || key === 'rightWidth' ? imageSize.value!.width : imageSize.value!.height;
    draft[key] = Math.max(0, Math.min(Math.floor(size - slices.value[opposite[key]]), Math.round(value)));
}

function endDrag(cancel = false) {
    if (!drag) return;
    if (cancel) {
        Object.assign(draft, drag.slices);
        Object.assign(view, drag.view);
    }
    if (drag.target.hasPointerCapture(drag.pointerId)) drag.target.releasePointerCapture(drag.pointerId);
    drag = undefined;
}

function nudge(event: KeyboardEvent, key: SliceKey) {
    const horizontal = key === 'leftWidth' || key === 'rightWidth';
    const delta = event.key === (horizontal ? 'ArrowRight' : 'ArrowDown') ? 1 : event.key === (horizontal ? 'ArrowLeft' : 'ArrowUp') ? -1 : 0;
    if (!delta || validation.value) return;
    event.preventDefault();
    setBorder(key, slices.value[key] + delta * (key === 'rightWidth' || key === 'bottomHeight' ? -1 : 1));
}

function keydown(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.key === 'Escape') {
        event.preventDefault();
        emit('close');
    } else if ((event.ctrlKey || event.metaKey) && event.code === 'KeyS') event.preventDefault();
}

onMounted(async () => {
    dialog.value!.showModal();
    closeButton.value!.focus();
    lease = props.cache.acquire(props.projectTree, props.source);
    try {
        const texture = await lease.ready;
        if (disposed) return;
        imageSize.value = { width: texture.width, height: texture.height };
        const canvas = originalCanvas.value!;
        const resolution = texture.source.resolution;
        canvas.width = texture.frame.width * resolution;
        canvas.height = texture.frame.height * resolution;
        canvas.getContext('2d')!.drawImage(texture.source.resource as CanvasImageSource,
            texture.frame.x * resolution, texture.frame.y * resolution, canvas.width, canvas.height,
            0, 0, canvas.width, canvas.height);
        await nextTick();
        if (disposed) return;
        const application = new Application();
        try {
            await application.init({ width: previewHost.value!.clientWidth, height: previewHost.value!.clientHeight,
                backgroundAlpha: 0, antialias: true, autoDensity: true, autoStart: false, resolution: Math.min(window.devicePixelRatio || 1, 2) });
        } catch (cause) {
            application.stage.destroy({ children: true });
            throw cause;
        }
        if (disposed) {
            application.destroy({ removeView: true }, { children: true });
            return;
        }
        app = application;
        image = new NineImage({ texture });
        app.stage.addChild(image);
        previewHost.value!.appendChild(app.canvas);
        loading.value = false;
        observer = new ResizeObserver(() => { fitOriginal(); renderPreview(); });
        observer.observe(originalHost.value!);
        observer.observe(previewHost.value!);
        fitOriginal();
        renderPreview();
    } catch (cause) {
        if (!disposed) error.value = `图片预览失败：${cause instanceof Error ? cause.message : String(cause)}`;
    } finally {
        if (!disposed) loading.value = false;
    }
});

onBeforeUnmount(() => {
    disposed = true;
    endDrag();
    endPreviewResize();
    observer?.disconnect();
    app?.destroy({ removeView: true }, { children: true });
    lease?.release();
    dialog.value!.close();
    if (previousFocus?.isConnected) previousFocus.focus();
});
</script>

<template>
  <dialog ref="dialog" class="editor-modal nineimage-slice-dialog" aria-labelledby="nineimage-slice-title" @cancel.prevent="emit('close')" @keydown="keydown" @keyup.stop @pointerdown.stop @pointermove.stop @pointerup.stop>
    <header class="slice-dialog-heading">
      <div><h2 id="nineimage-slice-title">编辑九宫格</h2><small :title="source">{{ source }}<template v-if="imageSize"> · {{ imageSize.width }} × {{ imageSize.height }}</template></small></div>
      <button ref="closeButton" type="button" title="关闭九宫格编辑" aria-label="关闭九宫格编辑" @click="emit('close')"><X :size="16" /></button>
    </header>
    <div class="slice-dialog-panes">
      <section>
        <div class="slice-toolbar"><strong>原图切片</strong><button type="button" :disabled="loading || !!error" data-slice-fit @click="fitOriginal()">适应窗口</button><button type="button" :disabled="loading || !!error" data-slice-actual @click="fitOriginal(1)">100%</button><span>{{ Math.round(view.scale * 100) }}%</span></div>
        <div ref="originalHost" class="slice-viewport slice-original" data-slice-original @wheel.prevent="wheel" @pointerdown="beginDrag($event)" @pointermove="moveDrag" @pointerup="endDrag()" @pointercancel="endDrag(true)" @lostpointercapture="endDrag()">
          <canvas ref="originalCanvas" aria-label="九宫格原图" :style="{ width: `${imageSize?.width ?? 0}px`, height: `${imageSize?.height ?? 0}px`, transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }" />
          <button v-for="guide in guides" :key="guide.key" type="button" class="slice-guide" :class="[guide.vertical ? 'is-vertical' : 'is-horizontal', `slice-${guide.key}`]" :style="guide.style" :data-slice-guide="guide.key" :aria-label="`${labels[guide.key]}切线`" :title="`${labels[guide.key]}：${draft[guide.key]}`" :disabled="loading || !!error || !!validation" @pointerdown.stop="beginDrag($event, guide.key)" @keydown="nudge($event, guide.key)"><span>{{ labels[guide.key] }}</span></button>
        </div>
        <p class="slice-help">拖动切线调整边距 · 滚轮缩放 · 空白处拖动平移</p>
        <div class="slice-inputs">
          <label v-for="key in pixiSceneNineSliceProps" :key="key">{{ labels[key] }}<input v-model="draft[key]" type="number" step="any" min="0" :data-slice-input="key" :aria-label="`${labels[key]}切片`" :disabled="loading || !!error" :aria-invalid="!!validation" /></label>
        </div>
      </section>
      <section>
        <div class="slice-toolbar"><strong>拉伸预览</strong><span>仅用于预览</span></div>
        <div ref="previewHost" class="slice-viewport" data-slice-preview aria-label="九宫格拉伸预览" @pointermove="movePreviewResize" @pointerup="endPreviewResize($event)" @pointercancel="endPreviewResize($event, true)" @lostpointercapture="endPreviewResize($event)">
          <div v-if="previewFrame && !loading && !error && !validation" class="slice-preview-frame" data-slice-preview-frame
            :style="{ left: `${previewFrame.x}px`, top: `${previewFrame.y}px`, width: `${previewFrame.width}px`, height: `${previewFrame.height}px` }">
            <button v-for="(label, handle) in previewHandles" :key="handle" type="button" class="slice-preview-handle" :class="`slice-resize-${handle}`"
              :data-slice-preview-handle="handle" :aria-label="`从${label}调整预览尺寸`" :title="`从${label}调整预览尺寸`"
              :style="{ left: handle.includes('w') ? '0%' : handle.includes('e') ? '100%' : '50%', top: handle.includes('n') ? '0%' : handle.includes('s') ? '100%' : '50%' }"
              @pointerdown="beginPreviewResize($event, handle)" @keydown="nudgePreview($event, handle)" />
          </div>
        </div>
        <p class="slice-help">拖动边框手柄调整预览宽高 · 不修改节点尺寸</p>
        <div class="slice-inputs slice-preview-size">
          <label>宽<input v-model="previewSize.width" data-slice-preview-width aria-label="预览宽度" type="number" step="any" min="0" :disabled="loading || !!error" /></label>
          <label>高<input v-model="previewSize.height" data-slice-preview-height aria-label="预览高度" type="number" step="any" min="0" :disabled="loading || !!error" /></label>
        </div>
      </section>
    </div>
    <p v-if="loading" class="slice-status" role="status">正在加载图片…</p>
    <p v-else-if="error || validation" class="inline-error slice-status" role="alert">{{ error || validation }}</p>
    <footer class="editor-modal-actions"><button type="button" data-slice-cancel @click="emit('close')">取消</button><button type="button" class="primary" data-slice-apply :disabled="loading || !!error || !!validation" @click="emit('apply', slices)">应用</button></footer>
  </dialog>
</template>
