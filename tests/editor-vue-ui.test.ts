import { DOMWrapper, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h, markRaw, ref, shallowRef, watch } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Application, Assets, Texture, TextureSource } from 'pixi.js';
import { NineImage } from 'pixifact/runtime';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { parseSceneTemplate, type SceneTemplateInterface } from 'pixifact/compiler';
import EditorApp from '../apps/editor/src/EditorApp.vue';
import AssetsPanel from '../apps/editor/src/panels/AssetsPanel.vue';
import HierarchyPanel from '../apps/editor/src/panels/HierarchyPanel.vue';
import InspectorPanel from '../apps/editor/src/panels/InspectorPanel.vue';
import NineImageSliceDialog from '../apps/editor/src/components/NineImageSliceDialog.vue';
import { SceneDocument } from '../apps/editor/src/document/SceneDocument';
import { createSceneAssetNode, duplicateSceneNode } from '../apps/editor/src/document/sceneTree';
import { useEditorUiStore } from '../apps/editor/src/stores/editorUi';
import { CompilerScenePreviewCache } from '../apps/editor/src/preview/compilerSceneRuntimePreview';
import { createEditorProjectTree } from '../apps/editor/src/services/editorApi';

const sliceProjectTree = createEditorProjectTree({
    name: 'NineImageProject', root: '/demo', scenes: [], images: ['assets/panel.png'],
    files: [{ kind: 'image', path: 'assets/panel.png' }],
});

describe('NineImage slice dialog', () => {
    const initialSlices = { leftWidth: 10, rightWidth: 12, topHeight: 8, bottomHeight: 6 };
    let texture: Texture;
    let applications: Application[];
    let caches: CompilerScenePreviewCache[];
    let wrappers: ReturnType<typeof mount>[];
    let drawImage: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        texture = new Texture({ source: new TextureSource({ width: 96, height: 64, resolution: 2, resource: document.createElement('canvas') }) });
        applications = [];
        caches = [];
        wrappers = [];
        drawImage = vi.fn();
        vi.spyOn(Assets, 'load').mockResolvedValue(texture);
        vi.spyOn(Assets, 'unload').mockResolvedValue();
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300, toJSON() {} });
        vi.spyOn(HTMLElement.prototype, 'setPointerCapture').mockImplementation(() => {});
        vi.spyOn(HTMLElement.prototype, 'hasPointerCapture').mockReturnValue(false);
        vi.spyOn(Application.prototype, 'init').mockImplementation(async function (this: Application) {
            Object.defineProperty(this, 'renderer', { configurable: true, value: { canvas: document.createElement('canvas'), resize: vi.fn(), render: vi.fn() } });
            applications.push(this);
        });
        vi.spyOn(Application.prototype, 'destroy').mockImplementation(function (this: Application) {
            this.stage.destroy({ children: true });
            this.canvas.remove();
        });
    });

    afterEach(async () => {
        for (const wrapper of wrappers) wrapper.unmount();
        for (const cache of caches) await cache.clear();
        texture.destroy(true);
        vi.restoreAllMocks();
    });

    async function open(slices = initialSlices) {
        const cache = markRaw(new CompilerScenePreviewCache());
        caches.push(cache);
        const wrapper = mount(NineImageSliceDialog, { attachTo: document.body, props: { source: 'assets/panel.png', slices, cache, projectTree: sliceProjectTree } });
        wrappers.push(wrapper);
        await flushPromises();
        return { wrapper, cache };
    }

    function input(wrapper: ReturnType<typeof mount>, key: string) { return wrapper.get(`[data-slice-input="${key}"]`); }

    it('shares the texture, draws physical pixels, and updates a runtime NineImage without document events', async () => {
        const { wrapper, cache } = await open();
        const shared = cache.acquire(sliceProjectTree, 'assets/panel.png');
        expect(await shared.ready).toBe(texture);
        expect(Assets.load).toHaveBeenCalledOnce();
        expect(drawImage).toHaveBeenCalledWith(texture.source.resource, 0, 0, 192, 128, 0, 0, 192, 128);
        const image = applications[0].stage.children[0] as NineImage;
        expect(image).toBeInstanceOf(NineImage);
        expect([image.width, image.height]).toEqual([320, 180]);
        await input(wrapper, 'leftWidth').setValue('20.5');
        await wrapper.get('[data-slice-preview-width]').setValue('500');
        expect(image.leftWidth).toBe(20.5);
        expect(image.width).toBe(500);
        expect(wrapper.emitted('apply')).toBeUndefined();
        await wrapper.get('[data-slice-apply]').trigger('click');
        expect(wrapper.emitted('apply')).toEqual([[{ ...initialSlices, leftWidth: 20.5 }]]);
        wrapper.unmount();
        wrappers.pop();
        expect(texture.destroyed).toBe(false);
        expect(Assets.unload).not.toHaveBeenCalled();
        shared.release();
    });

    it('converts guide drags after pan and pointer-centred zoom and measures right and bottom from the far edge', async () => {
        const { wrapper } = await open();
        const host = wrapper.get('[data-slice-original]');
        await wrapper.get('[data-slice-actual]').trigger('click');
        await host.trigger('pointerdown', { pointerId: 1, button: 0, clientX: 0, clientY: 0 });
        await host.trigger('pointermove', { pointerId: 1, clientX: 30, clientY: 20 });
        await host.trigger('pointerup', { pointerId: 1 });
        await host.trigger('wheel', { clientX: 182, clientY: 138, deltaY: -Math.log(2) / 0.002 });
        // The image origin is (182, 138), scale is 2 after zooming around its origin.
        const right = wrapper.get('[data-slice-guide="rightWidth"]');
        await right.trigger('pointerdown', { pointerId: 2, button: 0, clientX: 350, clientY: 160 });
        await host.trigger('pointermove', { pointerId: 2, clientX: 342, clientY: 160 });
        await host.trigger('pointerup', { pointerId: 2 });
        expect((input(wrapper, 'rightWidth').element as HTMLInputElement).value).toBe('16');
        const bottom = wrapper.get('[data-slice-guide="bottomHeight"]');
        await bottom.trigger('pointerdown', { pointerId: 3, button: 0, clientX: 200, clientY: 254 });
        await host.trigger('pointermove', { pointerId: 3, clientX: 200, clientY: 246 });
        await host.trigger('pointerup', { pointerId: 3 });
        expect((input(wrapper, 'bottomHeight').element as HTMLInputElement).value).toBe('10');
        await wrapper.get('[data-slice-guide="leftWidth"]').trigger('pointerdown', { pointerId: 4, button: 0, clientX: 202, clientY: 150 });
        await host.trigger('pointermove', { pointerId: 4, clientX: -1000, clientY: 150 });
        expect((input(wrapper, 'leftWidth').element as HTMLInputElement).value).toBe('0');
        await host.trigger('pointercancel', { pointerId: 4 });
        expect((input(wrapper, 'leftWidth').element as HTMLInputElement).value).toBe('10');
    });

    it('resizes the stretch preview through eight handles in logical units without fitting during the drag', async () => {
        const { wrapper } = await open();
        const host = wrapper.get('[data-slice-preview]');
        const app = applications[0];
        const image = app.stage.children[0] as NineImage;
        expect(wrapper.findAll('[data-slice-preview-handle]')).toHaveLength(8);
        await wrapper.get('[data-slice-preview-width]').setValue('800');
        await wrapper.get('[data-slice-preview-height]').setValue('600');
        const scale = app.stage.scale.x;
        const origin = { x: app.stage.x, y: app.stage.y };
        const start = { clientX: origin.x + 800 * scale, clientY: origin.y + 600 * scale };
        await wrapper.get('[data-slice-preview-handle="se"]').trigger('pointerdown', { pointerId: 10, button: 0, ...start });
        await host.trigger('pointermove', { pointerId: 11, clientX: start.clientX + 100, clientY: start.clientY + 100 });
        expect([image.width, image.height]).toEqual([800, 600]);
        await host.trigger('pointermove', { pointerId: 10, clientX: start.clientX + 100 * scale, clientY: start.clientY + 50 * scale });
        expect([image.width, image.height]).toEqual([900, 650]);
        expect((wrapper.get('[data-slice-preview-width]').element as HTMLInputElement).value).toBe('900');
        expect((wrapper.get('[data-slice-preview-height]').element as HTMLInputElement).value).toBe('650');
        expect(app.stage.scale.x).toBe(scale);
        expect([app.stage.x, app.stage.y]).toEqual([origin.x, origin.y]);
        await host.trigger('pointerup', { pointerId: 10 });
        expect(app.stage.scale.x).toBeCloseTo(368 / 900);
        expect(wrapper.emitted('apply')).toBeUndefined();
        await wrapper.get('[data-slice-apply]').trigger('click');
        expect(wrapper.emitted('apply')).toEqual([[initialSlices]]);
    });

    it('anchors the opposite preview edges, restores cancelled drags, and clamps pointer and keyboard resizing', async () => {
        const { wrapper } = await open();
        const host = wrapper.get('[data-slice-preview]');
        const app = applications[0];
        const image = app.stage.children[0] as NineImage;
        await wrapper.get('[data-slice-preview-handle="nw"]').trigger('pointerdown', { pointerId: 12, button: 0, clientX: 40, clientY: 60 });
        await host.trigger('pointermove', { pointerId: 12, clientX: 80, clientY: 85 });
        expect([image.width, image.height]).toEqual([280, 155]);
        expect(app.stage.x + (image.x + image.width) * app.stage.scale.x).toBe(360);
        expect(app.stage.y + (image.y + image.height) * app.stage.scale.y).toBe(240);
        const frame = wrapper.get('[data-slice-preview-frame]');
        expect(frame.attributes('style')).toContain('left: 80px');
        expect(frame.attributes('style')).toContain('top: 85px');
        await host.trigger('pointercancel', { pointerId: 12 });
        expect([image.width, image.height]).toEqual([320, 180]);
        await wrapper.get('[data-slice-preview-handle="w"]').trigger('pointerdown', { pointerId: 13, button: 0, clientX: 40, clientY: 150 });
        await host.trigger('pointermove', { pointerId: 13, clientX: 1000, clientY: 150 });
        await host.trigger('pointerup', { pointerId: 13 });
        expect([image.width, image.height]).toEqual([1, 180]);
        await wrapper.get('[data-slice-preview-handle="e"]').trigger('keydown', { key: 'ArrowLeft' });
        expect(image.width).toBe(1);
        await wrapper.get('[data-slice-preview-handle="se"]').trigger('keydown', { key: 'ArrowRight' });
        await wrapper.get('[data-slice-preview-handle="se"]').trigger('keydown', { key: 'ArrowDown' });
        expect([image.width, image.height]).toEqual([2, 181]);
        await wrapper.get('[data-slice-preview-height]').setValue('');
        expect(wrapper.find('[data-slice-preview-frame]').exists()).toBe(false);
    });

    it('releases the preview pointer capture when closing without applying preview dimensions', async () => {
        const { wrapper } = await open();
        vi.mocked(HTMLElement.prototype.hasPointerCapture).mockReturnValue(true);
        const release = vi.spyOn(HTMLElement.prototype, 'releasePointerCapture').mockImplementation(() => {});
        await wrapper.get('[data-slice-preview-handle="e"]').trigger('pointerdown', { pointerId: 14, button: 0, clientX: 360, clientY: 150 });
        await wrapper.get('[data-slice-preview]').trigger('pointermove', { pointerId: 14, clientX: 390, clientY: 150 });
        wrapper.unmount();
        wrappers.pop();
        expect(release).toHaveBeenCalledExactlyOnceWith(14);
        expect(Application.prototype.destroy).toHaveBeenCalledOnce();
        expect(wrapper.emitted('apply')).toBeUndefined();
        expect(texture.destroyed).toBe(false);
    });

    it('allows zero and coincident borders, rejects invalid input, and keeps fractional entries', async () => {
        const { wrapper } = await open();
        await input(wrapper, 'leftWidth').setValue('0');
        await input(wrapper, 'rightWidth').setValue('96');
        await input(wrapper, 'topHeight').setValue('0');
        await input(wrapper, 'bottomHeight').setValue('64');
        expect(wrapper.get('[data-slice-apply]').attributes('disabled')).toBeUndefined();
        for (const value of ['97', '-1', '', '1e309']) {
            await input(wrapper, 'rightWidth').setValue(value);
            expect(wrapper.get('[data-slice-apply]').attributes('disabled')).toBeDefined();
            expect(wrapper.find('[role="alert"]').exists()).toBe(true);
        }
        await input(wrapper, 'rightWidth').setValue('12.25');
        expect(wrapper.get('[data-slice-apply]').attributes('disabled')).toBeUndefined();
        expect((applications[0].stage.children[0] as NineImage).rightWidth).toBe(12.25);
        await wrapper.get('[data-slice-guide="leftWidth"]').trigger('pointerdown', { pointerId: 5, button: 0, clientX: 24, clientY: 40 });
        await wrapper.get('[data-slice-original]').trigger('pointermove', { pointerId: 5, clientX: 1000, clientY: 40 });
        await wrapper.get('[data-slice-original]').trigger('pointerup', { pointerId: 5 });
        expect((input(wrapper, 'leftWidth').element as HTMLInputElement).value).toBe('83');
        await wrapper.get('[data-slice-preview-height]').setValue('0');
        expect(wrapper.get('[data-slice-apply]').attributes('disabled')).toBeDefined();
    });

    it('fits small textures above 100% and supports zooming beyond the scene canvas limit', async () => {
        texture.destroy(true);
        texture = new Texture({ source: new TextureSource({ width: 16, height: 16, resource: document.createElement('canvas') }) });
        vi.mocked(Assets.load).mockResolvedValue(texture);
        const { wrapper } = await open({ leftWidth: 2, rightWidth: 2, topHeight: 2, bottomHeight: 2 });
        expect(wrapper.text()).toContain('1575%');
        await wrapper.get('[data-slice-original]').trigger('wheel', { clientX: 200, clientY: 150, deltaY: -200 });
        expect(wrapper.text()).toContain('2350%');
        await wrapper.get('[data-slice-actual]').trigger('click');
        expect(wrapper.get('[data-slice-guide="leftWidth"]').attributes('style')).toContain('left: 194px');
    });

    it('keeps keyboard events inside the modal and restores the opener focus on close', async () => {
        const opener = document.createElement('button');
        document.body.appendChild(opener);
        opener.focus();
        const background = vi.fn();
        window.addEventListener('keydown', background);
        try {
            const { wrapper } = await open();
            expect(document.activeElement).toBe(wrapper.get('[aria-label="关闭九宫格编辑"]').element);
            await wrapper.get('[data-slice-guide="rightWidth"]').trigger('keydown', { key: 'ArrowLeft', code: 'ArrowLeft' });
            expect((input(wrapper, 'rightWidth').element as HTMLInputElement).value).toBe('13');
            await wrapper.trigger('keydown', { key: 's', code: 'KeyS', ctrlKey: true });
            await wrapper.trigger('keydown', { key: 'Escape', code: 'Escape' });
            expect(background).not.toHaveBeenCalled();
            expect(wrapper.emitted('close')).toHaveLength(1);
            expect(wrapper.emitted('apply')).toBeUndefined();
            wrapper.unmount();
            wrappers.pop();
            expect(document.activeElement).toBe(opener);
        } finally {
            window.removeEventListener('keydown', background);
            opener.remove();
        }
    });

    it('disables application on load failure and releases a texture loaded after closing', async () => {
        vi.mocked(Assets.load).mockRejectedValueOnce(new Error('missing image'));
        const failed = await open();
        expect(failed.wrapper.text()).toContain('missing image');
        expect(failed.wrapper.get('[data-slice-apply]').attributes('disabled')).toBeDefined();
        let finish!: (texture: Texture) => void;
        vi.mocked(Assets.load).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
        const pending = await open();
        expect(pending.wrapper.text()).toContain('正在加载');
        pending.wrapper.unmount();
        wrappers.pop();
        const clearing = pending.cache.clear();
        finish(texture);
        await clearing;
        await flushPromises();
        expect(Application.prototype.init).not.toHaveBeenCalled();
        expect(Assets.unload).toHaveBeenCalled();
    });

    it('destroys a renderer that finishes initializing after the modal is closed', async () => {
        let finish!: () => void;
        const initialize = vi.mocked(Application.prototype.init).getMockImplementation()!;
        vi.mocked(Application.prototype.init).mockImplementationOnce(async function (this: Application, options) {
            await new Promise<void>((resolve) => { finish = resolve; });
            await initialize.call(this, options);
        });
        const { wrapper } = await open();
        expect(wrapper.text()).toContain('正在加载');
        wrapper.unmount();
        wrappers.pop();
        finish();
        await flushPromises();
        expect(Application.prototype.destroy).toHaveBeenCalledOnce();
        expect(document.querySelector('dialog')).toBeNull();
        expect(texture.destroyed).toBe(false);
    });
});

