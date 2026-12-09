export type BreadthShortcut = 'known'|'later'|'reveal'|'audio';
type ShortcutInput={key:string;repeat:boolean;modified:boolean;composing:boolean;blocked:boolean;visible:boolean;audio:boolean};
export function breadthShortcut(input:ShortcutInput):BreadthShortcut|null{
 if(input.repeat||input.modified||input.composing||input.blocked)return null;
 switch(input.key){
  case '1':return input.visible?'known':null;
  case '2':return 'later';
  case '3':return input.visible?null:'reveal';
  case '4':return input.audio?'audio':null;
  default:return null;
 }
}
