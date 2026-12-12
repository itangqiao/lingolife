import type { PublishedLevel } from '../story/story-content';
export type CoreSense={headword:string;pos:string;contrast:string;sources:string[]};
export const topicExamSources=[
 {id:'liu-2025',exam:'graduate',label:'刘晓艳《你还在背考研英语单词吗》2025'},
 {id:'tang-2025',exam:'graduate',label:'唐迟《词汇的逻辑》2025'},
 {id:'red-2025',exam:'graduate',label:'考研红宝书 2025'},
 {id:'ielts-core',exam:'ielts',label:'7天搞定雅思高频核心词'},
 {id:'ielts-reading',exam:'ielts',label:'剑桥雅思阅读考点词真经'},
 {id:'ielts-duck',exam:'ielts',label:'鸭圈雅思核心词 2.0'}
] as const;
export function topicVocabularyTags(item:{core?:CoreSense}){
 if(!item.core)return ['搭配训练','主题扩展','考试词表待核验'];
 const ids=[...new Set(item.core.sources)],known=ids.filter(id=>topicExamSources.some(s=>s.id===id));
 const graduate=known.some(id=>topicExamSources.some(s=>s.id===id&&s.exam==='graduate'));
 const ielts=known.some(id=>topicExamSources.some(s=>s.id===id&&s.exam==='ielts'));
 return ['搭配训练','核心词头',...(ielts?['雅思词表收录']:[]),...(graduate?['考研词表收录']:[]),...(ielts&&graduate?['雅思×考研交集']:[]),...(ids.length?[known.length+'/6份词表']:['考试词表待核验']),...(known.length!==ids.length?['含未知来源']:[])];
}

