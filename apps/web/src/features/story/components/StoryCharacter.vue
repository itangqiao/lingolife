<script setup lang="ts">
import { computed } from 'vue';
import { storyCharacters, type StoryCharacterId, type StoryMood, type StoryPose } from '../model/story-characters';

const props = withDefaults(defineProps<{
  id: StoryCharacterId;
  size?: 'small' | 'medium';
  mood?: StoryMood;
  pose?: StoryPose;
}>(), { size: 'small' });

const character = computed(() => storyCharacters[props.id]);
const mood = computed(() => props.mood ?? character.value.mood);
const pose = computed(() => props.pose ?? character.value.pose);

const hairPath = computed(() => {
  switch (character.value.hairStyle) {
    case 'bob':
      return 'M33 59Q28 21 60 21Q92 21 87 59L85 86Q78 95 72 82L73 49Q60 39 47 49L47 83Q36 94 33 59Z';
    case 'wavy':
      return 'M32 59Q26 20 60 20Q94 20 88 59Q95 72 83 89Q75 95 73 80L74 48Q60 39 45 49L45 84Q34 96 29 77Z';
    case 'long':
      return 'M32 59Q27 20 60 20Q93 20 88 59L91 112Q81 121 75 99L75 48Q60 39 45 49L45 99Q36 119 29 108Z';
    case 'curly':
      return 'M33 60Q27 25 44 24Q51 12 62 22Q79 13 88 33Q95 49 86 63Q76 44 60 42Q45 44 35 63Z';
    default:
      return 'M34 59Q30 22 60 22Q90 22 87 59L79 48Q60 36 42 49Z';
  }
});

const leftArm = computed(() => pose.value === 'wave'
  ? 'M37 108Q17 94 23 68'
  : pose.value === 'working'
    ? 'M37 108Q24 116 43 125'
    : 'M37 108Q23 119 25 132');
const rightArm = computed(() => pose.value === 'thinking'
  ? 'M83 108Q94 89 75 74'
  : pose.value === 'working'
    ? 'M83 108Q98 116 79 125'
    : 'M83 108Q97 119 95 132');
const mouth = computed(() => mood.value === 'happy'
  ? 'M51 75Q60 85 69 75'
  : mood.value === 'concerned'
    ? 'M52 80Q60 72 68 80'
    : 'M53 77Q60 81 67 77');
</script>

<template>
  <div class="character-avatar" :class="size">
    <svg viewBox="0 0 120 150" role="img" :aria-label="character.name + '：' + character.role" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="60" cy="142" rx="31" ry="5" fill="#27333d" opacity=".1"/>
      <path d="M24 140Q27 99 60 96Q93 99 96 140Z" :fill="character.clothing"/>
      <path :d="leftArm" fill="none" :stroke="character.skin" stroke-width="12" stroke-linecap="round"/>
      <path :d="rightArm" fill="none" :stroke="character.skin" stroke-width="12" stroke-linecap="round"/>
      <rect x="52" y="82" width="16" height="20" rx="6" :fill="character.skin"/>
      <path :d="hairPath" :fill="character.hair"/>
      <ellipse cx="60" cy="57" rx="25" ry="31" :fill="character.skin"/>
      <path v-if="character.hairStyle === 'curly'" d="M35 49Q32 31 47 29Q54 17 64 27Q79 16 87 37L84 56Q75 43 60 42Q45 43 36 57Z" :fill="character.hair"/>
      <path v-else d="M35 55Q34 27 60 25Q84 25 85 54Q74 43 60 42Q45 43 35 55Z" :fill="character.hair"/>
      <path v-if="mood === 'happy'" d="M47 59Q51 54 55 59M65 59Q69 54 73 59" fill="none" stroke="#453b35" stroke-width="2.5" stroke-linecap="round"/>
      <g v-else fill="#453b35">
        <ellipse cx="51" cy="59" rx="2.6" ry="3.4"/>
        <ellipse cx="69" cy="59" rx="2.6" ry="3.4"/>
      </g>
      <path v-if="mood === 'concerned'" d="M46 51L55 53M65 53L74 51" stroke="#453b35" stroke-width="2" stroke-linecap="round"/>
      <path :d="mouth" fill="none" stroke="#7c5147" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M46 94Q60 101 74 94" fill="none" :stroke="character.accent" stroke-width="4" stroke-linecap="round"/>
      <circle :cx="pose === 'wave' ? 23 : pose === 'thinking' ? 75 : pose === 'working' ? 43 : 25" :cy="pose === 'wave' ? 68 : pose === 'thinking' ? 74 : pose === 'working' ? 125 : 132" r="6" :fill="character.skin"/>
      <circle :cx="pose === 'thinking' ? 75 : pose === 'working' ? 79 : 95" :cy="pose === 'thinking' ? 74 : pose === 'working' ? 125 : 132" r="6" :fill="character.skin"/>
    </svg>
  </div>
</template>

<style scoped>
.character-avatar{display:grid;place-items:center;flex:none;width:68px;height:84px}
.character-avatar.medium{width:88px;height:108px}
.character-avatar svg{display:block;width:100%;height:100%;overflow:visible}
</style>
