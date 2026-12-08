// Original formative exercises. These are editorial CEFR targets, not assessed proficiency.
export type GrammarLesson={unitId:string;level:string;title:string;quote:string;note:string;questions:{prompt:string;options:string[];correct:number;explanation:string}[]};
export const spiralGrammar:GrammarLesson[]=[
  {
    "unitId": "a1:spiral-cafe:01:v1",
    "level": "A1",
    "title": "Can I…? 礼貌请求",
    "quote": "Can I order a cup of tea?",
    "note": "Can I + 动词原形，用于询问许可或提出请求。",
    "questions": [
      {
        "prompt": "Can I ____ in cash?",
        "options": [
          "pay",
          "pays",
          "to pay"
        ],
        "correct": 0,
        "explanation": "情态动词 can 后接动词原形。"
      },
      {
        "prompt": "____ I have a sandwich, please?",
        "options": [
          "Am",
          "Can",
          "Does"
        ],
        "correct": 1,
        "explanation": "Can I have…? 是常用的礼貌点餐句型。"
      }
    ]
  },
  {
    "unitId": "a2:spiral-cafe:02:v1",
    "level": "A2",
    "title": "before 引导时间从句",
    "quote": "Anna needs to change the order before the kitchen starts cooking.",
    "note": "before 后面可以接完整句子；一般现在时中第三人称单数动词需变化。",
    "questions": [
      {
        "prompt": "Please call me before the shop ____.",
        "options": [
          "close",
          "to close",
          "closes"
        ],
        "correct": 2,
        "explanation": "the shop 是第三人称单数，使用 closes。"
      },
      {
        "prompt": "I check the price before I ____.",
        "options": [
          "pay",
          "pays",
          "to pay"
        ],
        "correct": 0,
        "explanation": "I 后使用 pay；before 引导时间从句。"
      }
    ]
  },
  {
    "unitId": "b1:spiral-cafe:03:v1",
    "level": "B1",
    "title": "suggest + 动名词",
    "quote": "Anna suggests collecting more information before making a final decision.",
    "note": "suggest 后常接动名词，表示建议某项行动；也可用 suggest that + 从句。",
    "questions": [
      {
        "prompt": "The manager suggests ____ the system for two weeks.",
        "options": [
          "test",
          "testing",
          "to test"
        ],
        "correct": 1,
        "explanation": "suggest doing sth 表示建议做某事。"
      },
      {
        "prompt": "We suggest that the café ____ the results first.",
        "options": [
          "reviewing",
          "to review",
          "review"
        ],
        "correct": 2,
        "explanation": "suggest that + 主语 + 动词原形是正式建议结构，也可用 should review。"
      }
    ]
  },
  {
    "unitId": "b2:spiral-cafe:04:v1",
    "level": "B2",
    "title": "may have done：对过去的推测",
    "quote": "These conditions may have contributed to the favourable results, and the benefits may vary considerably across locations.",
    "note": "may have + 过去分词，表示对过去情况的可能性判断；may + 动词原形可描述当前或未来的可能性。",
    "questions": [
      {
        "prompt": "The extra staff may have ____ the waiting time last month.",
        "options": [
          "reduced",
          "reduce",
          "reducing"
        ],
        "correct": 0,
        "explanation": "may have 后用过去分词 reduced，表示过去可能发生的影响。"
      },
      {
        "prompt": "The costs may ____ between branches next year.",
        "options": [
          "have varied",
          "vary",
          "varying"
        ],
        "correct": 1,
        "explanation": "next year 指未来，may 后接原形 vary。"
      }
    ]
  },
  {
    "unitId": "c1:spiral-cafe:05:v1",
    "level": "C1",
    "title": "By doing：方式与机制",
    "quote": "By concentrating on successful transactions, the evaluation risks overlooking the experiences of people who leave before placing an order.",
    "note": "句首 by + 动名词说明某种结果产生的方式或机制；逻辑执行者应与主句主语协调。",
    "questions": [
      {
        "prompt": "By ____ unsuccessful attempts, the company can identify barriers.",
        "options": [
          "record",
          "to record",
          "recording"
        ],
        "correct": 2,
        "explanation": "by 为介词，后接动名词 recording。"
      },
      {
        "prompt": "Which sentence clearly identifies who performs the action?",
        "options": [
          "By interviewing customers, the evaluator can identify barriers.",
          "By interviewing customers, the barriers can be identified.",
          "By interviewing customers, the report was published yesterday."
        ],
        "correct": 0,
        "explanation": "第一句主语 evaluator 是 interviewing 的执行者，逻辑清楚。"
      }
    ]
  },
  {
    "unitId": "c2:spiral-cafe:06:v1",
    "level": "C2",
    "title": "间接疑问与抽象论述",
    "quote": "Anna contends that the evidential force of the statistic is contingent on how the population of interest is defined.",
    "note": "how 引导嵌入式疑问从句，采用陈述语序；被动语态可突出研究对象或界定结果。",
    "questions": [
      {
        "prompt": "The validity of the conclusion depends on how ____.",
        "options": [
          "is the sample selected",
          "the sample is selected",
          "does the sample select"
        ],
        "correct": 1,
        "explanation": "嵌入式 how 从句使用陈述语序，the sample is selected 是被动结构。"
      },
      {
        "prompt": "The report examines whether ____ attributable to the intervention.",
        "options": [
          "are these changes",
          "do these changes",
          "these changes are"
        ],
        "correct": 2,
        "explanation": "whether 引导嵌入式疑问，从句使用主语 + 谓语语序。"
      }
    ]
  }
];
export function grammarFor(unitId:string){return spiralGrammar.find(u=>u.unitId===unitId)}