describe('NineImage Inspector slice editing', () => {
    const initialSlices = { leftWidth: 10, rightWidth: 12, topHeight: 8, bottomHeight: 6 };
    const dialogStub = defineComponent({
        name: 'NineImageSliceDialog',
        props: ['source', 'slices', 'cache', 'projectTree'],
        emits: ['apply', 'close'],
        setup: () => () => h('div', { 'data-slice-dialog': '' }),
    });

    async function inspector(node = '<NineImage id="panel" texture="assets/panel.png" width="180" height="90" leftWidth="10" rightWidth="12" topHeight="8" bottomHeight="6" />', autoSave = false) {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({ path: 'src/scenes/Menu.scene', source: `<Scene name="Menu">${node}</Scene>`, version: 'sha256:before' });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave }));
        const wrapper = mount(InspectorPanel, {
            props: { document, revision: 0, selected: '0:panel', selections: ['0:panel'], projectTree: sliceProjectTree, previewCache: markRaw(new CompilerScenePreviewCache()) },
            global: { stubs: { NineImageSliceDialog: dialogStub } },
        });
        return { wrapper, document, api };
    }

    it('keeps slice drafts outside the document and applies changed borders as one undoable command', async () => {
        const { wrapper, document, api } = await inspector();
        const source = document.source;
        const events: string[] = [];
        document.subscribe((event) => events.push(event.type));
        await wrapper.get('[data-edit-nineimage]').trigger('click');
        const dialog = wrapper.getComponent(dialogStub);
        expect(dialog.props('slices')).toEqual(initialSlices);
        expect(document.source).toBe(source);
        expect(events).toEqual([]);
        expect(document.canUndo).toBe(false);
        dialog.vm.$emit('apply', { ...initialSlices, leftWidth: 20, bottomHeight: 9.5 });
        await flushPromises();
        expect(wrapper.find('[data-slice-dialog]').exists()).toBe(false);
        expect(document.source).toContain('leftWidth="20"');
        expect(document.source).toContain('bottomHeight="9.5"');
        expect(document.source).toContain('width="180" height="90"');
        expect(events.filter((type) => type === 'commandApplied')).toHaveLength(1);
        expect(api.writeScene).not.toHaveBeenCalled();
        await document.undo();
        expect(document.source).toBe(source);
        expect(document.canUndo).toBe(false);
        await document.redo();
        expect(document.source).toContain('leftWidth="20"');
        wrapper.unmount();
    });

    it('discards cancelled drafts and unchanged applications without history or file writes', async () => {
        const { wrapper, document, api } = await inspector();
        const source = document.source;
        await wrapper.get('[data-edit-nineimage]').trigger('click');
        wrapper.getComponent(dialogStub).vm.$emit('close');
        await flushPromises();
        await wrapper.get('[data-edit-nineimage]').trigger('click');
        wrapper.getComponent(dialogStub).vm.$emit('apply', initialSlices);
        await flushPromises();
        expect(document.source).toBe(source);
        expect(document.canUndo).toBe(false);
        expect(api.writeScene).not.toHaveBeenCalled();
        wrapper.unmount();
    });

    it('disables visual editing for missing images and bound image or slice properties', async () => {
        for (const node of [
            '<NineImage id="panel" />',
            '<NineImage id="panel" texture="{image}" />',
            '<NineImage id="panel" texture="assets/panel.png" leftWidth="{border}" />',
        ]) {
            const { wrapper } = await inspector(node);
            expect(wrapper.get('[data-edit-nineimage]').attributes('disabled')).toBeDefined();
            expect(wrapper.text()).toMatch(/图片|绑定/);
            wrapper.unmount();
        }
        const { wrapper } = await inspector('<Image id="panel" texture="assets/panel.png" />');
        expect(wrapper.find('[data-edit-nineimage]').exists()).toBe(false);
        wrapper.unmount();
        const multi = await inspector('<NineImage id="panel" texture="assets/panel.png" /><NineImage id="other" texture="assets/panel.png" />');
        await multi.wrapper.setProps({ selections: ['0:panel', '1:other'] });
        expect(multi.wrapper.get('[data-edit-nineimage]').attributes('disabled')).toBeDefined();
        multi.wrapper.unmount();
    });

    it('closes obsolete drafts after selection, texture file or document changes', async () => {
        const { wrapper, document, api } = await inspector();
        await wrapper.get('[data-edit-nineimage]').trigger('click');
        await document.commitNodeProp('0:panel', 'leftWidth', 24);
        await flushPromises();
        expect(wrapper.find('[data-slice-dialog]').exists()).toBe(false);
        await wrapper.get('[data-edit-nineimage]').trigger('click');
        (wrapper.vm as unknown as { invalidateAsset(path: string): void }).invalidateAsset('assets/panel.png');
        await flushPromises();
        expect(wrapper.find('[data-slice-dialog]').exists()).toBe(false);
        await wrapper.get('[data-edit-nineimage]').trigger('click');
        await wrapper.setProps({ selected: undefined, selections: [] });
        expect(wrapper.find('[data-slice-dialog]').exists()).toBe(false);
        await wrapper.setProps({ selected: '0:panel', selections: ['0:panel'] });
        await wrapper.get('[data-edit-nineimage]').trigger('click');
        api.readScene.mockResolvedValueOnce({ path: 'src/scenes/Menu.scene', source: document.source, version: 'sha256:replacement' });
        const replacement = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api));
        await wrapper.setProps({ document: replacement });
        expect(wrapper.find('[data-slice-dialog]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('keeps failed auto-saves undoable and closes the dialog without repeating the command', async () => {
        const { wrapper, document, api } = await inspector(undefined, true);
        api.writeScene.mockRejectedValueOnce(new Error('写入失败'));
        const original = document.source;
        await wrapper.get('[data-edit-nineimage]').trigger('click');
        wrapper.getComponent(dialogStub).vm.$emit('apply', { ...initialSlices, rightWidth: 18 });
        await flushPromises();
        expect(wrapper.find('[data-slice-dialog]').exists()).toBe(false);
        expect(wrapper.text()).toContain('写入失败');
        expect(document.syncState).toBe('error');
        expect(api.writeScene).toHaveBeenCalledOnce();
        await document.undo();
        expect(document.source).toBe(original);
        expect(document.canUndo).toBe(false);
        wrapper.unmount();
    });
});

it('checks Vue templates and component props through the native TypeScript content mapper', async () => {
    const root = await mkdtemp(path.join(process.cwd(), '.pixifact-vue-types-test-'));
    const check = () => promisify(execFile)(process.execPath, [
        path.resolve('node_modules/typescript/bin/tsc'), '--runExternalCode', '--noEmit', '-p', root,
    ]);
    try {
        await writeFile(path.join(root, 'tsconfig.json'), JSON.stringify({
            extends: path.resolve('apps/editor/tsconfig.json'),
            compilerOptions: { rootDir: '.' },
            include: ['*.vue'],
        }));
        await writeFile(path.join(root, 'Child.vue'), '<script setup lang="ts">defineProps<{ count: number }>();</script>');
        await writeFile(path.join(root, 'Parent.vue'), [
            '<script setup lang="ts">import Child from "./Child.vue"; const count = 3;</script>',
            '<template><Child :count="count" /><div :data-count="count">{{ count.toFixed(1) }}</div></template>',
        ].join('\n'));
        await expect(check()).resolves.toMatchObject({ stdout: '', stderr: '' });
        await writeFile(path.join(root, 'Parent.vue'), [
            '<script setup lang="ts">import Child from "./Child.vue"; const count = 3;</script>',
            '<template><Child :count="\'wrong\'" /><div>{{ count.toUpperCase() }}</div></template>',
        ].join('\n'));
        const result = await check().catch((error) => error);
        expect(result).toMatchObject({ code: 2, stderr: '' });
        expect(result.stdout).toMatch(/Parent\.vue\(2,\d+\): error TS2322/);
        expect(result.stdout).toMatch(/Parent\.vue\(2,\d+\): error TS2339/);
    } finally {
        await rm(root, { recursive: true, force: true });
    }
});

const source = [
    '<Scene name="Menu">',
    '  <Text id="title" x="20" text="开始" />',
    '</Scene>',
    '',
].join('\n');

function createApi() {
    return {
        readScene: vi.fn(async () => ({
            path: 'src/scenes/Menu.scene',
            source,
            version: 'sha256:before',
        })),
        writeScene: vi.fn(async () => ({
            path: 'src/scenes/Menu.scene',
            version: 'sha256:after',
        })),
    };
}

class AcceptedEditorWebSocket {
    static readonly OPEN = 1;
    static initialMessage: Record<string, unknown> = {
        type: 'editorSessionActive',
        protocolVersion: 4,
    };
    static instances: AcceptedEditorWebSocket[] = [];
    readonly listeners = new Map<string, Array<(event: { data?: string }) => void>>();
    readonly sent: string[] = [];
    readyState = AcceptedEditorWebSocket.OPEN;

    constructor(_url: string) {
        AcceptedEditorWebSocket.instances.push(this);
        queueMicrotask(() => this.emit('message', JSON.stringify(AcceptedEditorWebSocket.initialMessage)));
    }

    addEventListener(type: string, listener: (event: { data?: string }) => void) {
        const listeners = this.listeners.get(type) ?? [];
        listeners.push(listener);
        this.listeners.set(type, listeners);
    }

    send(data: string) {
        this.sent.push(data);
    }

    close() {
        this.readyState = 3;
        this.emit('close');
    }

    emit(type: string, data?: string) {
        for (const listener of this.listeners.get(type) ?? []) {
            listener({ data });
        }
    }
}

afterEach(() => {
    AcceptedEditorWebSocket.initialMessage = {
        type: 'editorSessionActive',
        protocolVersion: 4,
    };
    AcceptedEditorWebSocket.instances = [];
    vi.unstubAllGlobals();
});

