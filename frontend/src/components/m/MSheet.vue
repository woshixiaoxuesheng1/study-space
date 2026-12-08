<template>
  <Teleport to="body">
    <Transition name="m-mask">
      <div v-if="modelValue" class="m-mask" @click="onMask"></div>
    </Transition>
    <Transition name="m-sheet">
      <div v-if="modelValue" class="m-sheet">
        <div class="m-sheet-grip"></div>
        <div v-if="title" class="m-sheet-title">{{ title }}</div>
        <slot />
        <div v-if="$slots.footer" class="sheet-footer">
          <slot name="footer" />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
/**
 * 底部抽屉
 * <p>手机上比居中弹窗更好按：拇指在下方，按钮贴底不用够。
 * 遮罩点击和「关闭」都走 v-model，避免各页面自己维护两套可见状态。</p>
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
  maskClosable: { type: Boolean, default: true }
})

const emit = defineEmits(['update:modelValue', 'close'])

function onMask() {
  if (!props.maskClosable) return
  close()
}

function close() {
  emit('update:modelValue', false)
  emit('close')
}
</script>

<style scoped>
.sheet-footer {
  margin-top: 16px;
}
</style>
