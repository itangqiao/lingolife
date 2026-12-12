export const sentenceReadingRatings=['retry','partial','comfortable'] as const;
export const sentenceReadingFocuses=['core','modifiers','meaning','none'] as const;
export function validSentenceReadingAssessment(rating:string,focus:string){
 return sentenceReadingRatings.some(r=>r===rating)&&sentenceReadingFocuses.some(f=>f===focus)&&(rating==='comfortable'?focus==='none':focus!=='none');
}
