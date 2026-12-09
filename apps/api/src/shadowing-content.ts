export const shadowingLevels=['A2','B1','B2'] as const;
export const shadowingRatings=['retry','mostly','comfortable'] as const;
export type ShadowingLevel=typeof shadowingLevels[number];
export const shadowingLessons=[
  {id:'shadow-v1-a2-1',level:'A2',text:"Could I have a glass of water, please?",translation:'可以给我一杯水吗？',chunks:['Could I have','a glass of water,','please?'],focus:'意群停顿；注意 water 和 please 的重音。'},
  {id:'shadow-v1-a2-2',level:'A2',text:"I usually take the bus to work.",translation:'我通常坐公交车上班。',chunks:['I usually','take the bus','to work.'],focus:'注意 usually 的主重音和句末语调。'},
  {id:'shadow-v1-a2-3',level:'A2',text:"I'm looking for a place to stay.",translation:'我正在找一个住的地方。',chunks:["I'm looking for",'a place to stay.'],focus:'保持 looking for 连贯，突出 place 和 stay。'},
  {id:'shadow-v1-b1-1',level:'B1',text:"I was about to leave when you called.",translation:'你打电话来的时候，我正准备离开。',chunks:['I was about to leave','when you called.'],focus:'注意前后意群的节奏与连接。'},
  {id:'shadow-v1-b1-2',level:'B1',text:"It depends on how much time we have.",translation:'这取决于我们有多少时间。',chunks:['It depends on','how much time we have.'],focus:'突出 depends、much 和 time。'},
  {id:'shadow-v1-b1-3',level:'B1',text:"I'd rather take the train than drive.",translation:'我宁愿坐火车，也不愿开车。',chunks:["I'd rather",'take the train','than drive.'],focus:'注意 rather、train 与 drive 的相对重音。'},
  {id:'shadow-v1-b2-1',level:'B2',text:"What matters most is how we respond to the problem.",translation:'最重要的是我们如何应对这个问题。',chunks:['What matters most','is how we respond','to the problem.'],focus:'突出 matters、respond 和 problem，保持节奏。'},
  {id:'shadow-v1-b2-2',level:'B2',text:"The sooner we address the issue, the easier it will be to resolve.",translation:'我们越早处理这个问题，解决起来就越容易。',chunks:['The sooner we address the issue,','the easier it will be to resolve.'],focus:'比较结构中突出 sooner 和 easier。'},
  {id:'shadow-v1-b2-3',level:'B2',text:"Despite the initial setbacks, the team managed to deliver on time.",translation:'尽管一开始遇到挫折，团队仍设法按时交付。',chunks:['Despite the initial setbacks,','the team managed to deliver','on time.'],focus:'注意 despite、setbacks 和 deliver 的重音；按意群表达。'}
] as const;
export function findShadowingLesson(id:string){return shadowingLessons.find(x=>x.id===id)}
export function validShadowingDuration(ms:number){return Number.isInteger(ms)&&ms>=500&&ms<=45000}
