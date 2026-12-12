// Original IELTS-style practice scaffolds, not official exam questions.
export const compositionModes=['general','speaking-p1','speaking-p2','speaking-p3','writing-t2'] as const;
export type CompositionMode=typeof compositionModes[number];
type ExamTask={prompt:string;guidance:string[];phrases:string[]};
const examTasks:Record<string,Partial<Record<Exclude<CompositionMode,'general'>,ExamTask>>>={
 'a2:housing:v1':{
  'speaking-p1':{prompt:'How do you manage your living expenses?',guidance:['Give a direct answer.','Explain one habit and give a short example.'],phrases:['pay the rent','share the bills','save money']},
  'speaking-p2':{prompt:'Describe a time when you moved into a new home or planned to do so.',guidance:['Say where and when.','Describe the living arrangements and costs.','Explain how you felt or what you learned.'],phrases:['pay the rent','share the bills','move in','save money']},
  'speaking-p3':{prompt:'What are the advantages and disadvantages of sharing a home with other people?',guidance:['Discuss one benefit and one difficulty.','Explain how people can manage costs.'],phrases:['pay the rent','share the bills','save money']},
  'writing-t2':{prompt:'Sharing a home can reduce living costs for young adults. Explain one benefit and one possible problem in a short paragraph.',guidance:['State the main idea.','Explain the reason and give a specific example.'],phrases:['pay the rent','share the bills','save money']}
 },
 'a2:requests:v1':{
  'speaking-p1':{prompt:'How do you organise your free time?',guidance:['Answer directly.','Give an example of your usual routine.'],phrases:['make a plan','take a break']},
  'speaking-p2':{prompt:'Describe a day out that you planned or would like to plan.',guidance:['Say where you would go.','Explain how you would organise the day.','Describe a possible difficulty and your response.'],phrases:['ask for directions','make a plan','take a break']}
 },
 'b1:community:v1':{
  'speaking-p2':{prompt:'Describe a public service in your community that you would like to improve.',guidance:['Describe the service and who uses it.','Explain a problem.','Suggest an improvement and how to evaluate it.'],phrases:['make a suggestion','find a solution','provide access to','collect feedback']},
  'speaking-p3':{prompt:'How can local governments make public services more useful for residents?',guidance:['Give a general view.','Explain one approach and its possible limitation.'],phrases:['find a solution','provide access to','collect feedback']},
  'writing-t2':{prompt:'Public services should be designed around the needs of residents. Write a supporting body paragraph.',guidance:['State one reason.','Explain a practical approach.','Give a plausible example.'],phrases:['make a suggestion','find a solution','provide access to','collect feedback']}
 },
 'b1:employment:v1':{
  'speaking-p1':{prompt:'What kind of job would you like to do, and why?',guidance:['Describe the job.','Explain how you would prepare for it.'],phrases:['apply for a job','gain experience','arrange an interview']},
  'speaking-p2':{prompt:'Describe a job you would like to apply for.',guidance:['Say what the job involves.','Explain why it interests you.','Describe how you would prepare.'],phrases:['apply for a job','gain experience','arrange an interview']},
  'speaking-p3':{prompt:'How can young people prepare for their first job?',guidance:['Discuss practical experience and the application process.','Explain why these matter.'],phrases:['apply for a job','gain experience','arrange an interview']}
 },
 'b2:evidence:v1':{
  'speaking-p3':{prompt:'How should governments judge whether a new public policy has been successful?',guidance:['State criteria.','Discuss why one positive result may be insufficient.','Give an example.'],phrases:['draw a conclusion','take into account','measure performance']},
  'writing-t2':{prompt:'Governments should evaluate public policies using more than a single measure of success. Develop one reason for this view in a body paragraph.',guidance:['Write a topic sentence.','Explain why multiple measures matter.','Illustrate with an example and link back to the argument.'],phrases:['draw a conclusion','take into account','measure performance']}
 },
 'b2:negotiation:v1':{
  'speaking-p2':{prompt:'Describe a situation in which you had to organise several responsibilities at once.',guidance:['Describe the situation.','Explain how you made decisions and discussed responsibilities.','Say what you learned.'],phrases:['take on responsibility','set clear priorities','reach an agreement','make a commitment']},
  'speaking-p3':{prompt:'What can employers and employees do to manage heavy workloads fairly?',guidance:['Give a general view.','Explain the role of communication and priorities.','Consider a practical limitation.'],phrases:['take on responsibility','set clear priorities','reach an agreement','make a commitment']},
  'writing-t2':{prompt:'Clear communication between employers and employees can improve the way workload is managed. Develop one reason in a body paragraph.',guidance:['State a clear main point.','Explain how communication helps.','Give an example and link to the main claim.'],phrases:['take on responsibility','set clear priorities','reach an agreement','make a commitment']}
 }
};
export const examCompositionTaskCount=Object.values(examTasks).reduce((n,tasks)=>n+Object.keys(tasks).length,0);
export function examCompositionTask(unitId:string,mode:CompositionMode){
 return mode==='general'?undefined:examTasks[unitId]?.[mode];
}
