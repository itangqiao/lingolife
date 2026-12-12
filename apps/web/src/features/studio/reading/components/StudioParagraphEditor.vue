<script setup lang="ts">
import {ref,watch} from 'vue';
import {splitStudioParagraphs} from '../../model/studio-paragraphs';
const props=defineProps<{modelValue:string[];disabled:boolean}>();
const emit=defineEmits<{'update:modelValue':[paragraphs:string[]]}>();
const raw=ref(props.modelValue.join('\n\n'));
const focused=ref(false);
watch(()=>props.modelValue,paragraphs=>{if(!focused.value||JSON.stringify(splitStudioParagraphs(raw.value))!==JSON.stringify(paragraphs))raw.value=paragraphs.join('\n\n')});
function update(event:Event){raw.value=(event.target as HTMLTextAreaElement).value;emit('update:modelValue',splitStudioParagraphs(raw.value))}
function blur(){focused.value=false;raw.value=props.modelValue.join('\n\n')}
</script>
<template><label>段落（每个空行分隔一段）<textarea :value="raw" :disabled="disabled" rows="9" @focus="focused=true" @input="update" @blur="blur"></textarea></label></template>
