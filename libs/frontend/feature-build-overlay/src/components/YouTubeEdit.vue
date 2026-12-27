<template>
  <div class="youtube-edit">
    <button type="button" :title="t('build.youtube_url')" @click="open">
      <Assets color="black" />
    </button>
    <Modal :show="show" cls="youtube-modal" @cancel="show = false">
      <form class="youtube-form" @submit.prevent="save">
        <div class="modal-title">YouTube</div>
        <label>
          {{ t('build.youtube_url') }}
          <STInput v-model="url" name="youtube-url" placeholder="https://youtu.be/…" />
        </label>
        <div v-if="invalid" role="alert">{{ t('build.invalid_youtube_url') }}</div>
        <label>
          {{ t('build.youtube_thumbnail') }}
          <STInput v-model="thumbnail" name="youtube-thumbnail" placeholder="https://…" />
        </label>
        <PSButton :text="t('save')" :disabled="invalid" />
      </form>
    </Modal>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue'
import { useI18n } from 'petite-vue-i18n'
import { STInput } from '@samatech/vue-components'
import { Assets, Modal, PSButton } from '@pubstudio/frontend/ui-widgets'
import { useSiteSource } from '@pubstudio/frontend/feature-site-store'
import { pushGroupCommands } from '@pubstudio/frontend/feature-build'
import { makeSetInputData } from '@pubstudio/frontend/util-command-data'
import { youtubeInputs } from '@pubstudio/frontend/util-render'
import { CommandType, ICommand } from '@pubstudio/shared/type-command'
import { ComponentArgPrimitive } from '@pubstudio/shared/type-site'
import { parseYouTubeId } from '../lib/parse-youtube-id'

const { t } = useI18n()
const { editor, site } = useSiteSource()
const show = ref(false)
const url = ref('')
const thumbnail = ref('')
const videoId = computed(() => parseYouTubeId(url.value) ?? '')
const invalid = computed(() => !!url.value.trim() && !videoId.value)

const open = () => {
  const component = editor.value?.selectedComponent
  if (component) {
    const inputs = youtubeInputs(site.value.context, component)
    url.value = inputs.videoId ? `https://www.youtube.com/watch?v=${inputs.videoId}` : ''
    thumbnail.value = inputs.thumbnail
    show.value = true
  }
}

const save = () => {
  if (invalid.value) {
    return
  }
  const commands: ICommand[] = []
  const values = { videoId: videoId.value, thumbnail: thumbnail.value.trim() }
  for (const [name, is] of Object.entries(values)) {
    const data = makeSetInputData(editor.value?.selectedComponent, name, {
      name,
      type: ComponentArgPrimitive.String,
      is,
    })
    if (data) {
      commands.push({ type: CommandType.SetComponentInput, data })
    }
  }
  if (commands.length) {
    pushGroupCommands(site.value, commands)
  }
  show.value = false
}
</script>

<style lang="postcss" scoped>
@import '@theme/css/mixins.postcss';

.youtube-edit {
  position: absolute;
  z-index: $z-index-builder-ui;
  @mixin size 26px;
  button {
    @mixin size 100%;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    filter: drop-shadow(0 0 1.5px white);
  }
  svg {
    @mixin size 100%;
  }
}
.youtube-form {
  display: grid;
  gap: 16px;
  width: min(400px, 75vw);
  label {
    display: grid;
    gap: 6px;
  }
  [role='alert'] {
    color: $color-error;
  }
}
</style>