export const topicLevels=['A1','A2','B1','B2','C1','C2'] as const;
export type TopicLevel=typeof topicLevels[number];
export function isTopicLevel(level:string):level is TopicLevel{return (topicLevels as readonly string[]).includes(level)}
export type ArgumentFocus='detail'|'sequence'|'purpose'|'main-idea'|'cause'|'thesis'|'evidence'|'concession'|'counterargument'|'inference'|'implication';
export type ArgumentQuestion={id:string;focus:ArgumentFocus;quote:string;prompt:string;options:[string,string,string];correct:0|1|2;explanation:string};
export type ArgumentLab={title:string;intro:string;questions:ArgumentQuestion[]};
export type TopicUnit<L extends TopicLevel=PublishedLevel>={id:string;level:L;title:string;zh:string;series?:{title:string;episode:number;reading:{en:string;zh:string}[]};items:{id:string;phrase:string;meaning:string;example:string;translation:string;question:string;options:string[];correct:number;explanation:string;core?:CoreSense;tags?:string[]}[];argument?:ArgumentLab;prompt:string;reference:string};
// Original editorial practice; levels are targets, not independent CEFR certification.
import { coreReadingUnits } from '../reading/materials/core-reading-content';
import { adaptiveReadingUnits } from '../reading/plans/adaptive-reading-content';
import { widerLevelUnits } from './wider-level-content';
import { spiralCafeUnits } from '../practice/spiral-cafe-content';
import { gradedReadingLabs } from '../reading/materials/graded-reading-questions';
const baseTopicUnits:TopicUnit<TopicLevel>[]=[
  {
    "id": "a2:housing:v1",
    "level": "A2",
    "title": "Housing and everyday costs",
    "zh": "租房与日常开支",
    "items": [
      {
        "id": "item-1",
        "phrase": "pay the rent",
        "meaning": "付房租",
        "example": "I pay the rent every Friday.",
        "translation": "我每周五付房租。",
        "question": "I need to ____ before Friday.",
        "options": [
          "pay the rent",
          "take the rent",
          "make the rent"
        ],
        "correct": 0,
        "explanation": "pay the rent 是固定搭配，pay 表示支付。"
      },
      {
        "id": "item-2",
        "phrase": "share the bills",
        "meaning": "分摊账单",
        "example": "We share the bills with our flatmates.",
        "translation": "我们与室友分摊账单。",
        "question": "There are three of us, so we ____ equally.",
        "options": [
          "spend the bills",
          "share the bills",
          "use the bills"
        ],
        "correct": 1,
        "explanation": "share the bills 强调共同承担费用。"
      },
      {
        "id": "item-3",
        "phrase": "move in",
        "meaning": "搬入",
        "example": "Can I move in next Monday?",
        "translation": "我可以下周一搬进去吗？",
        "question": "The room is ready. When can you ____?",
        "options": [
          "move out",
          "look after",
          "move in"
        ],
        "correct": 2,
        "explanation": "move in 搬入；move out 搬出。"
      },
      {
        "id": "item-4",
        "phrase": "save money",
        "meaning": "省钱；存钱",
        "example": "Cooking at home helps me save money.",
        "translation": "在家做饭帮助我省钱。",
        "question": "I want to ____ for a new laptop.",
        "options": [
          "save money",
          "pay money",
          "spend money"
        ],
        "correct": 0,
        "explanation": "save money 保留资金；spend money 花钱。"
      }
    ],
    "prompt": "Tell a flatmate how you plan to share costs and when you can move in.",
    "reference": "I can move in on Monday. We can share the bills, and I will pay the rent every Friday."
  },
  {
    "id": "a2:requests:v1",
    "level": "A2",
    "title": "Everyday requests",
    "zh": "日常请求与安排",
    "items": [
      {
        "id": "item-1",
        "phrase": "ask for directions",
        "meaning": "问路",
        "example": "I need to ask for directions to the library.",
        "translation": "我需要问去图书馆的路。",
        "question": "We are lost. Let's ____.",
        "options": [
          "give directions",
          "ask for directions",
          "follow an order"
        ],
        "correct": 1,
        "explanation": "ask for 请求获得；give directions 指路。"
      },
      {
        "id": "item-2",
        "phrase": "place an order",
        "meaning": "下单",
        "example": "I'd like to place an order, please.",
        "translation": "我想点餐。",
        "question": "The customer is ready to ____.",
        "options": [
          "make a lesson",
          "share an order",
          "place an order"
        ],
        "correct": 2,
        "explanation": "place an order 表示顾客下单；take an order 表示店员接单。"
      },
      {
        "id": "item-3",
        "phrase": "make a plan",
        "meaning": "制定计划",
        "example": "Let's make a plan for the weekend.",
        "translation": "我们来制定周末计划吧。",
        "question": "We have two free days. Let's ____ together.",
        "options": [
          "make a plan",
          "do a plan",
          "take a plan"
        ],
        "correct": 0,
        "explanation": "make a plan 搭配 make。"
      },
      {
        "id": "item-4",
        "phrase": "take a break",
        "meaning": "休息一下",
        "example": "Can we take a break after this lesson?",
        "translation": "这节课后我们可以休息一下吗？",
        "question": "You've been studying for an hour. You can ____.",
        "options": [
          "make a break",
          "take a break",
          "give a break"
        ],
        "correct": 1,
        "explanation": "take a break 表示暂时休息。"
      }
    ],
    "prompt": "Ask a colleague to change a work time and suggest a new plan.",
    "reference": "Can we change my shift to Friday? Let's make a plan together. I have a lesson on Saturday."
  },
  {
    "id": "b1:community:v1",
    "level": "B1",
    "title": "Community projects",
    "zh": "社区服务与项目合作",
    "items": [
      {
        "id": "item-1",
        "phrase": "make a suggestion",
        "meaning": "提出建议",
        "example": "I'd like to make a suggestion about the form.",
        "translation": "我想对表格提个建议。",
        "question": "May I ____ about improving the instructions?",
        "options": [
          "do a suggestion",
          "make a suggestion",
          "take a suggestion"
        ],
        "correct": 1,
        "explanation": "make a suggestion 或 offer a suggestion 都可表示提出建议。"
      },
      {
        "id": "item-2",
        "phrase": "find a solution",
        "meaning": "找到解决办法",
        "example": "We need to find a solution that works for everyone.",
        "translation": "我们需要找到一个大家都能接受的解决办法。",
        "question": "The room is too noisy. We must ____.",
        "options": [
          "make a difficulty",
          "take a solution",
          "find a solution"
        ],
        "correct": 2,
        "explanation": "find a solution 强调找到可行办法。"
      },
      {
        "id": "item-3",
        "phrase": "provide access to",
        "meaning": "提供获取或使用的机会",
        "example": "The library provides access to free courses.",
        "translation": "图书馆提供免费课程的使用机会。",
        "question": "The centre aims to ____ reliable information.",
        "options": [
          "provide access to",
          "provide access for",
          "provide access on"
        ],
        "correct": 0,
        "explanation": "access to + 所获取的服务或信息。"
      },
      {
        "id": "item-4",
        "phrase": "collect feedback",
        "meaning": "收集反馈",
        "example": "We collect feedback after each workshop.",
        "translation": "每次工作坊后我们都会收集反馈。",
        "question": "Before changing the form again, we should ____ from visitors.",
        "options": [
          "collect feedback",
          "make feedback",
          "do feedback"
        ],
        "correct": 0,
        "explanation": "collect feedback 表示收集意见；give feedback 表示提供反馈。"
      }
    ],
    "prompt": "Suggest a small improvement to a community service and explain how you would evaluate it.",
    "reference": "I'd like to make a suggestion. We could add an example to the form, then collect feedback from visitors."
  },
  {
    "id": "b1:employment:v1",
    "level": "B1",
    "title": "Job applications and schedules",
    "zh": "求职与工作安排",
    "items": [
      {
        "id": "item-1",
        "phrase": "apply for a job",
        "meaning": "申请工作",
        "example": "She plans to apply for a job at the hotel.",
        "translation": "她计划申请酒店的工作。",
        "question": "I want to ____ at the new café.",
        "options": [
          "apply to a job",
          "apply for a job",
          "apply on a job"
        ],
        "correct": 1,
        "explanation": "apply for + 所申请的职位；apply to + 机构。"
      },
      {
        "id": "item-2",
        "phrase": "gain experience",
        "meaning": "积累经验",
        "example": "Volunteering helped me gain experience.",
        "translation": "志愿服务帮助我积累经验。",
        "question": "This project is a chance to ____ in customer service.",
        "options": [
          "gain experience",
          "do experience",
          "take experience"
        ],
        "correct": 0,
        "explanation": "gain experience 表示积累经历或实践经验。"
      },
      {
        "id": "item-3",
        "phrase": "arrange an interview",
        "meaning": "安排面试",
        "example": "The manager will arrange an interview next week.",
        "translation": "经理将在下周安排面试。",
        "question": "They liked your application and want to ____.",
        "options": [
          "do an interview time",
          "make an interview time",
          "arrange an interview"
        ],
        "correct": 2,
        "explanation": "arrange an interview 强调安排；attend an interview 参加面试。"
      },
      {
        "id": "item-4",
        "phrase": "keep a promise",
        "meaning": "履行承诺",
        "example": "I want to keep a promise I made to a friend.",
        "translation": "我想履行对朋友作出的承诺。",
        "question": "I agreed to help Eva on Sunday, so I want to ____.",
        "options": [
          "break a promise",
          "keep a promise",
          "make a mistake"
        ],
        "correct": 1,
        "explanation": "keep a promise 履约；make a promise 作出承诺；break a promise 违背承诺。"
      }
    ],
    "prompt": "Explain a scheduling conflict politely and propose an alternative.",
    "reference": "I've already promised to help a friend on Sunday. Could I work on Saturday instead? I want to keep my promise."
  },
  {
    "id": "b2:evidence:v1",
    "level": "B2",
    "title": "Evidence and evaluation",
    "zh": "证据与评估",
    "items": [
      {
        "id": "item-1",
        "phrase": "draw a conclusion",
        "meaning": "得出结论",
        "example": "We need more evidence before we draw a conclusion.",
        "translation": "得出结论前，我们需要更多证据。",
        "question": "The sample is too small to ____ with confidence.",
        "options": [
          "make a conclusion",
          "draw a conclusion",
          "take a conclusion"
        ],
        "correct": 1,
        "explanation": "draw a conclusion 是自然搭配；强调根据证据推导。"
      },
      {
        "id": "item-2",
        "phrase": "take into account",
        "meaning": "考虑到；将……纳入考虑",
        "example": "We must take into account changes in clinic activity.",
        "translation": "我们必须考虑诊所业务量的变化。",
        "question": "The report should ____ the number of appointments.",
        "options": [
          "take into account",
          "put into account",
          "make into account"
        ],
        "correct": 0,
        "explanation": "take into account 后接需要考虑的因素。"
      },
      {
        "id": "item-3",
        "phrase": "measure performance",
        "meaning": "衡量表现",
        "example": "We need clear criteria to measure performance.",
        "translation": "我们需要明确标准来衡量表现。",
        "question": "The team will use agreed indicators to ____.",
        "options": [
          "approve performance",
          "collect performance",
          "measure performance"
        ],
        "correct": 2,
        "explanation": "measure performance 表示根据指标进行衡量。"
      },
      {
        "id": "item-4",
        "phrase": "attribute X to Y",
        "meaning": "将 X 归因于 Y",
        "example": "We cannot attribute the whole improvement to the new message.",
        "translation": "我们不能把全部改善归因于新消息。",
        "question": "We should be careful before we ____ the reduction to one change.",
        "options": [
          "contribute",
          "attribute",
          "distribute"
        ],
        "correct": 1,
        "explanation": "attribute X to Y 将结果归因于原因；contribute to 表示促成某个结果。"
      }
    ],
    "prompt": "Explain why a positive trial result may not establish causation.",
    "reference": "The results are encouraging, but we must take into account other changes before we draw a conclusion. We cannot attribute the improvement to one factor alone."
  },
  {
    "id": "b2:negotiation:v1",
    "level": "B2",
    "title": "Workload and negotiation",
    "zh": "工作量与职业协商",
    "items": [
      {
        "id": "item-1",
        "phrase": "take on responsibility",
        "meaning": "承担职责",
        "example": "She agreed to take on responsibility for the project.",
        "translation": "她同意承担该项目的职责。",
        "question": "I'm willing to ____ for coordinating the customer meetings.",
        "options": [
          "take on responsibility",
          "make responsibility",
          "collect responsibility"
        ],
        "correct": 0,
        "explanation": "take on responsibility 强调开始承担新职责；take responsibility for 强调负责。"
      },
      {
        "id": "item-2",
        "phrase": "set clear priorities",
        "meaning": "明确优先事项",
        "example": "We need to set clear priorities before adding tasks.",
        "translation": "增加任务前，我们需要明确优先事项。",
        "question": "If time is limited, we must ____.",
        "options": [
          "do clear priorities",
          "set clear priorities",
          "make clear priorities"
        ],
        "correct": 1,
        "explanation": "set priorities 表示确定优先顺序。"
      },
      {
        "id": "item-3",
        "phrase": "reach an agreement",
        "meaning": "达成协议",
        "example": "We hope to reach an agreement on the workload.",
        "translation": "我们希望就工作量达成协议。",
        "question": "After discussing the conditions, both sides finally managed to ____.",
        "options": [
          "get an agreement time",
          "do an agreement",
          "reach an agreement"
        ],
        "correct": 2,
        "explanation": "reach an agreement 表示通过沟通达成一致。"
      },
      {
        "id": "item-4",
        "phrase": "make a commitment",
        "meaning": "作出承诺",
        "example": "I need more information before I make a commitment.",
        "translation": "作出承诺前，我需要更多信息。",
        "question": "Before accepting the new role, I need to understand the conditions and decide whether I can ____.",
        "options": [
          "make a commitment",
          "break a commitment",
          "measure a commitment"
        ],
        "correct": 0,
        "explanation": "make a commitment 作出承诺；honour a commitment 履行承诺。"
      }
    ],
    "prompt": "Accept a limited project trial while clarifying workload and a review date.",
    "reference": "I'm willing to take on responsibility for a four-week trial, provided we set clear priorities. Could we reach an agreement on the workload and arrange a review date?"
  },
  ...coreReadingUnits,
  ...adaptiveReadingUnits,
  ...widerLevelUnits,
  ...spiralCafeUnits,
];
export const topicUnits:TopicUnit<TopicLevel>[]=baseTopicUnits.map(unit=>gradedReadingLabs[unit.id]?{...unit,argument:gradedReadingLabs[unit.id]}:unit);
