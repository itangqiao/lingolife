import type { ReadingIllustration } from '../../../../shared/learning/reading/illustrations';

export function removeIllustratedParagraph(images:readonly ReadingIllustration[],index:number){
 const paragraph=index+1;
 if(images.some(i=>i.paragraph===paragraph))throw Error('请先移除该段配图');
 return images.map(i=>({...i,paragraph:i.paragraph>paragraph?i.paragraph-1:i.paragraph}));
}