describe('Editor Vue UI', () => {
    it('allows a standby tab to take over and deactivates it when control moves again', async () => {
        const project = {
            name: 'editor-fixture',
            root: '/demo',
            scenes: ['src/scenes/Menu.scene'],
            images: [],
            files: [
                { kind: 'scene', path: 'src/scenes/Menu.scene' },
                { kind: 'script', path: 'src/scenes/Menu.ts' },
            ],
        };
        const fetcher = vi.fn(async (input: string | URL | Request) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            if (url === '/api/project') return Response.json(project);
            if (url === '/api/editor-ui-state') return Response.json({ autoSave: false, theme: 'system' });
            if (url === '/api/scene-bindings') return Response.json({});
            if (url.startsWith('/api/scene?')) {
                return Response.json({
                    path: 'src/scenes/Menu.scene',
                    source,
                    version: 'sha256:before',
                });
            }
            throw new Error(`Unexpected Editor request: ${url}`);
        });
        AcceptedEditorWebSocket.initialMessage = {
            type: 'editorSessionStandby',
            protocolVersion: 4,
            resume: {
                scenePath: 'src/scenes/Menu.scene',
                selectedLocator: '0:title',
            },
        };
        vi.stubGlobal('fetch', fetcher);
        vi.stubGlobal('WebSocket', AcceptedEditorWebSocket);
        const pinia = createPinia();
        setActivePinia(pinia);
        const wrapper = mount(EditorApp, {
            global: {
                plugins: [pinia],
                stubs: { SceneCanvas: true },
            },
        });

        await vi.waitFor(() => expect(wrapper.find('button[aria-label="在此接管"]').exists()).toBe(true));
        expect(wrapper.text()).toContain('editor-fixture');
        expect(wrapper.text()).toContain('src/scenes/Menu.scene');
        await wrapper.get('button[aria-label="在此接管"]').trigger('click');
        expect(JSON.parse(AcceptedEditorWebSocket.instances[0].sent[0])).toEqual({
            type: 'editorSessionTakeoverRequested',
            protocolVersion: 4,
        });

        AcceptedEditorWebSocket.instances[0].emit('message', JSON.stringify({
            type: 'editorSessionActive',
            protocolVersion: 4,
            resume: {
                scenePath: 'src/scenes/Menu.scene',
                selectedLocator: '0:title',
            },
        }));
        await vi.waitFor(() => expect(wrapper.find('.editor-shell').exists()).toBe(true));
        expect(useEditorUiStore().selectedLocator).toBe('0:title');

        AcceptedEditorWebSocket.instances[0].emit('message', JSON.stringify({
            type: 'editorSessionStandby',
            protocolVersion: 4,
            reason: 'takenOver',
            resume: {
                scenePath: 'src/scenes/Menu.scene',
                selectedLocator: '0:title',
            },
        }));
        await vi.waitFor(() => expect(wrapper.find('button[aria-label="重新接管"]').exists()).toBe(true));
        expect(wrapper.text()).toContain('此标签页已停止编辑');
        wrapper.unmount();
    });

    it('navigates into Scene Instances and restores selection and canvas view', async () => {
        const menuSource = [
            '<Scene name="Menu">',
            '  <Button id="button" scene="./Button.scene" />',
            '</Scene>',
            '',
        ].join('\n');
        const buttonSource = [
            '<Scene name="Button">',
            '  <Text id="label" text="按钮" />',
            '</Scene>',
            '',
        ].join('\n');
        const dialogSource = [
            '<Scene name="Dialog">',
            '  <Text id="message" text="提示" />',
            '</Scene>',
            '',
        ].join('\n');
        const project = {
            name: 'demo',
            root: '/demo',
            scenes: [
                'src/scenes/Menu.scene',
                'src/scenes/Button.scene',
                'src/scenes/Dialog.scene',
            ],
            images: [],
            files: [
                { kind: 'scene', path: 'src/scenes/Menu.scene' },
                { kind: 'script', path: 'src/scenes/Menu.ts' },
                { kind: 'scene', path: 'src/scenes/Button.scene' },
                { kind: 'script', path: 'src/scenes/Button.ts' },
                { kind: 'scene', path: 'src/scenes/Dialog.scene' },
                { kind: 'script', path: 'src/scenes/Dialog.ts' },
            ],
        };
        const sources = new Map([
            ['src/scenes/Menu.scene', menuSource],
            ['src/scenes/Button.scene', buttonSource],
            ['src/scenes/Dialog.scene', dialogSource],
        ]);
        const fetcher = vi.fn(async (input: string | URL | Request) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            if (url === '/api/project') return Response.json(project);
            if (url === '/api/editor-ui-state') return Response.json({ autoSave: false, theme: 'system' });
            if (url === '/api/scene-bindings') return Response.json({});
            if (url.startsWith('/api/scene?')) {
                const scenePath = new URL(url, 'http://localhost').searchParams.get('path')!;
                return Response.json({
                    path: scenePath,
                    source: sources.get(scenePath),
                    version: `sha256:${scenePath}`,
                });
            }
            throw new Error(`Unexpected Editor request: ${url}`);
        });
        const menuView = { scale: 0.75, x: 24, y: 36 };
        const buttonView = { scale: 1.5, x: -18, y: 12 };
        let canvasView = { scale: 1, x: 0, y: 0 };
        const captureView = vi.fn(() => ({ ...canvasView }));
        const restoreView = vi.fn((next: typeof canvasView) => {
            canvasView = { ...next };
        });
        const SceneCanvasStub = defineComponent({
            props: { document: Object },
            setup(_props, { expose }) {
                expose({ captureView, restoreView });
                return () => h('div', { 'data-testid': 'scene-canvas' });
            },
        });
        vi.stubGlobal('fetch', fetcher);
        vi.stubGlobal('WebSocket', AcceptedEditorWebSocket);
        const pinia = createPinia();
        setActivePinia(pinia);
        const wrapper = mount(EditorApp, {
            global: {
                plugins: [pinia],
                stubs: { SceneCanvas: SceneCanvasStub },
            },
        });

        await vi.waitFor(() => expect(wrapper.find('[data-locator="0:button"]').exists()).toBe(true));
        expect(wrapper.get('button[aria-label="返回"]').attributes('disabled')).toBeDefined();
        expect(wrapper.get('button[aria-label="前进"]').attributes('disabled')).toBeDefined();
        await wrapper.get('[data-locator="0:button"]').trigger('click');
        canvasView = menuView;
        await wrapper.get('[data-locator="0:button"]').trigger('dblclick');

        await vi.waitFor(() => expect(wrapper.find('[data-locator="0:label"]').exists()).toBe(true));
        expect(useEditorUiStore().currentScenePath).toBe('src/scenes/Button.scene');
        expect(wrapper.get('button[aria-label="返回"]').attributes('disabled')).toBeUndefined();
        await wrapper.get('[data-locator="0:label"]').trigger('click');
        canvasView = buttonView;
        const labelInput = wrapper.get('input[data-prop="text"]');
        (labelInput.element as HTMLInputElement).value = '改动';
        await labelInput.trigger('input');
        await labelInput.trigger('blur');
        await vi.waitFor(() => expect(wrapper.get('.sync-state').text()).toContain('未保存'));
        await vi.waitFor(() => expect(wrapper.get('button[aria-label="返回"]').attributes('disabled')).toBeUndefined());
        await wrapper.get('button[aria-label="返回"]').trigger('click');
        await vi.waitFor(() => expect(wrapper.find('[data-locator="0:button"]').exists()).toBe(true));
        expect(useEditorUiStore().selectedLocator).toBe('0:button');
        expect(canvasView).toEqual(menuView);
        expect(restoreView).toHaveBeenLastCalledWith(menuView);
        expect(wrapper.findAll('.scene-tab')).toHaveLength(2);
        expect(wrapper.get('[data-scene-tab="src/scenes/Button.scene"]').text()).toContain('●');
        await vi.waitFor(() => expect(AcceptedEditorWebSocket.instances[0].sent.some((message) => {
            const parsed = JSON.parse(message) as { context?: { openScenes?: Array<{ path: string; syncState: string }> } };
            return parsed.context?.openScenes?.some((scene) => scene.path === 'src/scenes/Button.scene' && scene.syncState === 'unsaved');
        })).toBe(true));
        await vi.waitFor(() => expect(wrapper.get('button[aria-label="前进"]').attributes('disabled')).toBeUndefined());
        await wrapper.get('button[aria-label="前进"]').trigger('click');

        await vi.waitFor(() => expect(wrapper.find('[data-locator="0:label"]').exists()).toBe(true));
        expect(useEditorUiStore().selectedLocator).toBe('0:label');
        expect(canvasView).toEqual(buttonView);
        expect(restoreView).toHaveBeenLastCalledWith(buttonView);
        expect((wrapper.get('input[data-prop="text"]').element as HTMLInputElement).value).toBe('改动');
        expect(wrapper.get('button[aria-label="撤销"]').attributes('disabled')).toBeUndefined();

        await vi.waitFor(() => expect(wrapper.get('button[aria-label="返回"]').attributes('disabled')).toBeUndefined());
        await wrapper.get('button[aria-label="返回"]').trigger('click');
        await vi.waitFor(() => expect(wrapper.find('[data-locator="0:button"]').exists()).toBe(true));
        await wrapper.get('[data-asset-path="src/scenes/Dialog.scene"]').trigger('dblclick');
        await vi.waitFor(() => expect(useEditorUiStore().currentScenePath).toBe('src/scenes/Dialog.scene'));
        expect(wrapper.find('.asset-panel-content').exists()).toBe(true);
        expect(wrapper.find('.hierarchy-panel-content').exists()).toBe(true);
        expect(wrapper.find('[data-locator="0:message"]').exists()).toBe(true);
        expect(wrapper.get('button[aria-label="前进"]').attributes('disabled')).toBeDefined();
        await wrapper.get('button[aria-label="关闭 src/scenes/Button.scene"]').trigger('click');
        expect(wrapper.get('[role="dialog"]').text()).toContain('未保存的修改');
        await wrapper.get('[role="dialog"] button:first-child').trigger('click');
        expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
        expect(wrapper.findAll('.scene-tab')).toHaveLength(3);
        await wrapper.get('button[aria-label="关闭 src/scenes/Button.scene"]').trigger('click');
        await wrapper.get('[role="dialog"] button:nth-child(2)').trigger('click');
        expect(wrapper.findAll('.scene-tab')).toHaveLength(2);
        wrapper.unmount();
    });

    describe('Scene tabs', () => {
        const paths = ['Menu', 'Button', 'Dialog', 'Hud'].map((name) => `src/scenes/${name}.scene`);

        async function openTabs() {
            let uiState = { openScenePaths: paths, activeScenePath: paths[3] };
            const writes: string[] = [];
            let writeFailure: number | undefined;
            let pendingWrite: Promise<void> | undefined;
            vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
                const url = String(input);
                if (url === '/api/project') return Response.json({
                    name: 'demo', root: '/demo', scenes: paths, images: [],
                    files: paths.map((path) => ({ kind: 'scene', path })),
                });
                if (url === '/api/scene-bindings') return Response.json({});
                if (url === '/api/editor-ui-state') {
                    if (init?.method === 'PUT') uiState = JSON.parse(String(init.body));
                    return Response.json(uiState);
                }
                if (url.startsWith('/api/scene?')) {
                    const path = new URL(url, 'http://localhost').searchParams.get('path')!;
                    if (init?.method === 'PUT') {
                        await pendingWrite;
                        if (writeFailure) return Response.json({ error: '保存失败' }, { status: writeFailure });
                        writes.push(path);
                    }
                    return Response.json({ path, source, version: `sha256:${path}:${writes.length}` });
                }
                throw new Error(`Unexpected Editor request: ${url}`);
            }));
            vi.stubGlobal('WebSocket', AcceptedEditorWebSocket);
            const pinia = createPinia();
            setActivePinia(pinia);
            const wrapper = mount(EditorApp, {
                attachTo: document.body,
                global: { plugins: [pinia], stubs: { SceneCanvas: true } },
            });
            await vi.waitFor(() => expect(useEditorUiStore().currentScenePath).toBe(paths[3]));

            async function menu(index: number) {
                await wrapper.get(`[data-scene-tab="${paths[index]}"]`).trigger('contextmenu', { button: 2, clientX: 200, clientY: 60 });
                await vi.waitFor(() => expect(document.querySelector('[role="menu"][aria-label="标签页操作"]')).not.toBeNull());
                return new DOMWrapper(document.querySelector('[role="menu"][aria-label="标签页操作"]')!);
            }

            async function choose(index: number, label: string) {
                const opened = await menu(index);
                await opened.findAll('[role="menuitem"]').find((item) => item.text() === label)!.trigger('click');
                await flushPromises();
            }

            async function edit(index: number) {
                await wrapper.get(`[aria-label="切换到 ${paths[index]}"]`).trigger('click');
                await vi.waitFor(() => expect(useEditorUiStore().currentScenePath).toBe(paths[index]));
                await flushPromises();
                await wrapper.get('[data-locator="0:title"]').trigger('click');
                await wrapper.get('input[data-prop="text"]').setValue(`修改 ${index}`);
                await wrapper.get('input[data-prop="text"]').trigger('blur');
                await flushPromises();
            }

            function dragGeometry() {
                vi.spyOn(wrapper.get('.scene-tabs').element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 36));
                wrapper.findAll('[data-scene-tab]').forEach((tab, index) => {
                    vi.spyOn(tab.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(index * 100, 0, 100, 36));
                });
            }

            async function startDrag(index: number) {
                dragGeometry();
                await wrapper.get(`[aria-label="切换到 ${paths[index]}"]`).trigger('pointerdown', { button: 0, pointerId: 1, clientX: index * 100 + 50, clientY: 18 });
            }

            async function drop(index: number, clientX: number) {
                await startDrag(index);
                await wrapper.get('.scene-tabs').trigger('pointermove', { clientX, clientY: 18, pointerId: 1 });
                await wrapper.get('.scene-tabs').trigger('pointerup', { clientX, clientY: 18, pointerId: 1 });
                await flushPromises();
            }

            return {
                wrapper, menu, choose, edit, writes, startDrag, drop,
                failWrites: (status = 500) => { writeFailure = status; },
                holdWrites: () => {
                    let release!: () => void;
                    pendingWrite = new Promise<void>((resolve) => { release = resolve; });
                    return release;
                },
                remaining: () => wrapper.findAll('[data-scene-tab]').map((tab) => tab.attributes('data-scene-tab')),
                savedPaths: () => uiState.openScenePaths,
            };
        }

        it.each([
            [0, 390, [1, 2, 3, 0]],
            [3, 10, [3, 0, 1, 2]],
            [0, 240, [1, 0, 2, 3]],
            [3, 160, [0, 1, 3, 2]],
        ] as const)('moves tab %i to the gap at %i and persists the order', async (from, clientX, order) => {
            const tabs = await openTabs();
            try {
                await tabs.drop(from, clientX);
                const expected = order.map((index) => paths[index]);
                expect(tabs.remaining()).toEqual(expected);
                expect(useEditorUiStore().currentScenePath).toBe(paths[3]);
                await vi.waitFor(() => expect(tabs.savedPaths()).toEqual(expected));
            } finally {
                tabs.wrapper.unmount();
            }
        });

        it('restores the reordered tabs when the Editor is reopened', async () => {
            const tabs = await openTabs();
            await tabs.drop(3, 10);
            await vi.waitFor(() => expect(tabs.savedPaths()).toEqual([paths[3], ...paths.slice(0, 3)]));
            tabs.wrapper.unmount();
            const pinia = createPinia();
            setActivePinia(pinia);
            const reopened = mount(EditorApp, { global: { plugins: [pinia], stubs: { SceneCanvas: true } } });
            try {
                await vi.waitFor(() => expect(reopened.findAll('[data-scene-tab]')).toHaveLength(4));
                expect(reopened.findAll('[data-scene-tab]').map((tab) => tab.attributes('data-scene-tab'))).toEqual([paths[3], ...paths.slice(0, 3)]);
                await vi.waitFor(() => expect(useEditorUiStore().currentScenePath).toBe(paths[3]));
            } finally {
                reopened.unmount();
            }
        });

        it('switches on a click but suppresses the click following a drag', async () => {
            const tabs = await openTabs();
            try {
                await tabs.startDrag(0);
                const title = tabs.wrapper.get(`[aria-label="切换到 ${paths[0]}"]`);
                await title.trigger('pointermove', { clientX: 52, clientY: 18, pointerId: 1 });
                await title.trigger('pointerup', { clientX: 52, clientY: 18, pointerId: 1 });
                await title.trigger('click');
                await flushPromises();
                expect(useEditorUiStore().currentScenePath).toBe(paths[0]);
                expect(tabs.remaining()).toEqual(paths);

                await tabs.startDrag(1);
                await tabs.wrapper.get('.scene-tabs').trigger('pointermove', { clientX: 280, clientY: 18, pointerId: 1 });
                await tabs.wrapper.get('.scene-tabs').trigger('pointerup', { clientX: 280, clientY: 18, pointerId: 1 });
                await tabs.wrapper.get(`[aria-label="切换到 ${paths[1]}"]`).trigger('click');
                await flushPromises();
                expect(tabs.remaining()).toEqual([paths[0], paths[2], paths[1], paths[3]]);
                expect(useEditorUiStore().currentScenePath).toBe(paths[0]);
            } finally {
                tabs.wrapper.unmount();
            }
        });

        it('scrolls towards either edge while dragging and stops outside the bar', async () => {
            const tabs = await openTabs();
            let frame!: FrameRequestCallback;
            let frameId = 0;
            const cancelFrame = vi.fn();
            vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => {
                frame = callback;
                return ++frameId;
            }));
            vi.stubGlobal('cancelAnimationFrame', cancelFrame);
            try {
                await tabs.startDrag(0);
                const bar = tabs.wrapper.get('.scene-tabs');
                bar.element.scrollLeft = 100;
                await bar.trigger('pointermove', { clientX: 398, clientY: 18, pointerId: 1 });
                frame(16);
                expect(bar.element.scrollLeft).toBeGreaterThan(100);
                const rightScroll = bar.element.scrollLeft;
                await bar.trigger('pointermove', { clientX: 2, clientY: 18, pointerId: 1 });
                frame(32);
                expect(bar.element.scrollLeft).toBeLessThan(rightScroll);
                await bar.trigger('pointermove', { clientX: 2, clientY: 100, pointerId: 1 });
                expect(cancelFrame).toHaveBeenCalledWith(frameId);
                expect(tabs.wrapper.find('.scene-tab.drop-before, .scene-tab.drop-after').exists()).toBe(false);
            } finally {
                tabs.wrapper.unmount();
            }
        });

        it('preserves drafts and undo when reordering and closes the new right-hand range', async () => {
            const tabs = await openTabs();
            try {
                await tabs.edit(0);
                await tabs.drop(0, 240);
                expect(useEditorUiStore().currentScenePath).toBe(paths[0]);
                expect((tabs.wrapper.get('input[data-prop="text"]').element as HTMLInputElement).value).toBe('修改 0');
                expect(tabs.wrapper.get(`[data-scene-tab="${paths[0]}"]`).text()).toContain('●');
                await tabs.wrapper.get('[aria-label="撤销"]').trigger('click');
                await flushPromises();
                expect((tabs.wrapper.get('input[data-prop="text"]').element as HTMLInputElement).value).toBe('开始');
                await tabs.choose(0, '关闭右边');
                expect(tabs.remaining()).toEqual([paths[1], paths[0]]);
                expect(tabs.writes).toEqual([]);
            } finally {
                tabs.wrapper.unmount();
            }
        });

        it.each(['escape', 'outside', 'same-position'])('keeps the order on %s and clears drag indicators', async (action) => {
            const tabs = await openTabs();
            try {
                await tabs.startDrag(0);
                await tabs.wrapper.get('.scene-tabs').trigger('pointermove', { clientX: action === 'same-position' ? 10 : 280, clientY: 18, pointerId: 1 });
                expect(tabs.wrapper.find('.scene-tab.drop-before, .scene-tab.drop-after').exists()).toBe(true);
                if (action === 'escape') {
                    await tabs.wrapper.get('.scene-tabs').trigger('keydown', { key: 'Escape', code: 'Escape' });
                } else if (action === 'outside') {
                    await tabs.wrapper.get('.scene-tabs').trigger('pointermove', { clientX: 280, clientY: 100, pointerId: 1 });
                    expect(tabs.wrapper.find('.scene-tab.drop-before, .scene-tab.drop-after').exists()).toBe(false);
                    await tabs.wrapper.get(`[aria-label="切换到 ${paths[0]}"]`).trigger('pointerup', { clientX: 280, clientY: 100, pointerId: 1 });
                } else {
                    await tabs.wrapper.get('.scene-tabs').trigger('pointerup', { clientX: 10, clientY: 18, pointerId: 1 });
                }
                expect(tabs.remaining()).toEqual(paths);
                expect(tabs.wrapper.find('.scene-tab.dragging, .scene-tab.drop-before, .scene-tab.drop-after').exists()).toBe(false);
            } finally {
                tabs.wrapper.unmount();
            }
        });

        it.each([
            ['关闭当前', [0, 2, 3], 3],
            ['关闭其它', [1], 1],
            ['关闭左边', [1, 2, 3], 3],
            ['关闭右边', [0, 1], 1],
        ] as const)('applies %s relative to the clicked background tab', async (label, indices, active) => {
            const tabs = await openTabs();
            try {
                await tabs.menu(1);
                expect(useEditorUiStore().currentScenePath).toBe(paths[3]);
                await tabs.choose(1, label);
                const expected = indices.map((index) => paths[index]);
                expect(tabs.remaining()).toEqual(expected);
                expect(useEditorUiStore().currentScenePath).toBe(paths[active]);
                await vi.waitFor(() => expect(tabs.savedPaths()).toEqual(expected));
            } finally {
                tabs.wrapper.unmount();
            }
        });

        it('disables empty close ranges and supports Escape dismissal', async () => {
            const tabs = await openTabs();
            try {
                const firstMenu = await tabs.menu(0);
                expect(firstMenu.findAll('[role="menuitem"]').find((item) => item.text() === '关闭左边')!.attributes('data-disabled')).toBeDefined();
                await firstMenu.trigger('keydown', { key: 'Escape', code: 'Escape' });
                await flushPromises();
                expect(document.querySelector('[aria-label="标签页操作"]')).toBeNull();
                const lastMenu = await tabs.menu(3);
                expect(lastMenu.findAll('[role="menuitem"]').find((item) => item.text() === '关闭右边')!.attributes('data-disabled')).toBeDefined();
                await tabs.choose(3, '关闭其它');
                const onlyMenu = await tabs.menu(3);
                expect(onlyMenu.findAll('[role="menuitem"]').filter((item) => item.attributes('data-disabled') !== undefined)).toHaveLength(3);
                await tabs.choose(3, '关闭当前');
                expect(tabs.remaining()).toEqual([]);
            } finally {
                tabs.wrapper.unmount();
            }
        });

        it('confirms dirty tabs in order, saves one and discards the next', async () => {
            const tabs = await openTabs();
            try {
                await tabs.edit(0);
                await tabs.edit(1);
                await tabs.choose(3, '关闭其它');
                expect(tabs.wrapper.get('[role="dialog"]').text()).toContain(paths[0]);
                await tabs.wrapper.get('[role="dialog"] button:nth-child(3)').trigger('click');
                await vi.waitFor(() => expect(tabs.wrapper.get('[role="dialog"]').text()).toContain(paths[1]));
                await tabs.wrapper.get('[role="dialog"] button:nth-child(2)').trigger('click');
                await flushPromises();
                expect(tabs.remaining()).toEqual([paths[3]]);
                expect(tabs.writes).toEqual([paths[0]]);
            } finally {
                tabs.wrapper.unmount();
            }
        });

        it('disables ranges containing a saving tab while allowing other ranges', async () => {
            const tabs = await openTabs();
            const releaseWrite = tabs.holdWrites();
            try {
                await tabs.edit(0);
                await tabs.wrapper.get('[aria-label="保存 Scene"]').trigger('click');
                await vi.waitFor(() => expect(tabs.wrapper.get('.sync-state').text()).toContain('正在写入'));
                const opened = await tabs.menu(1);
                expect(opened.findAll('[role="menuitem"]').filter((item) => item.attributes('data-disabled') !== undefined).map((item) => item.text())).toEqual(['关闭其它', '关闭左边']);
                await tabs.choose(1, '关闭右边');
                expect(tabs.remaining()).toEqual(paths.slice(0, 2));
            } finally {
                releaseWrite();
                await flushPromises();
                tabs.wrapper.unmount();
            }
        });

        it('cancels an in-flight save-and-close without resuming the close queue', async () => {
            const tabs = await openTabs();
            const releaseWrite = tabs.holdWrites();
            try {
                await tabs.edit(0);
                await tabs.choose(3, '关闭其它');
                await tabs.wrapper.get('[role="dialog"] button:nth-child(3)').trigger('click');
                expect(tabs.wrapper.get('[role="dialog"] button:nth-child(2)').attributes('disabled')).toBeDefined();
                await tabs.wrapper.get('[role="dialog"] button:first-child').trigger('keydown', { key: 'Tab' });
                expect(document.activeElement).toBe(tabs.wrapper.get('[role="dialog"] button:first-child').element);
                await tabs.wrapper.get('[role="dialog"] button:first-child').trigger('click');
                releaseWrite();
                await flushPromises();
                expect(tabs.remaining()).toEqual(paths);
                expect(tabs.writes).toEqual([paths[0]]);
            } finally {
                releaseWrite();
                await flushPromises();
                tabs.wrapper.unmount();
            }
        });

        it.each(['cancel', 'escape', 'failure', 'conflict'])('stops remaining closes on %s without losing drafts', async (action) => {
            const tabs = await openTabs();
            try {
                await tabs.edit(1);
                await tabs.choose(3, '关闭其它');
                expect(tabs.remaining()).toEqual(paths.slice(1));
                if (action === 'conflict') {
                    tabs.failWrites(409);
                    await tabs.wrapper.get('[role="dialog"] button:nth-child(3)').trigger('click');
                    await vi.waitFor(() => expect(tabs.wrapper.get('[role="dialog"]').text()).toContain('Scene 文件已在外部修改'));
                    expect(tabs.remaining()).toEqual(paths.slice(1));
                    await tabs.wrapper.get('[role="dialog"] button:first-child').trigger('click');
                    await tabs.wrapper.get(`[aria-label="关闭 ${paths[1]}"]`).trigger('click');
                    await tabs.wrapper.get('[role="dialog"] button:nth-child(2)').trigger('click');
                    expect(tabs.remaining()).toEqual(paths.slice(2));
                } else if (action === 'failure') {
                    tabs.failWrites();
                    await tabs.wrapper.get('[role="dialog"] button:nth-child(3)').trigger('click');
                    await vi.waitFor(() => expect(tabs.wrapper.find('.global-error').exists()).toBe(true));
                    await tabs.wrapper.get('[role="dialog"] button:nth-child(2)').trigger('click');
                    expect(tabs.remaining()).toEqual(paths.slice(2));
                } else {
                    if (action === 'escape') {
                        await tabs.wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape', code: 'Escape' });
                    } else {
                        await tabs.wrapper.get('[role="dialog"] button:first-child').trigger('click');
                    }
                    expect(tabs.remaining()).toEqual(paths.slice(1));
                    expect(tabs.wrapper.get(`[data-scene-tab="${paths[1]}"]`).text()).toContain('●');
                    await tabs.wrapper.get(`[aria-label="关闭 ${paths[1]}"]`).trigger('click');
                    await tabs.wrapper.get('[role="dialog"] button:nth-child(2)').trigger('click');
                    expect(tabs.remaining()).toEqual(paths.slice(2));
                }
                expect(tabs.writes).toEqual([]);
            } finally {
                tabs.wrapper.unmount();
            }
        });
    });

    it('restores saved tab paths and can close the last Scene', async () => {
        const menuPath = 'src/scenes/Menu.scene';
        const buttonPath = 'src/scenes/Button.scene';
        const project = {
            name: 'demo', root: '/demo', scenes: [menuPath, buttonPath], images: [],
            files: [{ kind: 'scene', path: menuPath }, { kind: 'scene', path: buttonPath }],
        };
        let uiState: Record<string, unknown> = {
            autoSave: false,
            theme: 'system',
            openScenePaths: [menuPath, buttonPath],
            activeScenePath: buttonPath,
        };
        const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            if (url === '/api/project') return Response.json(project);
            if (url === '/api/scene-bindings') return Response.json({});
            if (url === '/api/editor-ui-state') {
                if (init?.method === 'PUT') uiState = JSON.parse(String(init.body)) as Record<string, unknown>;
                return Response.json(uiState);
            }
            if (url.startsWith('/api/scene?')) {
                const scenePath = new URL(url, 'http://localhost').searchParams.get('path')!;
                return Response.json({ path: scenePath, source, version: `sha256:${scenePath}` });
            }
            throw new Error(`Unexpected Editor request: ${url}`);
        });
        vi.stubGlobal('fetch', fetcher);
        vi.stubGlobal('WebSocket', AcceptedEditorWebSocket);
        const pinia = createPinia();
        setActivePinia(pinia);
        const wrapper = mount(EditorApp, { global: { plugins: [pinia], stubs: { SceneCanvas: true } } });

        await vi.waitFor(() => expect(useEditorUiStore().currentScenePath).toBe(buttonPath));
        expect(wrapper.findAll('.scene-tab')).toHaveLength(2);
        await wrapper.get(`button[aria-label="关闭 ${buttonPath}"]`).trigger('click');
        await vi.waitFor(() => expect(useEditorUiStore().currentScenePath).toBe(menuPath));
        await wrapper.get(`button[aria-label="关闭 ${menuPath}"]`).trigger('click');
        await vi.waitFor(() => expect(wrapper.findAll('.scene-tab')).toHaveLength(0));
        await vi.waitFor(() => expect(uiState.openScenePaths).toEqual([]));
        expect(AcceptedEditorWebSocket.instances[0].sent.some((message) => (
            (JSON.parse(message) as { type: string }).type === 'editorContextCleared'
        ))).toBe(true);
        wrapper.unmount();

        const anotherPinia = createPinia();
        setActivePinia(anotherPinia);
        const reopened = mount(EditorApp, { global: { plugins: [anotherPinia], stubs: { SceneCanvas: true } } });
        await vi.waitFor(() => expect(reopened.find('.scene-tabs').exists()).toBe(true));
        await flushPromises();
        expect(reopened.findAll('.scene-tab')).toHaveLength(0);
        reopened.unmount();
    });

    it('manually reloads project context and rebuilds the current preview', async () => {
        const project = {
            name: 'demo',
            root: '/demo',
            scenes: ['src/scenes/Menu.scene'],
            images: ['assets/icon.png'],
            files: [
                { kind: 'scene', path: 'src/scenes/Menu.scene' },
                { kind: 'script', path: 'src/scenes/Menu.ts' },
                { kind: 'image', path: 'assets/icon.png' },
            ],
        };
        const bindings = {
            'src/scenes/Menu.scene': {
                className: 'Menu',
                interface: { props: {}, events: {}, slots: {} },
            },
        };
        let diskSource = source;
        let diskVersion = 'sha256:before';
        const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            if (url.startsWith('/api/project')) return Response.json(project);
            if (url === '/api/editor-ui-state') return Response.json({ autoSave: false, theme: 'system' });
            if (url === '/api/scene-bindings') return Response.json(bindings);
            if (url.startsWith('/api/scene?')) {
                if (init?.method === 'PUT') {
                    const body = JSON.parse(String(init.body)) as { source: string };
                    diskSource = body.source;
                    diskVersion = 'sha256:after';
                    return Response.json({ path: 'src/scenes/Menu.scene', version: diskVersion });
                }
                return Response.json({
                    path: 'src/scenes/Menu.scene',
                    source: diskSource,
                    version: diskVersion,
                });
            }
            throw new Error(`Unexpected Editor request: ${url}`);
        });
        vi.stubGlobal('fetch', fetcher);
        vi.stubGlobal('WebSocket', AcceptedEditorWebSocket);
        const previewRefreshes = vi.fn();
        const SceneCanvasStub = defineComponent({
            props: { projectTree: Object },
            setup(props) {
                watch(() => props.projectTree, () => previewRefreshes());
                return () => h('div', { 'data-testid': 'scene-canvas' });
            },
        });
        const pinia = createPinia();
        setActivePinia(pinia);
        const wrapper = mount(EditorApp, {
            global: {
                plugins: [pinia],
                stubs: { SceneCanvas: SceneCanvasStub },
            },
        });
        await vi.waitFor(() => expect(wrapper.find('button[aria-label="刷新"]').exists()).toBe(true));
        await flushPromises();
        const ui = useEditorUiStore();
        ui.selectedLocator = '0:title';
        ui.selectedLocators = ['0:title'];
        await flushPromises();
        const xInput = wrapper.get('input[data-prop="x"]');
        (xInput.element as HTMLInputElement).value = '48';
        await xInput.trigger('input');
        await xInput.trigger('blur');
        await vi.waitFor(() => expect(wrapper.get('button[aria-label="撤销"]').attributes('disabled')).toBeUndefined());
        expect(wrapper.get('button[aria-label="刷新"]').attributes('disabled')).toBeDefined();
        expect(wrapper.get('.sync-state').text()).toContain('未保存');
        await wrapper.get('button[aria-label="保存 Scene"]').trigger('click');
        await vi.waitFor(() => expect(wrapper.get('button[aria-label="刷新"]').attributes('disabled')).toBeUndefined());
        const previousPreviewRefreshes = previewRefreshes.mock.calls.length;

        await wrapper.get('button[aria-label="刷新"]').trigger('click');
        await vi.waitFor(() => expect(previewRefreshes.mock.calls.length).toBeGreaterThan(previousPreviewRefreshes));

        const urls = fetcher.mock.calls.map(([input]) => (
            typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
        ));
        expect(urls.filter((url) => url.startsWith('/api/project'))).toEqual(['/api/project', '/api/project?refresh=1']);
        expect(urls.filter((url) => url === '/api/scene-bindings')).toHaveLength(2);
        expect(fetcher.mock.calls.filter(([input, init]) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            return url.startsWith('/api/scene?') && init?.method !== 'PUT';
        })).toHaveLength(2);
        expect(ui.selectedLocator).toBe('0:title');
        expect(wrapper.get('button[aria-label="撤销"]').attributes('disabled')).toBeUndefined();
        wrapper.unmount();
    });

    it('runs global editing shortcuts without intercepting Inspector inputs', async () => {
        const project = {
            name: 'demo',
            root: '/demo',
            scenes: ['src/scenes/Menu.scene'],
            images: [],
            files: [
                { kind: 'scene', path: 'src/scenes/Menu.scene' },
                { kind: 'script', path: 'src/scenes/Menu.ts' },
            ],
        };
        let diskSource = source;
        let version = 0;
        const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            if (url === '/api/project') return Response.json(project);
            if (url === '/api/editor-ui-state') return Response.json({ autoSave: false, theme: 'system' });
            if (url === '/api/scene-bindings') return Response.json({});
            if (url.startsWith('/api/scene?')) {
                if (init?.method === 'PUT') {
                    diskSource = (JSON.parse(String(init.body)) as { source: string }).source;
                    version += 1;
                    return Response.json({
                        path: 'src/scenes/Menu.scene',
                        version: `sha256:${version}`,
                    });
                }
                return Response.json({
                    path: 'src/scenes/Menu.scene',
                    source: diskSource,
                    version: `sha256:${version}`,
                });
            }
            throw new Error(`Unexpected Editor request: ${url}`);
        });
        vi.stubGlobal('fetch', fetcher);
        vi.stubGlobal('WebSocket', AcceptedEditorWebSocket);
        const pinia = createPinia();
        setActivePinia(pinia);
        const host = document.createElement('div');
        document.body.append(host);
        const wrapper = mount(EditorApp, {
            attachTo: host,
            global: {
                plugins: [pinia],
                stubs: { SceneCanvas: true },
            },
        });
        const writeCount = () => fetcher.mock.calls.filter(([input, init]) => (
            String(input).startsWith('/api/scene?') && init?.method === 'PUT'
        )).length;
        const pressWindowKey = (init: KeyboardEventInit) => {
            const event = new KeyboardEvent('keydown', {
                bubbles: true,
                cancelable: true,
                ...init,
            });
            window.dispatchEvent(event);
            return event;
        };

        await vi.waitFor(() => expect(wrapper.find('[data-locator="0:title"]').exists()).toBe(true));
        await wrapper.get('[data-locator="0:title"]').trigger('click');
        const xInput = wrapper.get('input[data-prop="x"]');
        const inputDuplicate = new KeyboardEvent('keydown', {
            bubbles: true,
            cancelable: true,
            code: 'KeyD',
            ctrlKey: true,
            key: 'd',
        });
        xInput.element.dispatchEvent(inputDuplicate);
        xInput.element.dispatchEvent(new KeyboardEvent('keydown', {
            bubbles: true,
            cancelable: true,
            code: 'Backspace',
            key: 'Backspace',
        }));
        await flushPromises();
        expect(inputDuplicate.defaultPrevented).toBe(false);
        expect(writeCount()).toBe(0);
        expect(useEditorUiStore().selectedLocator).toBe('0:title');

        expect(pressWindowKey({ code: 'KeyD', ctrlKey: true, key: 'd' }).defaultPrevented).toBe(true);
        await vi.waitFor(() => expect(wrapper.find('[data-locator="1:title2"]').exists()).toBe(true));
        expect(writeCount()).toBe(0);

        const duplicateInput = wrapper.get('input[data-prop="x"]');
        duplicateInput.element.dispatchEvent(new KeyboardEvent('keydown', {
            bubbles: true,
            cancelable: true,
            code: 'KeyZ',
            key: 'z',
            metaKey: true,
        }));
        await flushPromises();
        expect(wrapper.find('[data-locator="1:title2"]').exists()).toBe(true);
        expect(writeCount()).toBe(0);

        pressWindowKey({ code: 'KeyZ', key: 'z', metaKey: true });
        await vi.waitFor(() => expect(wrapper.find('[data-locator="1:title2"]').exists()).toBe(false));
        expect(writeCount()).toBe(0);
        pressWindowKey({ code: 'KeyZ', ctrlKey: true, key: 'z', shiftKey: true });
        await vi.waitFor(() => expect(wrapper.find('[data-locator="1:title2"]').exists()).toBe(true));
        expect(writeCount()).toBe(0);

        pressWindowKey({ code: 'Delete', key: 'Delete' });
        await vi.waitFor(() => expect(wrapper.find('[data-locator="1:title2"]').exists()).toBe(false));
        expect(writeCount()).toBe(0);
        await wrapper.get('[data-locator="0:title"]').trigger('click');
        pressWindowKey({ code: 'KeyD', ctrlKey: true, key: 'd' });
        await vi.waitFor(() => expect(wrapper.find('[data-locator="1:title2"]').exists()).toBe(true));
        pressWindowKey({ code: 'Backspace', key: 'Backspace' });
        await vi.waitFor(() => expect(wrapper.find('[data-locator="1:title2"]').exists()).toBe(false));
        expect(writeCount()).toBe(0);

        await wrapper.get('[data-locator="0:title"]').trigger('pointerdown');
        expect(wrapper.get('.hierarchy-panel').classes()).toContain('is-dragging');
        expect(pressWindowKey({ code: 'Escape', key: 'Escape' }).defaultPrevented).toBe(true);
        await flushPromises();
        expect(wrapper.get('.hierarchy-panel').classes()).not.toContain('is-dragging');
        expect(useEditorUiStore().selectedLocator).toBe('0:title');
        pressWindowKey({ code: 'Escape', key: 'Escape' });
        expect(useEditorUiStore().selectedLocator).toBeUndefined();
        expect(writeCount()).toBe(0);
        await wrapper.get('[data-locator="0:title"]').trigger('click');
        const saveInput = wrapper.get('input[data-prop="x"]');
        (saveInput.element as HTMLInputElement).focus();
        (saveInput.element as HTMLInputElement).value = '48';
        await saveInput.trigger('input');
        const saveShortcut = new KeyboardEvent('keydown', {
            bubbles: true,
            cancelable: true,
            code: 'KeyS',
            ctrlKey: true,
            key: 's',
        });
        saveInput.element.dispatchEvent(saveShortcut);
        expect(saveShortcut.defaultPrevented).toBe(true);
        await vi.waitFor(() => expect(writeCount()).toBe(1));
        expect(diskSource).toContain('x="48"');
        wrapper.unmount();
        host.remove();
    });

    it('creates Image and Scene Instance nodes from indexed project assets', () => {
        const template = parseSceneTemplate([
            '<Scene name="Menu">',
            '  <Image id="image" texture="assets/existing.png" />',
            '  <Button id="button" scene="src/scenes/Button.scene" />',
            '</Scene>',
        ].join('\n'));

        expect(createSceneAssetNode(template, {
            kind: 'image',
            path: 'assets/icons/map.svg',
        }, { x: 24, y: 36 })).toMatchObject({
            kind: 'pixi',
            type: 'Image',
            id: 'image2',
            props: {
                x: 24,
                y: 36,
                width: 96,
                height: 96,
                fit: 'stretch',
                texture: 'assets/icons/map.svg',
            },
        });
        expect(createSceneAssetNode(template, {
            kind: 'scene',
            path: 'src/scenes/Button.scene',
        }, { x: 40, y: 52 })).toEqual({
            kind: 'sceneInstance',
            type: 'Button',
            id: 'button2',
            scene: 'src/scenes/Button.scene',
            props: { x: 40, y: 52 },
            events: {},
            slots: {},
        });
    });

    it('starts asset drags for indexed images and other Scenes only', async () => {
        const wrapper = mount(AssetsPanel, {
            props: {
                currentScene: 'src/scenes/Menu.scene',
                expandedDirectories: ['assets', 'assets/icons', 'src', 'src/scenes'],
                project: {
                    name: 'demo',
                    root: '/demo',
                    scenes: ['src/scenes/Menu.scene', 'src/scenes/Button.scene'],
                    images: ['assets/icons/map.svg'],
                    files: [
                        { kind: 'scene', path: 'src/scenes/Menu.scene' },
                        { kind: 'image', path: 'assets/icons/map.svg' },
                        { kind: 'file', path: 'data/config.json' },
                        { kind: 'scene', path: 'src/scenes/Button.scene' },
                        { kind: 'script', path: 'src/scenes/Menu.ts' },
                    ],
                },
            },
        });
        const currentScene = wrapper.get('[data-asset-path="src/scenes/Menu.scene"]');
        const buttonScene = wrapper.get('[data-asset-path="src/scenes/Button.scene"]');
        const image = wrapper.get('[data-asset-path="assets/icons/map.svg"]');

        expect(currentScene.attributes('data-asset-draggable')).toBe('false');
        expect(buttonScene.attributes('data-asset-draggable')).toBe('true');
        expect(image.attributes('data-asset-draggable')).toBe('true');

        const selectionEvent = new Event('selectstart', { bubbles: true, cancelable: true });
        buttonScene.get('span').element.dispatchEvent(selectionEvent);
        expect(selectionEvent.defaultPrevented).toBe(true);

        await buttonScene.trigger('pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
        window.dispatchEvent(new PointerEvent('pointermove', { clientX: 15, clientY: 10, pointerId: 1 }));
        await image.trigger('pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 2 });
        window.dispatchEvent(new PointerEvent('pointermove', { clientX: 15, clientY: 10, pointerId: 2 }));

        expect(wrapper.emitted('assetDragStart')).toEqual([
            [{ kind: 'scene', path: 'src/scenes/Button.scene' }],
            [{ kind: 'image', path: 'assets/icons/map.svg' }],
        ]);
    });

    it.each([false, true])('opens an image through the local service and surfaces launch errors (failure=%s)', async (failure) => {
        const assetPath = 'assets/图标 & 按钮.png';
        const project = {
            name: 'demo', root: '/demo', scenes: ['src/scenes/Menu.scene'], images: [assetPath],
            files: [{ kind: 'scene', path: 'src/scenes/Menu.scene' }, { kind: 'image', path: assetPath }],
        };
        const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            if (url === '/api/project') return Response.json(project);
            if (url === '/api/editor-ui-state') return Response.json({ autoSave: false, theme: 'system', assetTreeExpandedDirectories: ['assets'] });
            if (url === '/api/scene-bindings') return Response.json({});
            if (url.startsWith('/api/scene?')) return Response.json({ path: 'src/scenes/Menu.scene', source, version: 'sha256:before' });
            if (url.startsWith('/api/open-file?') && init?.method === 'POST') {
                return failure ? Response.json({ error: '无法使用系统默认程序打开图片' }, { status: 500 }) : Response.json({ ok: true });
            }
            throw new Error('Unexpected Editor request: ' + url);
        });
        vi.stubGlobal('fetch', fetcher);
        vi.stubGlobal('WebSocket', AcceptedEditorWebSocket);
        const pinia = createPinia();
        setActivePinia(pinia);
        const wrapper = mount(EditorApp, { global: { plugins: [pinia], stubs: { SceneCanvas: true } } });
        try {
            await vi.waitFor(() => expect(useEditorUiStore().currentScenePath).toBe('src/scenes/Menu.scene'));
            useEditorUiStore().selectedLocator = '0:title';
            useEditorUiStore().selectedLocators = ['0:title'];
            await flushPromises();
            await wrapper.get(`[data-asset-path="${assetPath}"]`).trigger('dblclick');
            await flushPromises();

            const requests = fetcher.mock.calls.filter(([input]) => String(input).startsWith('/api/open-file?'));
            expect(requests).toHaveLength(1);
            expect(requests[0]).toEqual([`/api/open-file?path=${encodeURIComponent(assetPath)}`, { method: 'POST' }]);
            expect(useEditorUiStore().currentScenePath).toBe('src/scenes/Menu.scene');
            expect(useEditorUiStore().selectedLocators).toEqual(['0:title']);
            expect(fetcher.mock.calls.some(([, init]) => init?.method === 'PUT' && String(init.body).includes('expectedVersion'))).toBe(false);
            expect(wrapper.text().includes('无法使用系统默认程序打开图片')).toBe(failure);
        } finally {
            wrapper.unmount();
        }
    });

    it('restores and writes asset tree expansion through the Editor service', async () => {
        const project = {
            name: 'demo',
            root: '/demo',
            scenes: ['src/scenes/Menu.scene'],
            images: ['assets/icons/map.svg'],
            files: [
                { kind: 'image', path: 'assets/icons/map.svg' },
                { kind: 'scene', path: 'src/scenes/Menu.scene' },
                { kind: 'script', path: 'src/scenes/Menu.ts' },
            ],
        };
        let assetTreeExpandedDirectories = ['assets', 'assets/icons'];
        let autoSave = false;
        let theme = 'dark';
        const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            if (url === '/api/project') return Response.json(project);
            if (url === '/api/editor-ui-state') {
                if (init?.method === 'PUT') {
                    const state = JSON.parse(String(init.body)) as {
                        assetTreeExpandedDirectories: string[];
                        autoSave: boolean;
                        theme: string;
                    };
                    assetTreeExpandedDirectories = state.assetTreeExpandedDirectories;
                    autoSave = state.autoSave;
                    theme = state.theme;
                }
                return Response.json({ assetTreeExpandedDirectories, autoSave, theme });
            }
            if (url === '/api/scene-bindings') return Response.json({});
            if (url.startsWith('/api/scene?')) {
                return Response.json({
                    path: 'src/scenes/Menu.scene',
                    source,
                    version: 'sha256:before',
                });
            }
            throw new Error('Unexpected Editor request: ' + url);
        });
        vi.stubGlobal('fetch', fetcher);
        vi.stubGlobal('WebSocket', AcceptedEditorWebSocket);
        const pinia = createPinia();
        setActivePinia(pinia);
        const wrapper = mount(EditorApp, {
            global: {
                plugins: [pinia],
                stubs: { SceneCanvas: true },
            },
        });

        await vi.waitFor(() => expect(useEditorUiStore().currentScenePath).toBe('src/scenes/Menu.scene'));
        expect(document.documentElement.dataset.theme).toBe('dark');
        await vi.waitFor(() => expect(wrapper.find('[data-asset-path="assets/icons/map.svg"]').exists()).toBe(true));
        expect(wrapper.get('[data-asset-directory="src"]').attributes('aria-expanded')).toBe('false');
        await wrapper.get('[data-asset-directory="assets"]').trigger('click');
        await vi.waitFor(() => expect(assetTreeExpandedDirectories).toEqual(['assets/icons']));
        expect(fetcher.mock.calls.some(([input, init]) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            return url === '/api/editor-ui-state' && init?.method === 'PUT';
        })).toBe(true);
        await wrapper.get('button[aria-label="设置"]').trigger('click');
        const autoSaveInput = await vi.waitFor(() => {
            const input = document.querySelector<HTMLInputElement>('input[aria-label="自动保存"]');
            expect(input).not.toBeNull();
            return input!;
        });
        expect(autoSaveInput.checked).toBe(false);
        const lightThemeButton = document.querySelector<HTMLButtonElement>('button[aria-label="浅色主题"]');
        expect(lightThemeButton).not.toBeNull();
        lightThemeButton!.click();
        await vi.waitFor(() => expect(theme).toBe('light'));
        expect(document.documentElement.dataset.theme).toBe('light');
        const systemThemeButton = document.querySelector<HTMLButtonElement>('button[aria-label="跟随系统主题"]');
        expect(systemThemeButton).not.toBeNull();
        systemThemeButton!.click();
        await vi.waitFor(() => expect(theme).toBe('system'));
        expect(document.documentElement.dataset.theme).toBe('system');
        autoSaveInput.click();
        await vi.waitFor(() => expect(autoSave).toBe(true));
        wrapper.unmount();
    });

    it('locates an Inspector image reference in the asset tree', async () => {
        const imageSource = [
            '<Scene name="Menu">',
            '  <Image id="icon" texture="assets/icons/map.svg" />',
            '</Scene>',
            '',
        ].join('\n');
        const project = {
            name: 'demo',
            root: '/demo',
            scenes: ['src/scenes/Menu.scene'],
            images: ['assets/icons/map.svg'],
            files: [
                { kind: 'image', path: 'assets/icons/map.svg' },
                { kind: 'scene', path: 'src/scenes/Menu.scene' },
            ],
        };
        const fetcher = vi.fn(async (input: string | URL | Request) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            if (url === '/api/project') return Response.json(project);
            if (url === '/api/editor-ui-state') return Response.json({ autoSave: false, theme: 'system' });
            if (url === '/api/scene-bindings') return Response.json({});
            if (url.startsWith('/api/scene?')) {
                return Response.json({
                    path: 'src/scenes/Menu.scene',
                    source: imageSource,
                    version: 'sha256:before',
                });
            }
            throw new Error('Unexpected Editor request: ' + url);
        });
        vi.stubGlobal('fetch', fetcher);
        vi.stubGlobal('WebSocket', AcceptedEditorWebSocket);
        const pinia = createPinia();
        setActivePinia(pinia);
        const wrapper = mount(EditorApp, {
            global: {
                plugins: [pinia],
                stubs: { SceneCanvas: true },
            },
        });

        await vi.waitFor(() => expect(useEditorUiStore().currentScenePath).toBe('src/scenes/Menu.scene'));
        useEditorUiStore().selectedLocator = '0:icon';
        await flushPromises();
        await wrapper.get('button[aria-label="收起资产面板"]').trigger('click');
        expect(wrapper.get('.left-panel').classes()).toContain('collapsed');
        await wrapper.get('input[data-prop="texture"]').trigger('click');
        await vi.waitFor(() => expect(wrapper.get('.left-panel').classes()).not.toContain('collapsed'));
        await vi.waitFor(() => expect(wrapper.get('[data-asset-path="assets/icons/map.svg"]').classes())
            .toContain('focused'));
        wrapper.unmount();
    });

    it('starts the asset tree folded except for the current Scene path and persists user changes', async () => {
        const wrapper = mount(AssetsPanel, {
            props: {
                currentScene: 'src/scenes/Menu.scene',
                project: {
                    name: 'demo',
                    root: '/demo',
                    scenes: ['src/scenes/Menu.scene', 'src/scenes/Button.scene'],
                    images: ['assets/icons/map.svg'],
                    files: [
                        { kind: 'image', path: 'assets/icons/map.svg' },
                        { kind: 'file', path: 'data/config.json' },
                        { kind: 'scene', path: 'src/scenes/Button.scene' },
                        { kind: 'scene', path: 'src/scenes/Menu.scene' },
                        { kind: 'script', path: 'src/scenes/Menu.ts' },
                    ],
                },
            },
        });

        expect(wrapper.find('[data-asset-directory="assets"]').exists()).toBe(true);
        expect(wrapper.find('[data-asset-directory="src"]').exists()).toBe(true);
        expect(wrapper.find('[data-asset-directory="src/scenes"]').exists()).toBe(true);
        expect(wrapper.find('[data-asset-directory="assets/icons"]').exists()).toBe(false);
        expect(wrapper.find('[data-asset-path="data/config.json"]').exists()).toBe(false);
        expect(wrapper.find('[data-asset-path="src/scenes/Menu.ts"]').exists()).toBe(false);
        expect(wrapper.text()).not.toContain('SCENES');
        expect(wrapper.text()).not.toContain('IMAGES');
        expect(wrapper.findAll('.asset-row').map((row) => (
            row.attributes('data-asset-directory') ?? row.attributes('data-asset-path')
        ))).toEqual([
            'assets',
            'src',
            'src/scenes',
            'src/scenes/Button.scene',
            'src/scenes/Menu.scene',
        ]);

        const currentScene = wrapper.get('[data-asset-path="src/scenes/Menu.scene"]');
        const buttonScene = wrapper.get('[data-asset-path="src/scenes/Button.scene"]');
        expect(currentScene.classes()).toContain('selected');
        expect(currentScene.attributes('title')).toBe('src/scenes/Menu.scene');
        await buttonScene.trigger('dblclick');
        expect(wrapper.emitted('openScene')).toEqual([['src/scenes/Button.scene']]);

        const assets = wrapper.get('[data-asset-directory="assets"]');
        expect(assets.attributes('aria-expanded')).toBe('false');
        await assets.trigger('click');
        expect(assets.attributes('aria-expanded')).toBe('true');
        expect(wrapper.find('[data-asset-path="assets/icons/map.svg"]').exists()).toBe(false);
        const icons = wrapper.get('[data-asset-directory="assets/icons"]');
        expect(icons.attributes('aria-expanded')).toBe('false');
        await icons.trigger('click');
        const image = wrapper.get('[data-asset-path="assets/icons/map.svg"]');
        const thumbnail = image.get('img.asset-thumbnail');
        expect(image.attributes('title')).toBe('assets/icons/map.svg');
        expect(thumbnail.attributes()).toMatchObject({
            alt: '',
            draggable: 'false',
            src: '/api/file?path=assets%2Ficons%2Fmap.svg&generation=0',
        });
        await image.trigger('pointerdown', { button: 0, pointerId: 1 });
        await image.trigger('pointerup', { button: 0, pointerId: 1 });
        expect(wrapper.emitted('previewImage')).toEqual([['assets/icons/map.svg']]);
        expect(wrapper.emitted('openAsset')).toBeUndefined();
        await image.trigger('dblclick');
        expect(wrapper.emitted('openAsset')).toEqual([['assets/icons/map.svg']]);
        expect(wrapper.emitted('openScene')).toEqual([['src/scenes/Button.scene']]);
        expect(wrapper.emitted('assetTreeExpansionChange')).toEqual([
            [['assets', 'src', 'src/scenes']],
            [['assets', 'assets/icons', 'src', 'src/scenes']],
        ]);
        const currentProject = wrapper.props().project!;
        await wrapper.setProps({
            project: {
                ...currentProject,
                files: [...currentProject.files],
            },
        });
        expect(wrapper.get('img.asset-thumbnail').attributes('src'))
            .toBe('/api/file?path=assets%2Ficons%2Fmap.svg&generation=1');
    });

    it('restores an explicitly saved asset tree expansion set', () => {
        const wrapper = mount(AssetsPanel, {
            props: {
                currentScene: 'src/scenes/Menu.scene',
                expandedDirectories: ['assets', 'assets/icons'],
                project: {
                    name: 'demo',
                    root: '/demo',
                    scenes: ['src/scenes/Menu.scene'],
                    images: ['assets/icons/map.svg'],
                    files: [
                        { kind: 'image', path: 'assets/icons/map.svg' },
                        { kind: 'scene', path: 'src/scenes/Menu.scene' },
                    ],
                },
            },
        });

        expect(wrapper.get('[data-asset-directory="assets"]').attributes('aria-expanded')).toBe('true');
        expect(wrapper.get('[data-asset-directory="assets/icons"]').attributes('aria-expanded')).toBe('true');
        expect(wrapper.find('[data-asset-path="assets/icons/map.svg"]').exists()).toBe(true);
        expect(wrapper.get('[data-asset-directory="src"]').attributes('aria-expanded')).toBe('false');
        expect(wrapper.find('[data-asset-path="src/scenes/Menu.scene"]').exists()).toBe(false);
    });

    it('locates an asset by expanding its directories and focusing its row', async () => {
        const wrapper = mount(AssetsPanel, {
            props: {
                focusAsset: { generation: 1, path: 'assets/icons/map.svg' },
                project: {
                    name: 'demo',
                    root: '/demo',
                    scenes: [],
                    images: ['assets/icons/map.svg'],
                    files: [{ kind: 'image', path: 'assets/icons/map.svg' }],
                },
            },
        });

        await flushPromises();

        expect(wrapper.get('[data-asset-directory="assets"]').attributes('aria-expanded')).toBe('true');
        expect(wrapper.get('[data-asset-directory="assets/icons"]').attributes('aria-expanded')).toBe('true');
        expect(wrapper.get('[data-asset-path="assets/icons/map.svg"]').classes()).toContain('focused');
        expect(wrapper.emitted('assetTreeExpansionChange')).toEqual([[['assets', 'assets/icons']]]);
        wrapper.unmount();
    });

    it('assigns unique ids throughout a duplicated subtree', () => {
        const template = parseSceneTemplate([
            '<Scene name="Menu">',
            '  <Group id="panel"><Text id="title" /></Group>',
            '</Scene>',
        ].join('\n'));

        const copy = duplicateSceneNode(template, template.children[0]);

        expect(copy).toMatchObject({
            id: 'panel2',
            children: [{ id: 'title2' }],
        });
    });

    it('keeps only UI state in Pinia', () => {
        setActivePinia(createPinia());

        const state = useEditorUiStore().$state;

        expect(Object.keys(state).sort()).toEqual([
            'currentScenePath',
            'selectedLocator',
            'selectedLocators',
            'syncState',
        ]);
        expect(state).not.toHaveProperty('source');
        expect(state).not.toHaveProperty('template');
    });

    it('previews Inspector input and commits it on blur', async () => {
        const api = createApi();
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const events: unknown[] = [];
        const revision = ref(0);
        document.subscribe((event) => {
            events.push(event);
            if (event.type === 'commandApplied') {
                revision.value += 1;
            }
        });
        const wrapper = mount(defineComponent({
            setup() {
                return () => h(InspectorPanel, {
                    document,
                    revision: revision.value,
                    selected: '0:title',
                    selections: ['0:title'],
                });
            },
        }));
        const input = wrapper.get('input[data-prop="x"]');

        (input.element as HTMLInputElement).value = '48';
        await input.trigger('input');

        expect(events).toContainEqual({
            type: 'nodePropPreview',
            locator: '0:title',
            prop: 'x',
            value: 48,
        });
        expect(api.writeScene).not.toHaveBeenCalled();

        await input.trigger('blur');
        await flushPromises();

        expect(api.writeScene).toHaveBeenCalledTimes(1);
        expect(api.writeScene.mock.calls[0]?.[1]).toContain('x="48"');
        expect((wrapper.get('input[data-prop="x"]').element as HTMLInputElement).value).toBe('48');
        wrapper.unmount();
    });

    it('edits Scene root Group properties, Editor defaults, and native events without changing scripts', async () => {
        const api = createApi();
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api));
        const revision = ref(0);
        document.subscribe((event) => { if (event.type === 'commandApplied') revision.value += 1; });
        const sceneInterfaces: Record<string, SceneTemplateInterface> = {
            'src/scenes/Menu.scene': {
                props: {
                    labelText: { type: 'string', default: '脚本' },
                    rectTransform: { type: 'struct', struct: 'RectTransform', fields: { x: { type: 'number', default: 1 } } },
                },
                events: {}, slots: {},
            },
        };
        const wrapper = mount(defineComponent({
            setup() {
                return () => h(InspectorPanel, {
                    document, revision: revision.value, selected: undefined, selections: [], sceneInterfaces,
                });
            },
        }));
        expect(wrapper.text()).toContain('Scene · Group');
        expect(wrapper.find('.panel-empty').exists()).toBe(false);
        expect((wrapper.get('input[data-prop="default.labelText"]').element as HTMLInputElement).value).toBe('脚本');
        const defaultInput = wrapper.get('input[data-prop="default.labelText"]');
        (defaultInput.element as HTMLInputElement).value = '编辑器';
        await defaultInput.trigger('input');
        await defaultInput.trigger('blur');
        await flushPromises();
        expect(document.source).toContain('default.labelText="编辑器"');

        const structInput = wrapper.get('input[data-prop="default.rectTransform.x"]');
        (structInput.element as HTMLInputElement).value = '12';
        await structInput.trigger('input');
        await structInput.trigger('blur');
        await flushPromises();
        expect(document.source).toContain('default.rectTransform.x="12"');

        const eventInput = wrapper.get('input[data-event="pointertap"]');
        (eventInput.element as HTMLInputElement).value = 'handleTap';
        await eventInput.trigger('input');
        await eventInput.trigger('blur');
        await flushPromises();
        expect(document.source).toContain('on:pointertap="handleTap"');
        expect(api.writeScene).not.toHaveBeenCalled();
        await document.save();
        expect(api.writeScene).toHaveBeenCalledTimes(1);
        wrapper.unmount();
    });

    it.each([
        { key: 'width', value: '300', attribute: 'width="300"' },
        { key: 'default.labelText', value: '编辑器', attribute: 'default.labelText="编辑器"' },
        { key: 'default.rectTransform.x', value: '12', attribute: 'default.rectTransform.x="12"' },
    ])('keeps root $key edits undoable once and preserves redo on unchanged blur', async ({ key, value, attribute }) => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: '<Scene name="Menu" width="200" />',
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api));
        const original = document.source;
        const revision = ref(0);
        document.subscribe((event) => { if (event.type === 'commandApplied') revision.value += 1; });
        const sceneInterfaces: Record<string, SceneTemplateInterface> = {
            'src/scenes/Menu.scene': {
                props: {
                    labelText: { type: 'string', default: '脚本' },
                    rectTransform: { type: 'struct', struct: 'RectTransform', fields: { x: { type: 'number', default: 1 } } },
                },
                events: {}, slots: {},
            },
        };
        const wrapper = mount(defineComponent({
            setup() {
                return () => h(InspectorPanel, {
                    document, revision: revision.value, selections: [], sceneInterfaces,
                });
            },
        }));
        try {
            const input = wrapper.get(`input[data-prop="${key}"]`);
            await input.trigger('blur');
            await flushPromises();
            expect(document.source).toBe(original);
            expect(document.canUndo).toBe(false);

            (input.element as HTMLInputElement).value = value;
            await input.trigger('input');
            input.element.dispatchEvent(new Event('change', { bubbles: true }));
            input.element.dispatchEvent(new Event('blur'));
            await flushPromises();
            expect(revision.value).toBe(1);
            expect(document.source).toContain(attribute);
            const edited = document.source;

            await document.undo();
            await flushPromises();
            expect(document.source).toBe(original);
            expect(document.canUndo).toBe(false);
            expect(document.canRedo).toBe(true);
            await wrapper.get(`input[data-prop="${key}"]`).trigger('blur');
            await flushPromises();
            expect(document.source).toBe(original);
            expect(document.canRedo).toBe(true);

            await document.redo();
            await flushPromises();
            expect(document.source).toBe(edited);
            await wrapper.get(`button[aria-label="重置 ${key}"]`).trigger('click');
            await flushPromises();
            expect(document.source).not.toContain(attribute);
            await document.undo();
            expect(document.source).toBe(edited);
            expect(api.writeScene).not.toHaveBeenCalled();
        } finally {
            wrapper.unmount();
        }
    });

    it('shows a child Scene Editor default when its instance has no explicit value', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: '<Scene name="Menu"><Button id="button" scene="./Button.scene" /></Scene>',
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api));
        const wrapper = mount(InspectorPanel, {
            props: {
                document, revision: 0, selected: '0:button', selections: ['0:button'],
                sceneInterfaces: {
                    'src/scenes/Button.scene': {
                        props: { labelText: { type: 'string', default: '脚本' } }, events: {}, slots: {},
                    },
                },
                sceneDefaults: { 'src/scenes/Button.scene': { labelText: '编辑器' } },
            },
        });
        expect((wrapper.get('input[data-prop="labelText"]').element as HTMLInputElement).value).toBe('编辑器');
        wrapper.unmount();
    });

    it('edits a node id in the Inspector and follows the relocated selection', async () => {
        const api = createApi();
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const revision = ref(0);
        const selected = ref('0:title');
        document.subscribe((event) => {
            if (event.type === 'commandApplied') {
                revision.value += 1;
                if (event.selection?.type === 'node') {
                    selected.value = event.selection.node;
                }
            }
        });
        const wrapper = mount(defineComponent({
            setup() {
                return () => h(InspectorPanel, {
                    document,
                    revision: revision.value,
                    selected: selected.value,
                    selections: selected.value ? [selected.value] : [],
                });
            },
        }));
        const input = wrapper.get('input[data-node-id]');

        expect((input.element as HTMLInputElement).value).toBe('title');
        (input.element as HTMLInputElement).value = 'headline';
        await input.trigger('input');
        await input.trigger('blur');
        await flushPromises();

        expect(document.source).toContain('<Text id="headline"');
        expect(selected.value).toBe('0:headline');
        expect((wrapper.get('input[data-node-id]').element as HTMLInputElement).value).toBe('headline');
        expect(api.writeScene).toHaveBeenCalledTimes(1);
        wrapper.unmount();
    });

    it('keeps invalid node id edits visible and restores the previous id', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Text id="title" text="开始" />',
                '  <Text id="footer" text="结束" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                revision: 0,
                selected: '0:title',
                selections: ['0:title'],
            },
        });
        const input = wrapper.get('input[data-node-id]');

        (input.element as HTMLInputElement).value = '';
        await input.trigger('input');
        await input.trigger('blur');
        expect((wrapper.get('input[data-node-id]').element as HTMLInputElement).value).toBe('title');
        expect(wrapper.get('input[data-node-id]').classes()).toContain('is-invalid');
        expect(wrapper.text()).toContain('节点 ID 不能为空。');

        (input.element as HTMLInputElement).value = 'headline';
        await input.trigger('input');
        expect(wrapper.get('input[data-node-id]').classes()).not.toContain('is-invalid');
        expect(wrapper.get('input[data-node-id]').attributes('aria-invalid')).toBeUndefined();

        (input.element as HTMLInputElement).value = 'footer';
        await input.trigger('input');
        await input.trigger('blur');
        await flushPromises();
        expect((wrapper.get('input[data-node-id]').element as HTMLInputElement).value).toBe('title');
        expect(wrapper.get('input[data-node-id]').classes()).toContain('is-invalid');
        expect(wrapper.text()).toContain('Scene node id "footer" is already in use.');
        expect(api.writeScene).not.toHaveBeenCalled();
        wrapper.unmount();
    });

    it('keeps color input as hex through change and blur with one commit', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Rect id="panel" fillColor="#09101b" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const events: unknown[] = [];
        const revision = ref(0);
        document.subscribe((event) => {
            events.push(event);
            if (event.type === 'commandApplied') {
                revision.value += 1;
            }
        });
        const wrapper = mount(defineComponent({
            setup() {
                return () => h(InspectorPanel, {
                    document,
                    revision: revision.value,
                    selected: '0:panel',
                    selections: ['0:panel'],
                });
            },
        }));
        const input = wrapper.get('input[data-prop="fillColor"]');

        expect((input.element as HTMLInputElement).value).toBe('#09101b');
        (input.element as HTMLInputElement).value = '#123456';
        await input.trigger('input');

        expect(events).toContainEqual({
            type: 'nodePropPreview',
            locator: '0:panel',
            prop: 'fillColor',
            value: 0x123456,
        });

        await input.trigger('change');
        await input.trigger('blur');
        await flushPromises();

        expect(api.writeScene).toHaveBeenCalledTimes(1);
        expect(document.source).toContain('fillColor="#123456"');
        expect((wrapper.get('input[data-prop="fillColor"]').element as HTMLInputElement).value).toBe('#123456');
        expect(events.filter((event) => (
            typeof event === 'object'
            && event !== null
            && 'type' in event
            && event.type === 'commandApplied'
        ))).toHaveLength(1);

        await document.undo();
        await flushPromises();
        expect(document.source).toContain('fillColor="#09101b"');
        wrapper.unmount();
    });

    it('shows optional frame layout fields and commits a new constraint', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Rect id="panel" left="20" top="10" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const events: unknown[] = [];
        document.subscribe((event) => events.push(event));
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                revision: 0,
                selected: '0:panel',
                selections: ['0:panel'],
            },
        });

        expect((wrapper.get('input[data-prop="left"]').element as HTMLInputElement).value).toBe('20');
        expect((wrapper.get('input[data-prop="right"]').element as HTMLInputElement).value).toBe('');
        expect((wrapper.get('input[data-prop="top"]').element as HTMLInputElement).value).toBe('10');
        expect((wrapper.get('input[data-prop="bottom"]').element as HTMLInputElement).value).toBe('');
        expect((wrapper.get('input[data-prop="horizontal"]').element as HTMLInputElement).value).toBe('');
        expect((wrapper.get('input[data-prop="vertical"]').element as HTMLInputElement).value).toBe('');

        const right = wrapper.get('input[data-prop="right"]');
        (right.element as HTMLInputElement).value = '30';
        await right.trigger('input');

        expect(events).toContainEqual({
            type: 'nodePropPreview',
            locator: '0:panel',
            prop: 'right',
            value: 30,
        });

        await right.trigger('blur');
        await flushPromises();

        expect(api.writeScene).toHaveBeenCalledTimes(1);
        expect(api.writeScene.mock.calls[0]?.[1]).toContain('right="30"');
        wrapper.unmount();
    });

    it('applies constraint shortcuts with one undo step and preserves the other axis', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: '<Scene name="Menu"><Rect id="panel" left="20" right="30" horizontal="8" top="10" /></Scene>',
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api));
        const revision = ref(0);
        document.subscribe((event) => { if (event.type === 'commandApplied') revision.value++; });
        const wrapper = mount(defineComponent({
            setup: () => () => h(InspectorPanel, {
                document, revision: revision.value, selected: '0:panel', selections: ['0:panel'],
            }),
        }));
        const nodeProps = () => (document.template.children[0] as { props: Record<string, unknown> }).props;

        expect((wrapper.get('[data-layout-toggle="left"]').element as HTMLInputElement).checked).toBe(true);
        expect(wrapper.get('[data-prop="horizontal"]').attributes('title')).toContain('未生效');
        await wrapper.get('[data-layout-preset="horizontal"]').trigger('click');
        await flushPromises();
        expect(nodeProps()).toMatchObject({ horizontal: 0, top: 10 });
        expect(nodeProps()).not.toHaveProperty('left');
        expect(nodeProps()).not.toHaveProperty('right');
        expect((wrapper.get('[data-layout-toggle="horizontal"]').element as HTMLInputElement).checked).toBe(true);
        expect(wrapper.get('[data-prop="x"]').attributes('disabled')).toBeDefined();
        expect(wrapper.get('.layout-control-note').text()).toContain('X 由 水平偏移 控制');
        await wrapper.get('[data-layout-preset="horizontal"]').trigger('click');

        await document.undo();
        await flushPromises();
        expect(nodeProps()).toMatchObject({ left: 20, right: 30, horizontal: 8, top: 10 });
        expect(document.canUndo).toBe(false);
        await document.redo();
        await wrapper.get('[data-layout-preset="stretchY"]').trigger('click');
        await flushPromises();
        expect(nodeProps()).toMatchObject({ horizontal: 0, top: 0, bottom: 0 });
        await wrapper.get('[data-layout-preset="clear"]').trigger('click');
        await flushPromises();
        expect(nodeProps()).not.toHaveProperty('horizontal');
        expect(wrapper.get('[data-prop="x"]').attributes('disabled')).toBeUndefined();
        expect(api.writeScene).not.toHaveBeenCalled();
        wrapper.unmount();
    });

    it('toggles diagram constraints using preview geometry and preserves size when releasing stretch', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: '<Scene name="Menu"><Rect id="panel" x="50" width="80" left="20" right="30" /></Scene>',
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api));
        const revision = ref(0);
        document.subscribe((event) => { if (event.type === 'commandApplied') revision.value++; });
        const wrapper = mount(defineComponent({
            setup: () => () => h(InspectorPanel, {
                document, revision: revision.value, selected: '0:panel', selections: ['0:panel'],
                readLayoutFrame: () => ({ x: 20, y: 40, width: 450, height: 60, parentWidth: 500, parentHeight: 300 }),
            }),
        }));
        const nodeProps = () => (document.template.children[0] as { props: Record<string, unknown> }).props;
        await wrapper.get('[data-layout-toggle="vertical"]').setValue(true);
        await flushPromises();
        expect(nodeProps().vertical).toBe(-80);
        expect(nodeProps()).toMatchObject({ left: 20, right: 30 });
        await document.undo();
        await flushPromises();
        await wrapper.get('[data-layout-toggle="right"]').setValue(false);
        await flushPromises();
        expect(nodeProps()).toMatchObject({ width: 450, left: 20 });
        expect(nodeProps()).not.toHaveProperty('right');
        await wrapper.get('[data-layout-toggle="left"]').setValue(false);
        await flushPromises();
        expect(nodeProps()).toMatchObject({ x: 20, width: 450 });
        expect(nodeProps()).not.toHaveProperty('left');
        await document.undo();
        await document.undo();
        expect(nodeProps()).toMatchObject({ x: 50, width: 80, left: 20, right: 30 });
        expect(document.canUndo).toBe(false);
        wrapper.unmount();
    });

    it('keeps root constraint controls in sync with commands and undo', async () => {
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', createApi()));
        const revision = ref(0);
        document.subscribe((event) => { if (event.type === 'commandApplied') revision.value++; });
        const wrapper = mount(defineComponent({
            setup: () => () => h(InspectorPanel, { document, revision: revision.value, selections: [] }),
        }));
        await wrapper.get('[data-layout-preset="right"]').trigger('click');
        await flushPromises();
        expect(document.template.props.right).toBe(0);
        expect((wrapper.get('[data-layout-toggle="right"]').element as HTMLInputElement).checked).toBe(true);
        await document.undo();
        await flushPromises();
        expect(document.template.props).not.toHaveProperty('right');
        expect((wrapper.get('[data-layout-toggle="right"]').element as HTMLInputElement).checked).toBe(false);
        wrapper.unmount();
    });

    it('removes a layout constraint when its input is cleared and restores it with undo', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: '<Scene name="Menu"><Rect id="panel" left="20" /></Scene>',
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const wrapper = mount(InspectorPanel, {
            props: { document, revision: 0, selected: '0:panel', selections: ['0:panel'] },
        });
        const input = wrapper.get('[data-prop="left"]');
        expect(input.attributes('aria-label')).toBe('左边距');
        expect(wrapper.get('[data-prop="right"]').attributes('placeholder')).toBe('未设置');
        await input.setValue('');
        await input.trigger('blur');
        await flushPromises();
        expect(api.writeScene).toHaveBeenCalledTimes(1);
        expect(api.writeScene.mock.calls[0]?.[1]).not.toContain('left=');
        await document.undo();
        expect(api.writeScene.mock.calls[1]?.[1]).toContain('left="20"');
        wrapper.unmount();
    });

    it('applies constraint shortcuts to mixed selections atomically and protects bound axes', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: '<Scene name="Menu"><Rect id="first" left="20" top="{offset}" /><Rect id="second" right="30" /></Scene>',
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api));
        const wrapper = mount(InspectorPanel, {
            props: { document, revision: 0, selected: '0:first', selections: ['0:first', '1:second'] },
        });
        expect((wrapper.get('[data-layout-toggle="left"]').element as HTMLInputElement).indeterminate).toBe(true);
        expect((wrapper.get('[data-layout-toggle="right"]').element as HTMLInputElement).indeterminate).toBe(true);
        expect(wrapper.get('[data-layout-preset="vertical"]').attributes('disabled')).toBeDefined();
        await wrapper.get('[data-layout-preset="horizontal"]').trigger('click');
        await flushPromises();
        const [first, second] = document.template.children as Array<{ props: Record<string, unknown> }>;
        expect(first.props).toEqual({ horizontal: 0, top: { kind: 'binding', path: ['offset'] } });
        expect(second.props).toEqual({ horizontal: 0 });
        await document.undo();
        expect(first.props).toEqual({ left: 20, top: { kind: 'binding', path: ['offset'] } });
        expect(second.props).toEqual({ right: 30 });
        expect(document.canUndo).toBe(false);
        wrapper.unmount();
    });

    it('makes transform fields read-only when frame layout controls their result', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Battle.scene',
            source: [
                '<Scene name="Battle">',
                '  <Group id="battleArea" x="0" y="80" width="720" height="1100" left="0" right="0" top="0" bottom="0" />',
                '  <Group id="enemyArea" x="0" y="0" width="720" height="600" horizontal="0" vertical="-232.11" />',
                '  <Group id="playerArea" x="0" y="600" width="720" height="500" bottom="0" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Battle.scene', api, { autoSave: true }));
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                revision: 0,
                selected: '0:battleArea',
                selections: ['0:battleArea'],
            },
        });

        for (const prop of ['x', 'y', 'width', 'height']) {
            expect(wrapper.get(`[data-prop="${prop}"]`).attributes('disabled')).toBeDefined();
        }
        expect(wrapper.get('[data-prop="left"]').attributes('disabled')).toBeUndefined();
        expect(wrapper.get('[data-prop="x"]').attributes('title')).toContain('布局');

        await wrapper.setProps({ selected: '1:enemyArea', selections: ['1:enemyArea'] });
        await flushPromises();
        expect(wrapper.get('input[data-prop="x"]').attributes('disabled')).toBeDefined();
        expect(wrapper.get('input[data-prop="y"]').attributes('disabled')).toBeDefined();
        expect(wrapper.get('input[data-prop="width"]').attributes('disabled')).toBeUndefined();
        expect(wrapper.get('input[data-prop="height"]').attributes('disabled')).toBeUndefined();

        await wrapper.setProps({ selected: '2:playerArea', selections: ['2:playerArea'] });
        await flushPromises();
        expect(wrapper.get('input[data-prop="y"]').attributes('disabled')).toBeDefined();
        expect(wrapper.get('input[data-prop="x"]').attributes('disabled')).toBeUndefined();
        wrapper.unmount();
    });

    it('groups related Inspector fields into semantic sections and paired rows', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <NineImage id="panel" texture="assets/panel.png" anchorX="0.5" anchorY="0.5" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                revision: 0,
                selected: '0:panel',
                selections: ['0:panel'],
            },
        });

        expect(wrapper.findAll('[data-inspector-section]').map((section) => ({
            key: section.attributes('data-inspector-section'),
            title: section.get('.inspector-section-title').text(),
        }))).toEqual([
            { key: 'identity', title: '节点' },
            { key: 'transform', title: '变换' },
            { key: 'layout', title: '布局' },
            { key: 'node', title: '节点属性' },
            { key: 'display', title: '显示与交互' },
            { key: 'events', title: '节点事件' },
        ]);

        const rowProps = (key: string) => wrapper.get(`[data-field-row="${key}"]`)
            .findAll('[data-prop]')
            .map((control) => control.attributes('data-prop'));

        expect(rowProps('x:y')).toEqual(['x', 'y']);
        expect(rowProps('width:height')).toEqual(['width', 'height']);
        expect(wrapper.findAll('.constraint-values-x [data-prop]').map((input) => input.attributes('data-prop')))
            .toEqual(['left', 'horizontal', 'right']);
        expect(wrapper.findAll('.constraint-values-y [data-prop]').map((input) => input.attributes('data-prop')))
            .toEqual(['top', 'vertical', 'bottom']);
        expect(rowProps('rotation')).toEqual(['rotation']);
        expect(rowProps('leftWidth')).toEqual(['leftWidth']);
        expect(rowProps('rightWidth')).toEqual(['rightWidth']);
        expect(rowProps('topHeight')).toEqual(['topHeight']);
        expect(rowProps('bottomHeight')).toEqual(['bottomHeight']);
        expect(rowProps('anchorX:anchorY')).toEqual(['anchorX', 'anchorY']);
        wrapper.unmount();
    });

    it('emits an asset location request when an Inspector image path is clicked', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Image id="icon" texture="assets/icons/map.svg" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                revision: 0,
                selected: '0:icon',
                selections: ['0:icon'],
            },
        });

        await wrapper.get('input[data-prop="texture"]').trigger('click');

        expect(wrapper.emitted('locateAsset')).toEqual([['assets/icons/map.svg']]);
        wrapper.unmount();
    });

    it('sets an empty Inspector image resource field with one undoable drop', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Image id="icon" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                draggedAsset: { kind: 'image', path: 'assets/icons/bag.svg' },
                revision: 0,
                selected: '0:icon',
                selections: ['0:icon'],
            },
        });
        const target = wrapper.get('[data-asset-drop-prop="texture"]');

        expect(target.classes()).toContain('is-image-drop-candidate');
        await target.trigger('pointerup');
        await flushPromises();

        expect(api.writeScene).toHaveBeenCalledTimes(1);
        expect(document.source).toContain('texture="assets/icons/bag.svg"');
        expect(wrapper.emitted('assetDrop')).toEqual([[]]);

        await document.undo();
        await flushPromises();

        expect(api.writeScene).toHaveBeenCalledTimes(2);
        expect(document.source).not.toContain('texture=');
        wrapper.unmount();
    });

    it('replaces an Inspector image resource field and Undo restores its previous path', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Image id="icon" texture="assets/icons/map.svg" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                draggedAsset: { kind: 'image', path: 'assets/icons/bag.svg' },
                revision: 0,
                selected: '0:icon',
                selections: ['0:icon'],
            },
        });

        await wrapper.get('[data-asset-drop-prop="texture"]').trigger('pointerup');
        await flushPromises();

        expect(api.writeScene).toHaveBeenCalledTimes(1);
        expect(document.source).toContain('texture="assets/icons/bag.svg"');
        expect(document.source).not.toContain('texture="assets/icons/map.svg"');

        await document.undo();
        await flushPromises();

        expect(document.source).toContain('texture="assets/icons/map.svg"');
        wrapper.unmount();
    });

    it('rejects image drops on ordinary strings and bindings, and rejects Scene assets', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Text id="title" text="开始" />',
                '  <Image id="icon" />',
                '  <Image id="boundIcon" texture="{iconTexture}" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const selected = ref('0:title');
        const draggedAsset = ref<{ kind: 'image' | 'scene'; path: string }>({
            kind: 'image',
            path: 'assets/icons/bag.svg',
        });
        const wrapper = mount(defineComponent({
            setup() {
                return () => h(InspectorPanel, {
                    document,
                    draggedAsset: draggedAsset.value,
                    revision: 0,
                    sceneInterfaces: {
                        'src/scenes/Menu.scene': {
                            props: {
                                iconTexture: { type: 'string', default: 'assets/icons/map.svg' },
                            },
                            events: {},
                            slots: {},
                        },
                    },
                    selected: selected.value,
                    selections: selected.value ? [selected.value] : [],
                });
            },
        }));

        expect(wrapper.find('[data-asset-drop-prop]').exists()).toBe(false);
        await wrapper.get('input[data-prop="text"]').trigger('pointerup');

        selected.value = '1:icon';
        draggedAsset.value = { kind: 'scene', path: 'src/scenes/Button.scene' };
        await flushPromises();

        const texture = wrapper.get('[data-asset-drop-prop="texture"]');
        expect(texture.classes()).not.toContain('is-image-drop-candidate');
        await texture.trigger('pointerup');

        selected.value = '2:boundIcon';
        draggedAsset.value = { kind: 'image', path: 'assets/icons/bag.svg' };
        await flushPromises();

        const boundTexture = wrapper.get('[data-asset-drop-prop="texture"]');
        expect(boundTexture.classes()).not.toContain('is-image-drop-candidate');
        expect((boundTexture.get('input').element as HTMLInputElement).disabled).toBe(true);
        await boundTexture.trigger('pointerup');
        await flushPromises();

        expect(api.writeScene).not.toHaveBeenCalled();
        wrapper.unmount();
    });

    it('shows Label box and typography fields in the Inspector', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Label id="title" text="开始" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                revision: 0,
                selected: '0:title',
                selections: ['0:title'],
            },
        });

        expect((wrapper.get('input[data-prop="width"]').element as HTMLInputElement).value).toBe('120');
        expect((wrapper.get('input[data-prop="height"]').element as HTMLInputElement).value).toBe('28');
        expect((wrapper.get('input[data-prop="fontSize"]').element as HTMLInputElement).value).toBe('16');
        expect((wrapper.get('input[data-prop="wordWrap"]').element as HTMLInputElement).checked).toBe(false);
        expect(wrapper.get('select[data-prop="fontWeight"]').findAll('option').map((option) => option.text()))
            .toEqual(['400', '500', '600', '700', 'bold']);
        expect((wrapper.get('select[data-prop="alignX"]').element as HTMLSelectElement).value).toBe('start');
        expect((wrapper.get('select[data-prop="alignY"]').element as HTMLSelectElement).value).toBe('start');
        expect((wrapper.get('select[data-prop="overflow"]').element as HTMLSelectElement).value).toBe('visible');
        wrapper.unmount();
    });

    it('shows BitmapLabel box and typography fields in the Inspector', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <BitmapLabel id="gold" text="1280" fontFamily="AntCount" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                revision: 0,
                selected: '0:gold',
                selections: ['0:gold'],
            },
        });

        expect((wrapper.get('input[data-prop="width"]').element as HTMLInputElement).value).toBe('120');
        expect((wrapper.get('input[data-prop="height"]').element as HTMLInputElement).value).toBe('28');
        expect((wrapper.get('input[data-prop="fontFamily"]').element as HTMLInputElement).value).toBe('AntCount');
        expect((wrapper.get('input[data-prop="fontSize"]').element as HTMLInputElement).value).toBe('16');
        expect((wrapper.get('input[data-prop="wordWrap"]').element as HTMLInputElement).checked).toBe(false);
        expect((wrapper.get('select[data-prop="alignX"]').element as HTMLSelectElement).value).toBe('start');
        expect((wrapper.get('select[data-prop="alignY"]').element as HTMLSelectElement).value).toBe('start');
        expect((wrapper.get('select[data-prop="overflow"]').element as HTMLSelectElement).value).toBe('visible');
        wrapper.unmount();
    });

    it('does not replace newer input when an earlier save finishes', async () => {
        const api = createApi();
        let finishWrite!: (value: { path: string; version: string }) => void;
        api.writeScene.mockImplementationOnce(() => new Promise((resolve) => {
            finishWrite = resolve;
        }));
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const revision = ref(0);
        document.subscribe((event) => {
            if (event.type === 'commandApplied') {
                revision.value += 1;
            }
        });
        const wrapper = mount(defineComponent({
            setup() {
                return () => h(InspectorPanel, {
                    document,
                    revision: revision.value,
                    selected: '0:title',
                    selections: ['0:title'],
                });
            },
        }));
        const input = wrapper.get('input[data-prop="x"]');
        (input.element as HTMLInputElement).value = '48';
        await input.trigger('input');
        await input.trigger('blur');
        await vi.waitFor(() => expect(api.writeScene).toHaveBeenCalledTimes(1));

        const latestInput = wrapper.get('input[data-prop="x"]');
        (latestInput.element as HTMLInputElement).value = '56';
        await latestInput.trigger('input');
        finishWrite({ path: 'src/scenes/Menu.scene', version: 'sha256:after' });
        await flushPromises();

        expect((wrapper.get('input[data-prop="x"]').element as HTMLInputElement).value).toBe('56');
        wrapper.unmount();
    });

    it('edits primitive and Variant Props declared by a Scene Instance contract', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Toolbar.scene',
            source: [
                '<Scene name="Toolbar">',
                '  <Button id="inventory" scene="./Button.scene" label="背包" tone="danger" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Toolbar.scene', api, { autoSave: true }));
        const events: unknown[] = [];
        document.subscribe((event) => events.push(event));
        const sceneInterfaces: Record<string, SceneTemplateInterface> = {
            'src/scenes/Button.scene': {
                props: {
                    label: { type: 'string', default: 'Button' },
                    tone: {
                        type: 'variant',
                        default: 'primary',
                        variants: {
                            primary: { background: '#24456f' },
                            danger: { background: '#713044' },
                        },
                    },
                },
                events: {},
                slots: {},
            },
        };
        const wrapper = mount(InspectorPanel, {
            props: {
                document,
                revision: 0,
                sceneInterfaces,
                selected: '0:inventory',
                selections: ['0:inventory'],
            },
        });

        const label = wrapper.get('input[data-prop="label"]');
        const tone = wrapper.get('select[data-prop="tone"]');
        expect(wrapper.get('[data-inspector-section="props"] .inspector-section-title').text()).toBe('Scene Props');
        expect(wrapper.get('[data-inspector-section="props"] input[data-prop="label"]').exists()).toBe(true);
        expect(wrapper.get('[data-inspector-section="props"] select[data-prop="tone"]').exists()).toBe(true);
        expect(wrapper.find('input[data-prop="left"]').exists()).toBe(true);
        expect(wrapper.find('input[data-prop="right"]').exists()).toBe(true);
        expect(wrapper.find('input[data-prop="top"]').exists()).toBe(true);
        expect(wrapper.find('input[data-prop="bottom"]').exists()).toBe(true);
        expect(wrapper.find('input[data-prop="horizontal"]').exists()).toBe(true);
        expect(wrapper.find('input[data-prop="vertical"]').exists()).toBe(true);
        expect((label.element as HTMLInputElement).value).toBe('背包');
        expect((tone.element as HTMLSelectElement).value).toBe('danger');
        expect(tone.findAll('option').map((option) => option.text())).toEqual(['primary', 'danger']);

        (label.element as HTMLInputElement).value = '仓库';
        await label.trigger('input');
        expect(events).toContainEqual({
            type: 'nodePropPreview',
            locator: '0:inventory',
            prop: 'label',
            value: '仓库',
        });
        wrapper.unmount();
    });

    it('shows resolved Binding targets as read-only and detaches them to literal values', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Button.scene',
            source: [
                '<Scene name="Button">',
                '  <Rect id="background" fillColor="{tone.background}" />',
                '  <Text id="labelText" text="{label}" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Button.scene', api, { autoSave: true }));
        const revision = ref(0);
        document.subscribe((event) => {
            if (event.type === 'commandApplied') {
                revision.value += 1;
            }
        });
        const sceneInterfaces: Record<string, SceneTemplateInterface> = {
            'src/scenes/Button.scene': {
                props: {
                    label: { type: 'string', default: 'Button' },
                    tone: {
                        type: 'variant',
                        default: 'primary',
                        variants: {
                            primary: { background: '#24456f' },
                            danger: { background: '#713044' },
                        },
                    },
                },
                events: {},
                slots: {},
            },
        };
        const selected = ref('1:labelText');
        const wrapper = mount(defineComponent({
            setup() {
                return () => h(InspectorPanel, {
                    document,
                    revision: revision.value,
                    sceneInterfaces,
                    selected: selected.value,
                    selections: selected.value ? [selected.value] : [],
                });
            },
        }));

        const text = wrapper.get('input[data-prop="text"]');
        expect((text.element as HTMLInputElement).value).toBe('Button');
        expect((text.element as HTMLInputElement).disabled).toBe(true);
        expect(wrapper.get('[data-binding-source="text"]').text()).toBe('绑定：label');

        selected.value = '0:background';
        await flushPromises();

        const fillColor = wrapper.get('input[data-prop="fillColor"]');
        expect((fillColor.element as HTMLInputElement).value).toBe('#24456f');
        expect((fillColor.element as HTMLInputElement).disabled).toBe(true);
        expect(wrapper.get('[data-binding-source="fillColor"]').text()).toBe('绑定：tone.background');

        await wrapper.get('button[data-unbind-prop="fillColor"]').trigger('click');
        await flushPromises();

        expect(api.writeScene).toHaveBeenCalledTimes(1);
        expect(api.writeScene.mock.calls[0]?.[1]).toContain('fillColor="#24456f"');
        expect(document.source).not.toContain('fillColor="{tone.background}"');
        expect(wrapper.find('[data-binding-source="fillColor"]').exists()).toBe(false);
        expect((wrapper.get('input[data-prop="fillColor"]').element as HTMLInputElement).disabled).toBe(false);

        await document.undo();
        await flushPromises();

        expect(document.source).toContain('fillColor="{tone.background}"');
        expect(api.writeScene).toHaveBeenCalledTimes(2);
        expect(wrapper.get('[data-binding-source="fillColor"]').text()).toBe('绑定：tone.background');
        expect((wrapper.get('input[data-prop="fillColor"]').element as HTMLInputElement).disabled).toBe(true);
        wrapper.unmount();
    });

    describe('hierarchy visibility', () => {
        const hierarchySource = [
            '<Scene name="Menu">',
            '  <Group id="panel" width="320" height="180">',
            '    <Text id="child" text="Child" />',
            '    <slot name="content" />',
            '  </Group>',
            '  <Text id="hidden" text="Hidden" visible="false" />',
            '  <Button id="button" scene="./Button.scene" />',
            '  <Text id="bound" text="Bound" visible="{enabled}" />',
            '</Scene>',
        ].join('\n');

        async function openHierarchy(autoSave = false) {
            const api = createApi();
            api.readScene.mockResolvedValueOnce({
                path: 'src/scenes/Menu.scene', source: hierarchySource, version: 'sha256:before',
            });
            const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave }));
            const activeDocument = shallowRef(document);
            const revision = ref(0);
            const onSelect = vi.fn();
            const onOpenScene = vi.fn();
            const commands: string[] = [];
            document.subscribe((event) => {
                if (event.type !== 'commandApplied') return;
                revision.value += 1;
                commands.push(event.command.op);
            });
            const wrapper = mount(defineComponent({
                setup: () => () => h(HierarchyPanel, {
                    document: activeDocument.value, revision: revision.value, selected: '1:hidden',
                    selections: ['0:panel', '1:hidden'], onSelect, onOpenScene,
                }),
            }));
            return { api, document, activeDocument, wrapper, onSelect, onOpenScene, commands };
        }

        it('toggles only the clicked node and restores omitted visibility with one undo', async () => {
            const { api, document, wrapper, onSelect, onOpenScene, commands } = await openHierarchy();
            const original = document.source;
            const panel = () => wrapper.get('button.tree-row[data-locator="0:panel"]');
            const eye = () => wrapper.get('button[data-visibility-toggle="0:panel"]');
            expect(eye().attributes('aria-pressed')).toBe('true');
            expect(eye().attributes('title')).toBe('隐藏 panel');
            expect(wrapper.find('button button').exists()).toBe(false);
            await eye().trigger('pointerdown', { button: 0, pointerId: 5 });
            expect(wrapper.get('.hierarchy-panel').classes()).not.toContain('is-dragging');
            await eye().trigger('click');
            await eye().trigger('dblclick');
            await flushPromises();
            expect(document.template.children[0]).toMatchObject({
                props: { visible: false },
                children: [{ props: { text: 'Child' } }, { kind: 'slotOutlet' }],
            });
            expect(document.source).not.toContain('id="child" text="Child" visible=');
            expect(panel().classes()).toContain('is-hidden');
            expect(panel().classes()).toContain('selected');
            expect(wrapper.get('button.tree-row[data-locator="0:panel/0:child"]').classes()).not.toContain('is-hidden');
            expect(eye().attributes('aria-pressed')).toBe('false');
            expect(eye().attributes('title')).toBe('显示 panel');
            expect(onSelect).not.toHaveBeenCalled();
            expect(onOpenScene).not.toHaveBeenCalled();
            expect(commands).toEqual(['setNodeProp']);
            expect(document.syncState).toBe('unsaved');
            expect(api.writeScene).not.toHaveBeenCalled();
            await document.undo();
            await flushPromises();
            expect(document.source).toBe(original);
            expect(panel().classes()).not.toContain('is-hidden');
            expect(document.canUndo).toBe(false);
            await document.redo();
            await flushPromises();
            expect(panel().classes()).toContain('is-hidden');
            await document.save();
            expect(api.writeScene).toHaveBeenCalledOnce();
            expect(api.writeScene).toHaveBeenCalledWith('src/scenes/Menu.scene', document.source, 'sha256:before');
            wrapper.unmount();
        });

        it('shows hidden and bound states and excludes root and slot outlets', async () => {
            const { document, wrapper, onSelect, onOpenScene } = await openHierarchy();
            expect(wrapper.get('button.tree-row[data-locator="1:hidden"]').classes()).toContain('is-hidden');
            expect(wrapper.findAll('[data-visibility-toggle]')).toHaveLength(5);
            expect(wrapper.find('[data-visibility-toggle="__scene__"]').exists()).toBe(false);
            const bound = wrapper.get<HTMLButtonElement>('button[data-visibility-toggle="3:bound"]');
            expect(bound.element.disabled).toBe(true);
            expect(bound.attributes('title')).toContain('visible 已绑定');
            const original = document.source;
            await bound.trigger('click');
            await flushPromises();
            expect(document.source).toBe(original);
            expect(document.canUndo).toBe(false);
            await wrapper.get('button[data-visibility-toggle="2:button"]').trigger('pointerdown', { button: 0, pointerId: 6 });
            await wrapper.get('button[data-visibility-toggle="2:button"]').trigger('click');
            await wrapper.get('button[data-visibility-toggle="2:button"]').trigger('dblclick');
            await flushPromises();
            expect(document.template.children[2]).toMatchObject({ kind: 'sceneInstance', props: { visible: false } });
            expect(onSelect).not.toHaveBeenCalled();
            expect(onOpenScene).not.toHaveBeenCalled();
            await wrapper.get('button.tree-row[data-locator="1:hidden"]').trigger('pointerdown', { button: 0, pointerId: 7 });
            expect(wrapper.get('.hierarchy-panel').classes()).toContain('is-dragging');
            window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 7 }));
            await flushPromises();
            expect(wrapper.get('.hierarchy-panel').classes()).not.toContain('is-dragging');
            await wrapper.get('button[data-visibility-toggle="1:hidden"]').trigger('click');
            await flushPromises();
            expect(document.template.children[1]).toMatchObject({ props: { visible: true } });
            expect(wrapper.get('button.tree-row[data-locator="1:hidden"]').classes()).not.toContain('is-hidden');
            wrapper.unmount();
        });

        it('retains search and expansion and refreshes visibility after external commands and document changes', async () => {
            const { document, activeDocument, wrapper } = await openHierarchy();
            await wrapper.get('button.tree-row[data-locator="0:panel"] .tree-disclosure').trigger('click');
            expect(wrapper.find('button.tree-row[data-locator="0:panel/0:child"]').exists()).toBe(false);
            await wrapper.get('button[data-visibility-toggle="0:panel"]').trigger('click');
            await flushPromises();
            expect(wrapper.find('button.tree-row[data-locator="0:panel/0:child"]').exists()).toBe(false);
            const search = wrapper.get('input[aria-label="搜索节点"]');
            await search.setValue('child');
            await wrapper.get('button[data-visibility-toggle="0:panel/0:child"]').trigger('click');
            await flushPromises();
            expect((search.element as HTMLInputElement).value).toBe('child');
            expect(wrapper.get('button.tree-row[data-locator="0:panel/0:child"]').classes()).toContain('is-hidden');
            await document.commitNodeProp('0:panel/0:child', 'visible', true);
            await flushPromises();
            expect(wrapper.get('button.tree-row[data-locator="0:panel/0:child"]').classes()).not.toContain('is-hidden');
            await search.setValue('');
            expect(wrapper.find('button.tree-row[data-locator="0:panel/0:child"]').exists()).toBe(false);
            const replacement = await SceneDocument.open('src/scenes/Menu.scene', createApi());
            activeDocument.value = markRaw(replacement);
            await flushPromises();
            expect(wrapper.find('button[data-visibility-toggle="0:panel"]').exists()).toBe(false);
            expect(wrapper.get('button[data-visibility-toggle="0:title"]').attributes('aria-pressed')).toBe('true');
            wrapper.unmount();
        });

        it.each([500, 409])('keeps one undoable edit when automatic saving fails with %s', async (status) => {
            const { api, document, wrapper, commands } = await openHierarchy(true);
            const original = document.source;
            api.writeScene.mockRejectedValueOnce(Object.assign(new Error('保存失败'), { status }));
            await wrapper.get('button[data-visibility-toggle="0:panel"]').trigger('click');
            await flushPromises();
            expect(document.syncState).toBe(status === 409 ? 'conflict' : 'error');
            expect(document.dirty).toBe(true);
            expect(wrapper.get('button.tree-row[data-locator="0:panel"]').classes()).toContain('is-hidden');
            expect(wrapper.get('.inline-error').text()).toContain('保存失败');
            expect(commands).toEqual(['setNodeProp']);
            if (status === 409) await document.saveOverVersion('sha256:disk');
            else await document.save();
            expect(document.syncState).toBe('synced');
            expect(api.writeScene).toHaveBeenCalledTimes(2);
            expect(commands).toEqual(['setNodeProp']);
            await document.undo();
            await flushPromises();
            expect(document.source).toBe(original);
            expect(document.canUndo).toBe(false);
            wrapper.unmount();
        });
    });

    it('adds, duplicates, deletes, and reparents nodes from the hierarchy', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Group id="panel" width="320" height="180">',
                '    <Text id="title" text="开始" />',
                '  </Group>',
                '  <Text id="footer" text="Footer" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const revision = ref(0);
        const selected = ref<string | undefined>('0:panel/0:title');
        document.subscribe((event) => {
            if (event.type !== 'commandApplied') return;
            revision.value += 1;
            selected.value = event.selection?.type === 'node' ? event.selection.node : undefined;
        });
        const wrapper = mount(defineComponent({
            setup() {
                return () => h(HierarchyPanel, {
                    document,
                    revision: revision.value,
                    selected: selected.value,
                    selections: selected.value ? [selected.value] : [],
                });
            },
        }));

        expect(wrapper.find('[data-drag-handle]').exists()).toBe(false);

        await wrapper.get('input[aria-label="搜索节点"]').setValue('title');
        expect(wrapper.find('button[data-locator="0:panel/0:title"]').exists()).toBe(true);
        expect(wrapper.find('button[data-locator="1:footer"]').exists()).toBe(false);
        await wrapper.get('input[aria-label="搜索节点"]').setValue('');

        await wrapper.get('summary[aria-label="添加节点"]').trigger('click');
        await wrapper.get('button[aria-label="添加 Rect"]').trigger('click');
        await flushPromises();

        expect(document.source).toContain('<Rect id="rect"');
        expect(selected.value).toBe('0:panel/1:rect');

        await wrapper.get('button[aria-label="复制节点"]').trigger('click');
        await flushPromises();

        expect(document.source).toContain('<Rect id="rect2"');
        expect(selected.value).toBe('0:panel/2:rect2');

        await wrapper.get('button[aria-label="删除节点"]').trigger('click');
        await flushPromises();

        expect(document.source).not.toContain('id="rect2"');
        expect(selected.value).toBe('0:panel');

        const hierarchy = wrapper.get('.hierarchy-panel');
        const hit = vi.spyOn(window.document, 'elementFromPoint');
        expect(hierarchy.classes()).not.toContain('is-dragging');
        await wrapper.get('button[data-locator="1:footer"]').trigger('pointerdown', { pointerId: 1 });
        expect(hierarchy.classes()).toContain('is-dragging');
        const panelRow = wrapper.get('button[data-locator="0:panel"]');
        await panelRow.trigger('pointermove', { clientY: 13 });
        expect(panelRow.classes()).toContain('drop-inside');
        hit.mockReturnValue(panelRow.element);
        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientY: 13 }));
        await flushPromises();

        expect(hierarchy.classes()).not.toContain('is-dragging');
        expect(document.source.indexOf('id="footer"')).toBeLessThan(document.source.indexOf('</Group>'));

        await wrapper.get('button[data-locator="0:panel/2:footer"]').trigger('pointerdown', { pointerId: 1 });
        const titleRow = wrapper.get('button[data-locator="0:panel/0:title"]');
        await titleRow.trigger('pointermove', { clientY: 1 });
        expect(titleRow.classes()).toContain('drop-before');
        hit.mockReturnValue(titleRow.element);
        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientY: 1 }));
        await flushPromises();

        expect(document.source.indexOf('id="footer"')).toBeLessThan(document.source.indexOf('id="title"'));

        await wrapper.get('button[data-locator="0:panel"]').trigger('pointerdown', { pointerId: 1 });
        const rectRow = wrapper.get('button[data-locator="0:panel/2:rect"]');
        await rectRow.trigger('pointermove', { clientY: 1 });
        expect(rectRow.classes()).not.toContain('drop-before');
        hit.mockReturnValue(rectRow.element);
        window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientY: 1 }));
        await flushPromises();

        expect(api.writeScene).toHaveBeenCalledTimes(5);
        hit.mockRestore();
        wrapper.unmount();
    });

    it('inserts a dragged asset at the hierarchy drop target', async () => {
        const api = createApi();
        api.readScene.mockResolvedValueOnce({
            path: 'src/scenes/Menu.scene',
            source: [
                '<Scene name="Menu">',
                '  <Group id="panel" width="320" height="180" />',
                '</Scene>',
                '',
            ].join('\n'),
            version: 'sha256:before',
        });
        const document = markRaw(await SceneDocument.open('src/scenes/Menu.scene', api, { autoSave: true }));
        const wrapper = mount(HierarchyPanel, {
            props: {
                document,
                draggedAsset: { kind: 'image', path: 'assets/icons/map.svg' },
                revision: 0,
                selections: [],
            },
        });
        const panelRow = wrapper.get('button[data-locator="0:panel"]');

        await panelRow.trigger('pointermove', { clientY: 13 });
        expect(panelRow.classes()).toContain('drop-inside');
        await panelRow.trigger('pointerup', { clientY: 13 });
        await flushPromises();

        expect(document.template.children[0]).toMatchObject({
            children: [{
                kind: 'pixi',
                type: 'Image',
                id: 'image',
                props: { texture: 'assets/icons/map.svg' },
            }],
        });
        expect(api.writeScene).toHaveBeenCalledTimes(1);
        wrapper.unmount();
    });
});
