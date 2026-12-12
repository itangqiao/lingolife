export function canSendChat(text:string,busy:boolean,loading:boolean){return !busy&&!loading&&!!text.trim()&&text.length<=3000;}
export function shouldSendOnEnter(event:{key:string;shiftKey:boolean;altKey:boolean;ctrlKey:boolean;metaKey:boolean;isComposing:boolean;keyCode:number;repeat:boolean}){
 return event.key==='Enter'&&!event.shiftKey&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.isComposing&&event.keyCode!==229&&!event.repeat;
}
export function needsChatLeaveConfirmation(draft:string,hasPending:boolean){return !!draft.trim()||hasPending;}

/** UUID v4 for secure contexts and HTTP development/LAN contexts. */
export function chatRequestId(random:Pick<Crypto,'getRandomValues'> & Partial<Pick<Crypto,'randomUUID'>>=globalThis.crypto):string{
 if(typeof random.randomUUID==='function')return random.randomUUID();
 const bytes=random.getRandomValues(new Uint8Array(16));
 bytes[6]=(bytes[6]&15)|64;
 bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
