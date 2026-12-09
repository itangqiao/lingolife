type Attempt={id:string;ruleId:string;ruleLabel:string;category:string;level:string;questionId:string;correct:boolean|null;answeredAt:Date|null};
export function summarizeErrorTransfer(rows:readonly Attempt[]){
  const groups=new Map<string,Attempt[]>();
  for(const row of rows){
    if(row.correct===null||!row.answeredAt)continue;
    const group=groups.get(row.ruleId)??[];group.push(row);groups.set(row.ruleId,group);
  }
  const rules=[...groups.entries()].map(([ruleId,group])=>{
    group.sort((a,b)=>a.answeredAt!.getTime()-b.answeredAt!.getTime()||a.id.localeCompare(b.id));
    const last=group[group.length-1],correct=group.filter(r=>r.correct).length;
    let crossContextRetests=0,crossContextMisses=0,repeatedQuestionAttempts=0;
    const seen=new Set<string>();
    for(let i=0;i<group.length;i++){
      const row=group[i];
      if(seen.has(row.questionId))repeatedQuestionAttempts++;
      seen.add(row.questionId);
      // A miss after a correct answer in a different question is observable recurrence,
      // not proof of a recurring error in free production.
      if(i>0&&group[i-1].correct===true&&group[i-1].questionId!==row.questionId){
        crossContextRetests++;
        if(row.correct===false)crossContextMisses++;
      }
    }
    return {ruleId,ruleLabel:last.ruleLabel,category:last.category,level:last.level,attempts:group.length,correct,accuracy:correct/group.length,distinctQuestions:seen.size,repeatedQuestionAttempts,crossContextRetests,crossContextMisses,recurrenceRate:crossContextRetests?crossContextMisses/crossContextRetests:null,lastCorrect:last.correct,lastAnsweredAt:last.answeredAt};
  }).sort((a,b)=>Number(a.lastCorrect)-Number(b.lastCorrect)||b.crossContextMisses-a.crossContextMisses||b.attempts-a.attempts||a.ruleId.localeCompare(b.ruleId));
  return {rules,summary:{rules:rules.length,attempts:rules.reduce((n,r)=>n+r.attempts,0),latestMissed:rules.filter(r=>!r.lastCorrect).length,crossContextRetests:rules.reduce((n,r)=>n+r.crossContextRetests,0),crossContextMisses:rules.reduce((n,r)=>n+r.crossContextMisses,0)}};
}
