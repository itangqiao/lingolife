export type StoryLevel='A2'|'B1'|'B2';
export type TopicLevel=StoryLevel|'A1'|'C1'|'C2';
export type StoryDestination='overview'|'reading'|'review'|'listening'|'topics'|'usage'|'role'|'world'|'missions';
export type Dashboard={level:StoryLevel;date:string;day:number;story:{title:string;summary:string;completed:number;total:number;nextChapter:{id:string;zh:string;title:string;words:number}|null};daily:{completed:number;total:number;items:{id:string;title:string;current:number;target:number;status:string}[]};review:{due:number;newCount:number;upcoming:number;nextDueAt:string|null};usage:{available:number;choiceAttempts:number;choiceCorrect:number;expressionAttempts:number};role:{unlocked:number;activeRecent:number};listening:{completed:number;total:number;today:number;correct:number;questions:number};adaptive:{mode:'insufficient'|'consolidate'|'steady'|'stretch';accuracy:number|null;recallRate:number|null;chapters:number};points:{learning:number;world:number};route:{steps:{id:StoryDestination;title:string;detail:string;status:'ready'|'done'|'waiting'}[];next:StoryDestination|null;rewards:number};notice:string};
export const storyDestinations=[{id:'overview',title:'学习路线'},{id:'reading',title:'主线故事'},{id:'review',title:'义项复习'},{id:'listening',title:'听力训练'},{id:'topics',title:'主题词汇'},{id:'usage',title:'语境运用'},{id:'role',title:'角色对话'},{id:'world',title:'开放世界'},{id:'missions',title:'任务成就'}] as const;

export const storyNavigationGroups = [
 {id:'overview',title:'学习路线',items:['overview']},
 {id:'reading',title:'故事世界',items:['reading']},
 {id:'training',title:'语言训练',items:['review','listening','topics','usage']},
 {id:'life',title:'人生探索',items:['role','world']},
 {id:'missions',title:'成长成就',items:['missions']}
] as const satisfies ReadonlyArray<{id:string;title:string;items:readonly StoryDestination[]}>;
export type StoryNavigationGroup = typeof storyNavigationGroups[number];
export function storyNavigationGroup(destination:StoryDestination):StoryNavigationGroup {
 return storyNavigationGroups.find(group=>(group.items as readonly StoryDestination[]).includes(destination)) ?? storyNavigationGroups[0];
}
export function storyGroupDestinations(group:StoryNavigationGroup) {
 return group.items.map(id=>storyDestinations.find(destination=>destination.id===id)!);
}
export function nextReadyStep(board:Dashboard|null) {
 return board?.route.steps.find(step=>step.id===board.route.next&&step.status==='ready');
}

// Session-only group navigation memory survives route-driven panel remounts.
export const lastStoryDestinations:Partial<Record<StoryNavigationGroup['id'],StoryDestination>>={};
