export function splitStudioParagraphs(text:string):string[]{return text.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean)}
