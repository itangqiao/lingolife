export const rewriteKinds=['casual','workplace','academic'] as const;
export const rewriteRatings=['retry','mostly','comfortable'] as const;
export type RewriteKind=typeof rewriteKinds[number];
export type RewriteRating=typeof rewriteRatings[number];
type Seed=[string,RewriteKind,'A2'|'B1'|'B2',string,string,string,string[],string[],string];
const seeds:Seed[]=[
  [
    "refund-casual",
    "casual",
    "A2",
    "退款请求",
    "I would like to request a refund because the item is damaged.",
    "你收到损坏的商品，正与商店客服聊天。改写为简洁自然的口语请求，保留退款及商品损坏两个信息。",
    [
      "请求退款",
      "Could I have my money back? The item is damaged.",
      "礼貌而自然"
    ],
    [
      "Can I get a refund? The item is damaged.",
      "Could I have my money back? The item arrived damaged."
    ],
    "get a refund / have my money back 常见于日常沟通；保留损坏原因，避免添加未经提供的情况。"
  ],
  [
    "meeting-casual",
    "casual",
    "A2",
    "确认时间",
    "I would like to inquire whether you are available at three this afternoon.",
    "发消息给同事，简单询问对方今天下午三点是否有空。",
    [
      "询问有空与否",
      "今天下午三点",
      "自然的问句"
    ],
    [
      "Are you free at three this afternoon?",
      "Do you have time at three this afternoon?"
    ],
    "be free / have time 是日常询问时间的自然表达。"
  ],
  [
    "complaint-casual",
    "casual",
    "B1",
    "表达不满",
    "I am extremely dissatisfied with the repeated delays.",
    "向朋友说说你的感受，使用自然口语，保留强烈不满和多次延误。",
    [
      "多次延误",
      "强烈不满",
      "朋友之间的口语"
    ],
    [
      "I'm really fed up with all these delays.",
      "I'm really unhappy about the repeated delays."
    ],
    "fed up with 强调厌烦；really unhappy 也是自然表达。避免改变为单纯轻微烦恼。"
  ],
  [
    "refund-work",
    "workplace",
    "B1",
    "正式退款邮件",
    "Can I get my money back? The item arrived damaged.",
    "给客服写正式邮件中的一句或两句话，提出退款请求并解释原因。",
    [
      "退款请求",
      "商品到货时损坏",
      "礼貌书面表达"
    ],
    [
      "I would like to request a refund because the item arrived damaged.",
      "As the item arrived damaged, I would appreciate a refund."
    ],
    "request a refund / would appreciate a refund 适合书面沟通，保留事实。"
  ],
  [
    "deadline-work",
    "workplace",
    "B1",
    "申请延期",
    "I need two more days to finish the report.",
    "给经理写简短消息，请求将报告完成期限延长两天，语气礼貌，保留两天。",
    [
      "报告",
      "延长两天",
      "礼貌提出请求"
    ],
    [
      "Could I have two additional days to complete the report?",
      "I would like to request a two-day extension to complete the report."
    ],
    "could I 和 request an extension 可以明确提出请求；不要自行解释延期原因。"
  ],
  [
    "status-work",
    "workplace",
    "B1",
    "询问处理进度",
    "Any news about my application?",
    "写一封正式询问邮件的核心句，礼貌询问申请的处理状态。",
    [
      "询问申请状态",
      "礼貌",
      "较正式书面语"
    ],
    [
      "I am writing to inquire about the status of my application.",
      "Could you please provide an update on the status of my application?"
    ],
    "inquire about / provide an update on 都可用于正式询问；保留申请状态这一对象。"
  ],
  [
    "sleep-academic",
    "academic",
    "B1",
    "睡眠与健康",
    "Not getting enough sleep can be bad for your health.",
    "改写成学术讨论中较正式的一句话，保留睡眠不足与潜在健康影响，避免把可能性写成必然。",
    [
      "睡眠不足",
      "健康受到潜在负面影响",
      "保留 can 或 may 的谨慎程度"
    ],
    [
      "Insufficient sleep can adversely affect health.",
      "A lack of adequate sleep may have a negative effect on health."
    ],
    "insufficient / adversely affect 更适合正式论述；can、may 保留原有可能性。"
  ],
  [
    "transport-academic",
    "academic",
    "B2",
    "交通与排放",
    "If more people take buses, there might be less pollution from transport.",
    "改写为雅思议论文风格的一句话，保留更多人乘公交及交通污染可能减少的条件关系。",
    [
      "更多人乘公交",
      "交通污染可能减少",
      "保留条件与可能性"
    ],
    [
      "Greater use of bus services could reduce transport-related pollution.",
      "If more people travel by bus, transport-related pollution may decrease."
    ],
    "greater use of / transport-related pollution 能压缩表达；could 或 may 保留不确定性，不加入数字或保证结果。"
  ],
  [
    "education-academic",
    "academic",
    "B2",
    "教育机会",
    "People who live far from schools may find it harder to get an education.",
    "改写成较正式的论述句，保留居住地远离学校以及获得教育可能更困难。",
    [
      "远离学校的居民",
      "获得教育可能更困难",
      "谨慎、正式的表达"
    ],
    [
      "People living far from schools may face greater barriers to accessing education.",
      "Geographical distance from schools can make access to education more difficult."
    ],
    "barriers to accessing education / access to education 适用于正式讨论；保留 may 或 can，避免把困难扩大为完全无法受教育。"
  ]
];
export const rewriteTasks=seeds.map(([key,kind,level,title,source,instruction,criteria,references,note])=>({id:'register-rewrite-v1-'+key,kind,level,title,source,instruction,criteria,references,note}));
export function publicRewriteTask(task:typeof rewriteTasks[number]){const {references,note,...question}=task;return question}
export function normalizeRewriteResponse(response:string){return response.trim()}
export function rankRewrite<T extends {id:string}>(items:readonly T[],recent:readonly {taskId:string;rating:string|null}[]){
 const latest=new Map<string,string|null>();for(const row of recent)if(!latest.has(row.taskId))latest.set(row.taskId,row.rating);
 const rank=(id:string)=>!latest.has(id)?2:latest.get(id)===null?0:latest.get(id)==='retry'?1:latest.get(id)==='mostly'?3:4;
 return [...items].sort((a,b)=>rank(a.id)-rank(b.id));
}
