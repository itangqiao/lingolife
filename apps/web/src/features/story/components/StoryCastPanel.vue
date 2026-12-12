<script setup lang="ts">
import { computed } from 'vue';
import StoryCharacter from './StoryCharacter.vue';
import { getStoryCast, type StoryLevel } from '../model/story-characters';

const props = defineProps<{ level: StoryLevel }>();
const cast = computed(() => getStoryCast(props.level));
</script>

<template>
  <section class="story-cast" aria-label="本季人物">
    <div class="cast-heading">
      <h3>本季人物</h3>
      <span>{{ cast.length }} 位主要角色</span>
    </div>
    <div class="cast-list">
      <article v-for="person in cast" :key="person.id" class="cast-card">
        <StoryCharacter :id="person.id" />
        <div class="cast-copy">
          <strong>{{ person.name }}</strong>
          <span>{{ person.role }}</span>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.story-cast{margin:18px 0 24px;padding:14px 0 10px;border-top:1px solid #e5e8ef;border-bottom:1px solid #e5e8ef}
.cast-heading{display:flex;align-items:baseline;gap:10px;margin-bottom:10px}
.cast-heading h3{margin:0;font-size:14px;font-weight:700;color:#34445a}
.cast-heading span{font-size:11px;color:#748092}
.cast-list{display:flex;gap:10px;overflow-x:auto;padding:2px 1px 8px;scrollbar-width:thin}
.cast-card{display:flex;align-items:center;gap:7px;flex:0 0 156px;min-width:0;padding:7px 8px;border:1px solid #e6e9ed;border-radius:10px;background:#fbfaf7}
.cast-copy{display:grid;gap:3px;min-width:0}
.cast-copy strong{font-size:13px;color:#334253}
.cast-copy span{font-size:11px;line-height:1.4;color:#6d7783}
</style>
