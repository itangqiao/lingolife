export const MEDIA_PREFIX='/media/story/';
const types:Record<string,string>={webp:'image/webp',avif:'image/avif',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',mp4:'video/mp4',webm:'video/webm',mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',ogg:'audio/ogg',flac:'audio/flac',opus:'audio/ogg',srt:'application/x-subrip',vtt:'text/vtt'};
export const MAX_MEDIA_BYTES=512*1024*1024;
export function mediaMime(key:string):string|null{
 const ext=key.slice(key.lastIndexOf('.')+1).toLowerCase();
 return Object.hasOwn(types,ext)?types[ext]:null;
}
export function storyObjectKey(path:string):string|null{
 if(!path.startsWith(MEDIA_PREFIX)||path.length>300||/[\u0000-\u001f\u007f?#%\\]/u.test(path)||path.includes('..'))return null;
 const key=path.slice(MEDIA_PREFIX.length);
 if(!key.split('/').every(part=>part.length>0&&!part.startsWith('.'))||!mediaMime(key))return null;
 return key;
}
