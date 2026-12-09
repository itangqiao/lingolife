export function canSendChat(text:string,busy:boolean,loading:boolean){return !busy&&!loading&&!!text.trim()&&text.length<=3000;}
export function shouldSendOnEnter(event:{key:string;shiftKey:boolean;altKey:boolean;ctrlKey:boolean;metaKey:boolean;isComposing:boolean;keyCode:number;repeat:boolean}){
 return event.key==='Enter'&&!event.shiftKey&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.isComposing&&event.keyCode!==229&&!event.repeat;
}
export function needsChatLeaveConfirmation(draft:string,hasPending:boolean){return !!draft.trim()||hasPending;}
