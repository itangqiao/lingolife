export type StoryLevel = 'A2' | 'B1' | 'B2';
export type StoryMood = 'neutral' | 'happy' | 'focused' | 'concerned';
export type StoryPose = 'standing' | 'wave' | 'thinking' | 'working';
export type HairStyle = 'short' | 'bob' | 'wavy' | 'long' | 'curly';
export type StoryCharacterId = 'learner' | 'mia' | 'alex' | 'ben' | 'sam' | 'eva' | 'tom' | 'leila' | 'leo' | 'nina' | 'daniel' | 'olivia';

export type StoryCharacterProfile = {
  id: StoryCharacterId;
  name: string;
  role: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  clothing: string;
  accent: string;
  mood: StoryMood;
  pose: StoryPose;
};

export const storyCharacters = {
  learner: {
    id: 'learner', name: '你', role: '由学习者代入的主角',
    skin: '#c49a78', hair: '#4b4039', hairStyle: 'short',
    clothing: '#455c70', accent: '#d4b789', mood: 'focused', pose: 'standing'
  },
  mia: {
    id: 'mia', name: 'Mia', role: '在咖啡馆工作的朋友',
    skin: '#bf977b', hair: '#3f302b', hairStyle: 'wavy',
    clothing: '#6d9279', accent: '#a96854', mood: 'happy', pose: 'wave'
  },
  alex: {
    id: 'alex', name: 'Alex', role: '经理 · 团队负责人',
    skin: '#b38b71', hair: '#2f2d2a', hairStyle: 'short',
    clothing: '#456f91', accent: '#d4b789', mood: 'focused', pose: 'working'
  },
  ben: {
    id: 'ben', name: 'Ben', role: '合租房住户',
    skin: '#d4b89b', hair: '#76523e', hairStyle: 'curly',
    clothing: '#a96854', accent: '#6d9279', mood: 'neutral', pose: 'standing'
  },
  sam: {
    id: 'sam', name: 'Sam', role: '出租房联系人',
    skin: '#c49a78', hair: '#6b6257', hairStyle: 'short',
    clothing: '#53635e', accent: '#d4b789', mood: 'neutral', pose: 'standing'
  },
  eva: {
    id: 'eva', name: 'Eva', role: '英语课程同学',
    skin: '#f0c9a7', hair: '#3f302b', hairStyle: 'bob',
    clothing: '#81749a', accent: '#c77f66', mood: 'happy', pose: 'wave'
  },
  tom: {
    id: 'tom', name: 'Tom', role: '社区项目搭档',
    skin: '#b98562', hair: '#26282b', hairStyle: 'short',
    clothing: '#456f91', accent: '#e1c893', mood: 'focused', pose: 'working'
  },
  leila: {
    id: 'leila', name: 'Leila', role: '需要出行帮助的新居民',
    skin: '#b98562', hair: '#2e2926', hairStyle: 'long',
    clothing: '#6d9279', accent: '#a96854', mood: 'concerned', pose: 'thinking'
  },
  leo: {
    id: 'leo', name: 'Leo', role: '咖啡馆新同事',
    skin: '#8e5d42', hair: '#2f2825', hairStyle: 'curly',
    clothing: '#d4a65a', accent: '#456f91', mood: 'happy', pose: 'wave'
  },
  nina: {
    id: 'nina', name: 'Nina', role: '客户研究项目成员',
    skin: '#d4a17f', hair: '#7b4436', hairStyle: 'wavy',
    clothing: '#a96854', accent: '#456f91', mood: 'focused', pose: 'working'
  },
  daniel: {
    id: 'daniel', name: 'Daniel', role: '客户研究项目成员',
    skin: '#b98562', hair: '#282b2e', hairStyle: 'short',
    clothing: '#53635e', accent: '#d4b789', mood: 'neutral', pose: 'standing'
  },
  olivia: {
    id: 'olivia', name: 'Olivia', role: '客户研究项目成员',
    skin: '#f0c9a7', hair: '#8b6547', hairStyle: 'long',
    clothing: '#6d9279', accent: '#a96854', mood: 'happy', pose: 'thinking'
  }
} as const satisfies Record<StoryCharacterId, StoryCharacterProfile>;

const castByLevel: Record<StoryLevel, StoryCharacterId[]> = {
  A2: ['learner', 'mia', 'alex', 'ben', 'sam', 'eva'],
  B1: ['learner', 'tom', 'leila', 'leo'],
  B2: ['learner', 'alex', 'nina', 'daniel', 'olivia']
};

export function getStoryCast(level: StoryLevel): StoryCharacterProfile[] {
  return castByLevel[level].map(id => storyCharacters[id]);
}

export function getStoryCharacter(id: StoryCharacterId): StoryCharacterProfile {
  return storyCharacters[id];
}
