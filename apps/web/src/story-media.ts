export type StoryMediaType = 'image' | 'gif' | 'video';

export type StoryMediaContent = {
  type: StoryMediaType;
  src: string;
  poster?: string;
  alt: string;
};
