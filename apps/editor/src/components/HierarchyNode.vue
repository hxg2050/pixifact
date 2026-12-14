<script setup lang="ts">
import { ChevronDown, ChevronRight, Component, Eye, EyeOff, Image, Layers3, Type } from 'lucide-vue-next';
import { isSceneTemplateBindingValue } from 'pixifact/compiler';
import { computed, ref } from 'vue';
import { sceneTreeDropTarget, type SceneTreeDropTarget, type SceneTreeEntry } from '../document/sceneTree';

const props = defineProps<{
    entry: SceneTreeEntry;
    level: number;
    assetDragging?: boolean;
    dropTarget?: SceneTreeDropTarget;
    dragging?: boolean;
    searching?: boolean;
    selections: string[];
}>();
const emit = defineEmits<{
    dragOver: [target: SceneTreeDropTarget];
    dragStart: [locator: string, event: PointerEvent];
    assetDrop: [target: SceneTreeDropTarget];
    openScene: [reference: string];
    select: [locator: string, event: MouseEvent];
    toggleVisibility: [locator: string];
}>();
const expanded = ref(true);
const hasChildren = computed(() => props.entry.children.length > 0);
const visible = computed(() => props.entry.node.kind === 'slotOutlet' || props.entry.node.props.visible !== false);
const visibilityBound = computed(() => props.entry.node.kind !== 'slotOutlet'
    && isSceneTemplateBindingValue(props.entry.node.props.visible));
const label = computed(() => {
    const node = props.entry.node;
    if (node.kind === 'slotOutlet') {
        return `Slot · ${node.name}`;
    }
    return node.id || (node.kind === 'sceneInstance' ? node.type : node.type);
});
const visibilityTitle = computed(() => visibilityBound.value
    ? 'visible 已绑定，请先在检查器中解除绑定'
    : `${visible.value ? '隐藏' : '显示'} ${label.value}`);
const icon = computed(() => {
    const node = props.entry.node;
    if (node.kind === 'sceneInstance') return Component;
    if (node.kind === 'pixi' && ['Image', 'NineImage', 'TileImage', 'Sprite'].includes(node.type)) return Image;
    if (node.kind === 'pixi' && ['Label', 'BitmapLabel', 'Text', 'BitmapText', 'HTMLText'].includes(node.type)) return Type;
    return Layers3;
});

function calculateDropTarget(event: Pick<PointerEvent, 'clientY' | 'currentTarget'>): SceneTreeDropTarget {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const height = bounds.height || 27;
    const ratio = (event.clientY - bounds.top) / height;
    return sceneTreeDropTarget(props.entry, ratio);
}

function handlePointerDown(event: PointerEvent) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || props.assetDragging || props.searching) return;
    emit('dragStart', props.entry.locator, event);
}

function handlePointerMove(event: PointerEvent) {
    if (!props.dragging && !props.assetDragging) return;
    emit('dragOver', calculateDropTarget(event));
}

function handleAssetDrop(event: PointerEvent) {
    if (!props.assetDragging) return;
    emit('assetDrop', calculateDropTarget(event));
}
</script>

<template>
  <li>
    <div class="tree-node-row">
      <button
        class="tree-row"
        :class="{
          selected: selections.includes(entry.locator),
          'is-hidden': !visible,
          'drop-before': props.dropTarget?.locator === entry.locator && props.dropTarget.mode === 'before',
          'drop-inside': props.dropTarget?.locator === entry.locator && props.dropTarget.mode === 'inside',
          'drop-after': props.dropTarget?.locator === entry.locator && props.dropTarget.mode === 'after',
        }"
        :data-locator="entry.locator"
        :style="{ paddingLeft: `${8 + level * 16}px` }"
        type="button"
        @click="emit('select', entry.locator, $event)"
        @dblclick="entry.node.kind === 'sceneInstance' && emit('openScene', entry.node.scene)"
        @pointerdown="handlePointerDown"
        @pointermove.stop="handlePointerMove"
        @pointerup="handleAssetDrop"
      >
        <span
          class="tree-disclosure"
          :class="{ empty: !hasChildren }"
          @click.stop="hasChildren && (expanded = !expanded)"
          @pointerdown.stop
        >
          <ChevronDown v-if="hasChildren && (expanded || searching)" :size="13" />
          <ChevronRight v-else-if="hasChildren" :size="13" />
        </span>
        <component :is="icon" :size="14" class="tree-icon" />
        <span class="tree-label">{{ label }}</span>
        <small>{{ entry.node.kind === 'sceneInstance' ? 'Scene' : entry.node.kind === 'pixi' ? entry.node.type : 'Slot' }}</small>
      </button>
      <button
        v-if="entry.node.kind !== 'slotOutlet'"
        class="tree-visibility"
        type="button"
        :data-visibility-toggle="entry.locator"
        :aria-label="visibilityTitle"
        :aria-pressed="visibilityBound ? undefined : visible"
        :title="visibilityTitle"
        :disabled="visibilityBound"
        @pointerdown.stop
        @click.stop="emit('toggleVisibility', entry.locator)"
        @dblclick.stop
      >
        <Eye v-if="visible" :size="14" />
        <EyeOff v-else :size="14" />
      </button>
    </div>
    <ul v-if="hasChildren && (expanded || searching)" class="tree-list">
      <HierarchyNode
        v-for="child in entry.children"
        :key="child.locator"
        :entry="child"
        :level="level + 1"
        :asset-dragging="props.assetDragging"
        :drop-target="props.dropTarget"
        :dragging="props.dragging"
        :searching="props.searching"
        :selections="selections"
        @drag-over="emit('dragOver', $event)"
        @drag-start="(locator, event) => emit('dragStart', locator, event)"
        @asset-drop="emit('assetDrop', $event)"
        @open-scene="emit('openScene', $event)"
        @select="(locator, event) => emit('select', locator, event)"
        @toggle-visibility="emit('toggleVisibility', $event)"
      />
    </ul>
  </li>
</template>
