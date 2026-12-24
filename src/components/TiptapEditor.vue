<template>
  <EditorContent :editor="editor" />
</template>

<script setup>
import { useEditor, EditorContent } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { watch } from 'vue';

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
});
const emit = defineEmits(['update:modelValue']);

const editor = useEditor({
  content: props.modelValue,
  extensions: [
    StarterKit,
    Placeholder.configure({
      placeholder: 'Start typing your note...',
    }),
  ],
  onUpdate: () => {
    emit('update:modelValue', editor.value.getHTML());
  },
  editorProps: {
    attributes: {
      class: 'prose-mirror-editor',
    },
  },
});

// Watch for external changes to the note content (e.g., when a different note is selected)
watch(() => props.modelValue, (newValue) => {
  if (editor.value && editor.value.getHTML() !== newValue) {
    editor.value.commands.setContent(newValue, false);
  }
});
</script>

<style>
/* Not scoped, because Tiptap creates the elements inside the editor. */
.prose-mirror-editor { min-height: 200px; padding: 12px; font-family: var(--mono); overflow-wrap: anywhere; }
.prose-mirror-editor:focus { outline: none; }
.prose-mirror-editor > * + * { margin-top: 8px; }
.prose-mirror-editor h1, .prose-mirror-editor h2 { font-size: 15px; }
.prose-mirror-editor ul, .prose-mirror-editor ol { margin-bottom: 0; padding-left: 24px; }
.prose-mirror-editor blockquote { margin: 8px 0 0; padding-left: 12px; border-left: 2px solid var(--field-line); }
.prose-mirror-editor pre { margin: 8px 0 0; padding: 12px; white-space: pre-wrap; background-color: var(--strip); border-radius: var(--radius); }
.prose-mirror-editor p.is-editor-empty:first-child::before { content: attr(data-placeholder); float: left; height: 0; color: var(--text-muted); pointer-events: none; }
</style>
