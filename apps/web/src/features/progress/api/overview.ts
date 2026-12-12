export type Word={id:string;mastery:string;part:string;meaning:string};
export type Stats={completed:number;correct:number;schedules:{reviews:number}[]};
type Day={date:string;practice:number;review:number};
export type Activity={days:Day[];chats:number;legacyChats:number;historyRestored:boolean};

async function get<T>(path: string): Promise<T> {
  const response = await fetch('/api' + path);
  if (!response.ok) throw Error('服务暂不可用，请确认数据库已升级');
  return response.json();
}

export const getWords = () => get<Word[]>('/words');
export const getStats = () => get<Stats>('/practice');
export const getActivity = (zone: string) => get<Activity>('/activity?timeZone=' + encodeURIComponent(zone));
export const getJourney = () => get<{ choices: number }>('/journey');
export const getLifeStats = () => get<{ completed: number; correct: number }>('/life-events/stats');
