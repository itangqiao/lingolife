import type { ArgumentLab } from '../../immersion/topic-vocabulary-content';
// Original comprehension questions keyed to immutable passage versions.
export const gradedReadingLabs:Record<string,ArgumentLab>={
"a1:topic-first-day:01:v1": {
    "title": "My day",
    "intro": "阅读短句，找出人物、时间和地点。",
    "questions": [
      {
        "id": "a1:topic-first-day:01:v1:reading:1",
        "focus": "detail",
        "quote": "I get up at seven.",
        "prompt": "What time does Anna get up?",
        "options": [
          "At six.",
          "At seven.",
          "At ten."
        ],
        "correct": 1,
        "explanation": "at seven 表示七点。"
      },
      {
        "id": "a1:topic-first-day:01:v1:reading:2",
        "focus": "detail",
        "quote": "I buy some bread and milk.",
        "prompt": "What does Anna buy?",
        "options": [
          "Bread and milk.",
          "Tea and cake.",
          "Rice and eggs."
        ],
        "correct": 0,
        "explanation": "bread and milk 是安娜买的两样东西。"
      },
      {
        "id": "a1:topic-first-day:01:v1:reading:3",
        "focus": "sequence",
        "quote": "I read a book and go to bed at ten.",
        "prompt": "What does Anna do before bed?",
        "options": [
          "She goes to the shop.",
          "She has breakfast.",
          "She reads a book."
        ],
        "correct": 2,
        "explanation": "句中先读书，随后十点上床。"
      },
      {
        "id": "a1:topic-first-day:01:v1:reading:4",
        "focus": "main-idea",
        "quote": "I am Anna. I live in a small town.",
        "prompt": "What is the text about?",
        "options": [
          "Anna’s day.",
          "Anna’s family.",
          "Anna’s school."
        ],
        "correct": 0,
        "explanation": "全文介绍安娜一天中的活动。"
      }
    ]
  },
  "a1:topic-first-day:02:v1": {
    "title": "At the café",
    "intro": "练习识别人物、价格和活动顺序。",
    "questions": [
      {
        "id": "a1:topic-first-day:02:v1:reading:1",
        "focus": "detail",
        "quote": "The tea is two pounds.",
        "prompt": "How much is the tea?",
        "options": [
          "Four pounds.",
          "Five pounds.",
          "Two pounds."
        ],
        "correct": 2,
        "explanation": "two pounds 是两英镑。"
      },
      {
        "id": "a1:topic-first-day:02:v1:reading:2",
        "focus": "detail",
        "quote": "Ben wants a sandwich.",
        "prompt": "What does Ben want?",
        "options": [
          "A sandwich.",
          "A book.",
          "A cup of milk."
        ],
        "correct": 0,
        "explanation": "wants a sandwich 表明本想要三明治。"
      },
      {
        "id": "a1:topic-first-day:02:v1:reading:3",
        "focus": "sequence",
        "quote": "They leave the café and walk to the park.",
        "prompt": "Where do they go after the café?",
        "options": [
          "The shop.",
          "The park.",
          "The station."
        ],
        "correct": 1,
        "explanation": "leave the café 之后是 walk to the park。"
      },
      {
        "id": "a1:topic-first-day:02:v1:reading:4",
        "focus": "main-idea",
        "quote": "Anna goes to a café with her friend Ben.",
        "prompt": "What is the text about?",
        "options": [
          "A trip by train.",
          "A day at school.",
          "Two friends at a café."
        ],
        "correct": 2,
        "explanation": "全文描述两位朋友在咖啡馆点餐和付款的经历。"
      }
    ]
  },
  "a2:core-community:01:v1": {
    "title": "Read for everyday meaning",
    "intro": "先阅读全文，再回答有关人物、事件和目的的问题。",
    "questions": [
      {
        "id": "a2:core-community:01:v1:reading:1",
        "focus": "detail",
        "quote": "The room is free, but there are only six seats.",
        "prompt": "How many seats are there in the study room?",
        "options": [
          "Four",
          "Six",
          "Ten"
        ],
        "correct": 1,
        "explanation": "原文明确说 only six seats，学习室只有六个座位。"
      },
      {
        "id": "a2:core-community:01:v1:reading:2",
        "focus": "sequence",
        "quote": "Mia needs to fill in a form before she can use the study room.",
        "prompt": "What does Mia do before using the room?",
        "options": [
          "She fills in a form.",
          "She buys a bus ticket.",
          "She phones her friend."
        ],
        "correct": 0,
        "explanation": "before 表示动作先后。米娅先填写表格，再使用学习室。"
      },
      {
        "id": "a2:core-community:01:v1:reading:3",
        "focus": "purpose",
        "quote": "She needs a quiet place to study English.",
        "prompt": "Why does Mia visit the community centre?",
        "options": [
          "To meet her new manager.",
          "To buy a new chair.",
          "To find a quiet place to study."
        ],
        "correct": 2,
        "explanation": "原文交代米娅家里有噪音，因此想寻找安静的英语学习场所。"
      },
      {
        "id": "a2:core-community:01:v1:reading:4",
        "focus": "main-idea",
        "quote": "On her way home, Mia thinks about how more people could use this room.",
        "prompt": "What is the story mainly about?",
        "options": [
          "A woman looking for a quiet study space and thinking about sharing it.",
          "A woman learning to drive a bus.",
          "A volunteer selling furniture."
        ],
        "correct": 0,
        "explanation": "全文从寻找学习场所发展到发现座位有限，并思考如何让更多人使用。"
      }
    ]
  },
  "a2:core-new-start:01:v1": {
    "title": "Follow Lina’s first week",
    "intro": "抓住时间顺序、工作安排与人物的实际需求。",
    "questions": [
      {
        "id": "a2:core-new-start:01:v1:reading:1",
        "focus": "detail",
        "quote": "A small hotel near the station has a full-time position at the front desk.",
        "prompt": "Where does Lina find a possible job?",
        "options": [
          "At a bank.",
          "At a local college.",
          "At a hotel."
        ],
        "correct": 2,
        "explanation": "hotel near the station 是工作地点，front desk 是岗位。"
      },
      {
        "id": "a2:core-new-start:01:v1:reading:2",
        "focus": "sequence",
        "quote": "She goes to the bank with her passport the following morning.",
        "prompt": "When does Lina go to the bank?",
        "options": [
          "The morning after the interview.",
          "Before moving to the city.",
          "After her first month at work."
        ],
        "correct": 0,
        "explanation": "the following morning 指前文面试后的第二天早上。"
      },
      {
        "id": "a2:core-new-start:01:v1:reading:3",
        "focus": "purpose",
        "quote": "Lina also needs to open a bank account so the hotel can pay her every month.",
        "prompt": "Why does Lina need a bank account?",
        "options": [
          "To book a hotel room.",
          "To receive her pay.",
          "To pay for a train ticket."
        ],
        "correct": 1,
        "explanation": "so 引出开账户的目的：让酒店每月向她发工资。"
      },
      {
        "id": "a2:core-new-start:01:v1:reading:4",
        "focus": "main-idea",
        "quote": "She decides to join it and hopes to feel more confident at work.",
        "prompt": "What is the main story about?",
        "options": [
          "Lina plans a holiday.",
          "Lina moves to a new city, finds work and begins learning English.",
          "Lina decides to leave her job."
        ],
        "correct": 1,
        "explanation": "故事围绕搬家、就业和英语学习展开，结尾交代她希望提高工作信心。"
      }
    ]
  },
  "b1:core-community:02:v1": {
    "title": "Understand a proposed solution",
    "intro": "理解问题、原因、建议与隐含目的。",
    "questions": [
      {
        "id": "b1:core-community:02:v1:reading:1",
        "focus": "main-idea",
        "quote": "Mia realises that this is a common issue: many people want a quiet place to study, while the centre has very little space.",
        "prompt": "What problem is the team trying to solve?",
        "options": [
          "How to sell more smartphones.",
          "How to give more people access to a small study room.",
          "How to make application forms longer."
        ],
        "correct": 1,
        "explanation": "文章核心问题是有限空间与较多学习需求之间的冲突。"
      },
      {
        "id": "b1:core-community:02:v1:reading:2",
        "focus": "cause",
        "quote": "People who cannot use a smartphone should still have access to the service, so Mia offers to help develop a plan that includes paper bookings at the front desk.",
        "prompt": "Why does Mia include paper bookings?",
        "options": [
          "To make every booking more expensive.",
          "To remove all digital services.",
          "To allow people without smartphone access to book."
        ],
        "correct": 2,
        "explanation": "so 前给出原因：部分人无法使用智能手机，因此保留纸质预约。"
      },
      {
        "id": "b1:core-community:02:v1:reading:3",
        "focus": "inference",
        "quote": "The manager likes her idea, but asks how the centre can address the issue of people booking seats and then failing to arrive.",
        "prompt": "What is the manager worried about?",
        "options": [
          "Reserved seats might remain empty while people wait.",
          "The room will be open too early.",
          "Visitors will forget the centre’s address."
        ],
        "correct": 0,
        "explanation": "经理担忧预约者未到场，座位被占用而等待者无法使用。"
      },
      {
        "id": "b1:core-community:02:v1:reading:4",
        "focus": "purpose",
        "quote": "Everyone agrees to try the system for two weeks and discuss the results afterwards.",
        "prompt": "Why do they agree to a short trial?",
        "options": [
          "To avoid making any future decisions.",
          "To see how the booking rules work before making further changes.",
          "To close the room for two weeks."
        ],
        "correct": 1,
        "explanation": "试行后讨论结果，说明他们希望先检验方案，再决定如何调整。"
      }
    ]
  },
  "b1:core-new-start:02:v1": {
    "title": "Find the cause of a learning problem",
    "intro": "理解学习困难、解决措施与可观察的变化。",
    "questions": [
      {
        "id": "b1:core-new-start:02:v1:reading:1",
        "focus": "main-idea",
        "quote": "Her teacher helps her identify the problem.",
        "prompt": "What is the main development in this chapter?",
        "options": [
          "Lina changes her learning habits and receives help with her work schedule.",
          "Lina stops working at the hotel.",
          "Lina learns how to run a bank."
        ],
        "correct": 0,
        "explanation": "全文围绕听力练习与排班调整展开，二者共同帮助莉娜继续学习。"
      },
      {
        "id": "b1:core-new-start:02:v1:reading:2",
        "focus": "cause",
        "quote": "Lina spends plenty of time reading vocabulary lists, but she rarely practises listening to complete questions.",
        "prompt": "What does the teacher identify as an important reason for Lina’s difficulty?",
        "options": [
          "She never studies English at all.",
          "She practises individual words more than complete spoken questions.",
          "She already understands every phone call."
        ],
        "correct": 1,
        "explanation": "but 表示单词表学习与完整听力练习之间的不平衡。"
      },
      {
        "id": "b1:core-new-start:02:v1:reading:3",
        "focus": "purpose",
        "quote": "The manager agrees to adjust the schedule when possible and asks everyone to share their availability a week in advance.",
        "prompt": "Why does the manager ask staff to share their availability?",
        "options": [
          "To prevent staff from attending classes.",
          "To give everyone the same working hours.",
          "To make it easier to arrange shifts around their commitments."
        ],
        "correct": 2,
        "explanation": "提前了解空闲时间有助于安排班次，减少与晚间课程冲突。"
      },
      {
        "id": "b1:core-new-start:02:v1:reading:4",
        "focus": "inference",
        "quote": "She still makes mistakes on the phone, but she can now ask guests to repeat a question politely and confirm what they need.",
        "prompt": "What can be inferred about Lina’s progress?",
        "options": [
          "She is improving her ability to manage real conversations even though she still makes mistakes.",
          "She has already mastered all English grammar.",
          "She no longer needs any listening practice."
        ],
        "correct": 0,
        "explanation": "莉娜仍会犯错，但能够请求重复并确认需求，说明实际沟通能力有所改善。"
      }
    ]
  },
  "b2:core-community:03:v1": {
    "title": "Evaluate what the figures mean",
    "intro": "从观察结果中识别推论边界和后续决策。",
    "questions": [
      {
        "id": "b2:core-community:03:v1:reading:1",
        "focus": "thesis",
        "quote": "A full room does not necessarily mean that the centre is serving a wider range of residents.",
        "prompt": "Which claim best captures the chapter’s main concern?",
        "options": [
          "A full room proves that the centre serves everyone fairly.",
          "Occupancy figures alone are insufficient to evaluate access.",
          "All booking systems should be abandoned."
        ],
        "correct": 1,
        "explanation": "满座只描述座位使用情况；是否扩大受益人群需要其他指标。"
      },
      {
        "id": "b2:core-community:03:v1:reading:2",
        "focus": "evidence",
        "quote": "To measure the effect of the new approach, Leo proposes counting distinct visitors as well as occupied seats.",
        "prompt": "Which additional evidence would help assess the reach of the service?",
        "options": [
          "The number of unique visitors using the room.",
          "The number of chairs bought by the centre.",
          "The colour of the booking forms."
        ],
        "correct": 0,
        "explanation": "distinct visitors 可区分同一人多次使用与不同人使用。"
      },
      {
        "id": "b2:core-community:03:v1:reading:3",
        "focus": "inference",
        "quote": "The team must also account for changes in opening hours and the school holiday, which may have increased demand independently of the booking system.",
        "prompt": "Why are opening hours and holidays relevant?",
        "options": [
          "They prove the booking system failed.",
          "They are unrelated to visitor demand.",
          "They may influence demand and complicate the attribution of improvements."
        ],
        "correct": 2,
        "explanation": "开放时间和假期可能独立影响需求，因此不能简单把改善全部归因于预约系统。"
      },
      {
        "id": "b2:core-community:03:v1:reading:4",
        "focus": "implication",
        "quote": "The team agrees to collect evidence for another month before deciding whether to invest in a larger room.",
        "prompt": "Which next step is most consistent with the team’s decision?",
        "options": [
          "Expand the room immediately on the basis of occupancy alone.",
          "Monitor the revised booking rules before deciding on expansion.",
          "Stop collecting information once the room is full."
        ],
        "correct": 1,
        "explanation": "团队决定先限制长期预约并继续收集证据，再评估扩建。"
      }
    ]
  },
  "b2:core-new-start:03:v1": {
    "title": "Assess a training programme",
    "intro": "区分观察、因果解释与更可靠的评估设计。",
    "questions": [
      {
        "id": "b2:core-new-start:03:v1:reading:1",
        "focus": "thesis",
        "quote": "A comparison of complaint numbers alone cannot establish a link between the training and the improvement.",
        "prompt": "What is the main argument in this chapter?",
        "options": [
          "Training is always a waste of money.",
          "Positive results justify immediate expansion in every hotel.",
          "Promising results need stronger evidence before they can be attributed to training."
        ],
        "correct": 2,
        "explanation": "文章认可改善迹象，同时要求更强的证据才能判断培训贡献。"
      },
      {
        "id": "b2:core-new-start:03:v1:reading:2",
        "focus": "evidence",
        "quote": "The first report shows a sharp decline in complaints about telephone communication.",
        "prompt": "What does the report directly show?",
        "options": [
          "Complaints about telephone communication decreased.",
          "Training alone caused all the changes.",
          "Every employee became fluent in English."
        ],
        "correct": 0,
        "explanation": "报告直接记录投诉下降；原因和个人能力仍需额外检验。"
      },
      {
        "id": "b2:core-new-start:03:v1:reading:3",
        "focus": "inference",
        "quote": "Lina is pleased, but she points out that the hotel has also changed its booking system and hired an additional receptionist.",
        "prompt": "Why does Lina mention these changes?",
        "options": [
          "To argue that the number of guests never changes.",
          "To identify other plausible explanations for the reduction in complaints.",
          "To establish that the programme had no effect."
        ],
        "correct": 1,
        "explanation": "新预约系统和增聘员工也可能改善服务，构成可能的混杂因素。"
      },
      {
        "id": "b2:core-new-start:03:v1:reading:4",
        "focus": "implication",
        "quote": "To provide evidence of the programme’s contribution, the team proposes introducing it at different times in two similar hotels.",
        "prompt": "Which action best follows from the proposal?",
        "options": [
          "Compare outcomes in the two hotels while introducing training at different times and monitoring relevant conditions.",
          "Train everyone simultaneously and count only positive feedback.",
          "Ignore staff who find the training difficult."
        ],
        "correct": 0,
        "explanation": "错开实施时间可提供比较机会；仍需关注其他条件差异、执行情况及多种结果。"
      }
    ]
  }
};
