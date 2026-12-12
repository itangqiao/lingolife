import type { TopicUnit,TopicLevel } from '../immersion/topic-vocabulary-content';
// Original connected narrative. Source-free editorial targets, independent of exam-core metrics.
export const spiralCafeUnits:TopicUnit<TopicLevel>[]=[
  {
    "id": "a1:spiral-cafe:01:v1",
    "level": "A1",
    "title": "A cup of tea for Anna",
    "zh": "第一次去咖啡馆",
    "series": {
      "title": "From a Cup of Tea to a Business Decision · 从一杯茶到商业决策",
      "episode": 1,
      "reading": [
        {
          "en": "Anna is at a café. She looks at the menu. She wants some tea. She says, “Can I order a cup of tea?” The waiter smiles.",
          "zh": "安娜在咖啡馆。她看菜单。她想喝茶。她说：“我可以点一杯茶吗？”服务员微笑。"
        },
        {
          "en": "The tea costs two pounds. Anna asks, “Can I pay in cash?” The waiter says yes. She gives him five pounds.",
          "zh": "茶两英镑。安娜问：“我可以付现金吗？”服务员说可以。她给他五英镑。"
        },
        {
          "en": "He gives Anna her change. She says, “Thank you.” Anna sits by the window. She likes this café and wants to come back.",
          "zh": "他把零钱找给安娜。她说：“谢谢。”安娜坐在窗边。她喜欢这家咖啡馆，想再来。"
        }
      ]
    },
    "items": [
      {
        "id": "spiral-order-tea",
        "phrase": "order a cup of tea",
        "meaning": "点一杯茶",
        "example": "I want to order a cup of tea.",
        "translation": "我想点一杯茶。",
        "question": "I am thirsty. I want to ____.",
        "options": [
          "buy a chair",
          "order a cup of tea",
          "read a book"
        ],
        "correct": 1,
        "explanation": "order 在点餐语境中表示点购。"
      },
      {
        "id": "spiral-pay-cash",
        "phrase": "pay in cash",
        "meaning": "支付现金",
        "example": "Can I pay in cash?",
        "translation": "我可以付现金吗？",
        "question": "I have some notes and coins. Can I ____?",
        "options": [
          "pay in cash",
          "pay on cash",
          "pay at cash"
        ],
        "correct": 0,
        "explanation": "pay in cash 是现金支付的固定表达。"
      },
      {
        "id": "spiral-change-money",
        "phrase": "her change",
        "meaning": "找给她的零钱",
        "example": "The waiter gives her change.",
        "translation": "服务员把零钱找给她。",
        "question": "She pays five pounds for a two-pound drink. The waiter gives her ____.",
        "options": [
          "her ticket",
          "her bag",
          "her change"
        ],
        "correct": 2,
        "explanation": "change 在付款语境中可表示找零；此处是名词。"
      },
      {
        "id": "spiral-come-back",
        "phrase": "come back",
        "meaning": "再来、回来",
        "example": "Please come back tomorrow.",
        "translation": "请明天再来。",
        "question": "I like this café. I want to ____ tomorrow.",
        "options": [
          "go to bed",
          "come back",
          "get up"
        ],
        "correct": 1,
        "explanation": "come back 表示回到先前去过的地方。"
      }
    ],
    "prompt": "Order a drink and ask how to pay.",
    "reference": "Can I order a cup of tea? Can I pay in cash? Thank you."
  },
  {
    "id": "a2:spiral-cafe:02:v1",
    "level": "A2",
    "title": "Anna starts a Saturday shift",
    "zh": "周六的兼职",
    "series": {
      "title": "From a Cup of Tea to a Business Decision · 从一杯茶到商业决策",
      "episode": 2,
      "reading": [
        {
          "en": "A few months later, Anna works at the same café on Saturdays. Her first job is to take an order from each customer. She writes the drinks and food on a small pad and takes it to the kitchen.",
          "zh": "几个月后，安娜每周六在同一家咖啡馆工作。她的第一项工作是为每位顾客点餐。她把饮品和食物记在小本子上，然后交给厨房。"
        },
        {
          "en": "One customer orders a sandwich but later asks for soup. Anna needs to change the order before the kitchen starts cooking. She checks the price list and tells the customer that the soup costs a little more.",
          "zh": "一位顾客点了三明治，后来改要汤。安娜需要在厨房开始烹饪前修改订单。她查看价格表，告诉顾客汤稍贵一些。"
        },
        {
          "en": "At the end of her shift, Anna helps the manager count the money. The café is busy, but some food remains unsold. The manager tells Anna that they need to reduce waste by preparing smaller amounts on quiet days. Anna writes down the idea for next week.",
          "zh": "下班时，安娜帮经理清点现金。咖啡馆很忙，但仍有食物没卖完。经理告诉安娜，他们需要在客流少的日子减少备餐量，以减少浪费。安娜记下这个想法，供下周使用。"
        }
      ]
    },
    "items": [
      {
        "id": "spiral-take-order",
        "phrase": "take an order",
        "meaning": "为顾客点餐",
        "example": "The waiter is ready to take an order.",
        "translation": "服务员准备为顾客点餐。",
        "question": "The customer is ready to choose food. The waiter can ____.",
        "options": [
          "take an order",
          "pay the rent",
          "close the menu"
        ],
        "correct": 0,
        "explanation": "take an order 指接收顾客的订单。"
      },
      {
        "id": "spiral-change-order",
        "phrase": "change the order",
        "meaning": "修改订单",
        "example": "Can I change the order before it is ready?",
        "translation": "做好之前我能修改订单吗？",
        "question": "The customer wants soup instead of salad. Please ____.",
        "options": [
          "take a seat",
          "change the order",
          "change the price"
        ],
        "correct": 1,
        "explanation": "change 在此作动词，表示修改。"
      },
      {
        "id": "spiral-price-list",
        "phrase": "price list",
        "meaning": "价格表",
        "example": "Please check the price list before paying.",
        "translation": "付款前请查看价格表。",
        "question": "To see how much each drink costs, look at the ____.",
        "options": [
          "shopping bag",
          "bus timetable",
          "price list"
        ],
        "correct": 2,
        "explanation": "price list 列出商品或服务的价格。"
      },
      {
        "id": "spiral-reduce-waste",
        "phrase": "reduce waste",
        "meaning": "减少浪费",
        "example": "We prepare smaller meals to reduce waste.",
        "translation": "我们准备分量较小的餐食以减少浪费。",
        "question": "The café buys only as much food as it needs to ____.",
        "options": [
          "reduce waste",
          "raise prices",
          "increase waste"
        ],
        "correct": 0,
        "explanation": "reduce 表示减少，waste 在此表示浪费。"
      }
    ],
    "prompt": "Explain how to help a customer change an order.",
    "reference": "I can change the order before the kitchen starts cooking. I will check the price list and tell the customer the new price."
  },
  {
    "id": "b1:spiral-cafe:03:v1",
    "level": "B1",
    "title": "A new ordering system",
    "zh": "新的点餐系统",
    "series": {
      "title": "From a Cup of Tea to a Business Decision · 从一杯茶到商业决策",
      "episode": 3,
      "reading": [
        {
          "en": "Anna has become a supervisor at the café. During busy periods, customers sometimes wait a long time while staff write down their choices. The manager suggests using a digital ordering system, but Anna wants to understand the problem before spending money. She watches how staff take orders and asks customers about their experiences.",
          "zh": "安娜已经成为咖啡馆的主管。在繁忙时段，员工记录顾客选择时，顾客有时要等很久。经理建议使用数字点餐系统，但安娜希望在花钱前了解问题。她观察员工接单，并询问顾客的体验。"
        },
        {
          "en": "Anna notices that the current process is especially slow when customers change their minds. She proposes a simple screen that allows staff to update an order without rewriting the whole list. She also asks the manager to keep a paper option for anyone who prefers it. The café agrees to run a trial for two weeks.",
          "zh": "安娜注意到顾客改变主意时，现有流程特别慢。她提出使用一个简单屏幕，让员工无需重写整张清单就能更新订单。她还请经理为偏好纸质方式的人保留该选项。咖啡馆同意试行两周。"
        },
        {
          "en": "At the end of the trial, staff report fewer mistakes, and customers spend less time waiting. However, the software has a monthly cost. Anna suggests collecting more information before making a final decision. She compares the time saved with the additional cost and checks whether the system works well during both busy and quiet periods.",
          "zh": "试行结束时，员工报告错误减少，顾客等待时间缩短。然而，软件每月都要收费。安娜建议在作出最终决定前收集更多信息。她比较节省的时间和额外成本，并检查系统在繁忙及清闲时段是否都运行良好。"
        }
      ]
    },
    "items": [
      {
        "id": "spiral-ordering-system",
        "phrase": "digital ordering system",
        "meaning": "数字点餐系统",
        "example": "The restaurant introduced a digital ordering system.",
        "translation": "餐厅引入了数字点餐系统。",
        "question": "Staff use tablets to record customer choices through a ____.",
        "options": [
          "paper receipt",
          "digital ordering system",
          "school uniform"
        ],
        "correct": 1,
        "explanation": "ordering 修饰 system，表示用于接收或处理订单的系统。"
      },
      {
        "id": "spiral-update-order",
        "phrase": "update an order",
        "meaning": "更新订单",
        "example": "Staff can update an order before it is prepared.",
        "translation": "员工可以在制作前更新订单。",
        "question": "A customer changes the number of drinks, so staff need to ____.",
        "options": [
          "open a bank account",
          "close the shop",
          "update an order"
        ],
        "correct": 2,
        "explanation": "update 表示根据新信息修改记录。"
      },
      {
        "id": "spiral-run-trial",
        "phrase": "run a trial",
        "meaning": "开展试验",
        "example": "The team wants to run a trial before buying the software.",
        "translation": "团队希望在购买软件前开展试验。",
        "question": "To find out whether the system works, we should ____.",
        "options": [
          "run a trial",
          "ignore the results",
          "cancel every order"
        ],
        "correct": 0,
        "explanation": "run a trial 表示在有限时间或范围内测试方案。"
      },
      {
        "id": "spiral-final-decision",
        "phrase": "making a final decision",
        "meaning": "作出最终决定",
        "example": "We need more information before making a final decision.",
        "translation": "在作出最终决定前，我们需要更多信息。",
        "question": "We should compare the options before ____.",
        "options": [
          "make a final decision",
          "making a final decision",
          "made a final decision"
        ],
        "correct": 1,
        "explanation": "before 后接动名词时，使用 making。"
      }
    ],
    "prompt": "Recommend how the café should test a new ordering system.",
    "reference": "The café should run a trial and check how easily staff can update an order. It should compare the time saved with the monthly cost before making a final decision."
  },
  {
    "id": "b2:spiral-cafe:04:v1",
    "level": "B2",
    "title": "Can a café measure the value of change?",
    "zh": "如何衡量经营改变的价值",
    "series": {
      "title": "From a Cup of Tea to a Business Decision · 从一杯茶到商业决策",
      "episode": 4,
      "reading": [
        {
          "en": "Following the successful trial, Anna is asked to evaluate whether the ordering system should be introduced in three other cafés. The managers expect the technology to improve efficiency, particularly during the morning rush. However, the café where the trial took place has experienced staff and a relatively simple menu. These conditions may have contributed to the favourable results, and the benefits may vary considerably across locations.",
          "zh": "试行成功后，安娜受邀评估是否应在另外三家咖啡馆引入点餐系统。经理们预计技术能够提高效率，尤其是在早高峰。然而，试点咖啡馆有经验丰富的员工和相对简单的菜单。这些条件可能促成了良好结果，不同地点的收益也可能显著不同。"
        },
        {
          "en": "To assess the impact of the system, Anna proposes measuring waiting times and order errors before and after implementation. She also wants to examine the financial implications of monthly subscription fees, staff training and equipment maintenance. Reducing the time needed to process an order may create savings, but these savings will only be meaningful if they exceed the costs associated with the change.",
          "zh": "为了评估系统影响，安娜建议衡量实施前后的等待时间和订单错误。她还希望研究月度订阅费、员工培训和设备维护的财务影响。减少处理订单所需的时间可能节省成本，但这些节省只有超过改变所带来的成本时才有意义。"
        },
        {
          "en": "Anna argues that customers should retain the freedom of choice between digital and conventional service. Some customers value a quick transaction, while others appreciate the opportunity to ask questions. She recommends a gradual rollout and a review after three months. The aim is to identify both measurable improvements and less visible consequences, such as changes in staff confidence and customer satisfaction.",
          "zh": "安娜认为，顾客应保留在数字服务和传统服务之间选择的自由。有些顾客重视快速交易，另一些则珍视提问的机会。她建议逐步推广，并在三个月后评估。目标是确定可量化的改善，以及员工信心与顾客满意度变化等不太明显的后果。"
        }
      ]
    },
    "items": [
      {
        "id": "spiral-assess-impact",
        "phrase": "assess the impact",
        "meaning": "评估影响",
        "example": "Researchers assess the impact of the intervention.",
        "translation": "研究人员评估干预措施的影响。",
        "question": "The council will collect data to ____ of the policy.",
        "options": [
          "assess the impact",
          "dismiss the results",
          "assess at the impact"
        ],
        "correct": 0,
        "explanation": "assess the impact of 表示评价某事物产生的影响。"
      },
      {
        "id": "spiral-financial-implications",
        "phrase": "financial implications",
        "meaning": "财务影响",
        "example": "The board considered the financial implications of the project.",
        "translation": "董事会考虑了项目的财务影响。",
        "question": "Subscription fees and training expenses are part of the project's ____.",
        "options": [
          "seating capacity",
          "opening hours",
          "financial implications"
        ],
        "correct": 2,
        "explanation": "implications 指某行动可能带来的后果或影响。"
      },
      {
        "id": "spiral-process-order",
        "phrase": "process an order",
        "meaning": "处理订单",
        "example": "The system can process an order in seconds.",
        "translation": "系统可以在数秒内处理订单。",
        "question": "After receiving the request, the software can ____.",
        "options": [
          "take a holiday",
          "process an order",
          "publish a menu"
        ],
        "correct": 1,
        "explanation": "process 作动词表示处理信息或请求。"
      },
      {
        "id": "spiral-freedom-choice",
        "phrase": "freedom of choice",
        "meaning": "选择自由",
        "example": "Customers should have freedom of choice.",
        "translation": "顾客应有选择自由。",
        "question": "Keeping several payment methods preserves customers’ ____.",
        "options": [
          "freedom of choice",
          "financial losses",
          "identical preferences"
        ],
        "correct": 0,
        "explanation": "freedom of choice 强调可以自主选择。"
      }
    ],
    "prompt": "Design an evaluation of the café's technology investment, considering benefits, costs and customers.",
    "reference": "We should assess the impact on waiting times and order errors, consider the financial implications, and preserve freedom of choice for customers."
  },
  {
    "id": "c1:spiral-cafe:05:v1",
    "level": "C1",
    "title": "The hidden costs of a seamless transaction",
    "zh": "便捷交易背后的隐性成本",
    "series": {
      "title": "From a Cup of Tea to a Business Decision · 从一杯茶到商业决策",
      "episode": 5,
      "reading": [
        {
          "en": "Anna’s proposal eventually becomes part of a broader review of the café chain’s business model. Senior managers are attracted by the prospect of a seamless transaction: the customer places an order, the payment is processed automatically, and the kitchen receives instructions without any intervention. Such a model promises consistency and speed, but it also rests on the assumption that customers are willing and able to navigate a standardised interface. Anna argues that this assumption deserves closer examination before the company commits substantial resources.",
          "zh": "安娜的提案最终成为咖啡连锁经营模式广泛审查的一部分。高层管理者被无缝交易的前景吸引：顾客下单、自动处理付款，厨房无需人工干预即可接收指令。这种模式有望实现一致性和速度，但也建立在顾客愿意且能够使用标准化界面的假设之上。安娜认为，在公司投入大量资源之前，这一假设值得更深入审视。"
        },
        {
          "en": "The apparent efficiency of the system may come at the expense of customers who require assistance. A transaction completed in thirty seconds is impressive if the customer understands the menu and can use the payment mechanism. Yet an abandoned order leaves little trace in the company’s performance figures. By concentrating on successful transactions, the evaluation risks overlooking the experiences of people who leave before placing an order. Anna proposes tracking unsuccessful attempts and interviewing customers whose needs are poorly reflected in the existing data.",
          "zh": "系统表面的效率可能以需要帮助的顾客利益为代价。如果顾客理解菜单且会使用支付机制，三十秒完成交易确实令人印象深刻。然而，放弃的订单几乎不会在公司的绩效数据中留下痕迹。如果只关注成功交易，评估可能忽略那些下单前就离开的人的体验。安娜建议追踪未成功的尝试，并访谈现有数据未充分反映其需求的顾客。"
        },
        {
          "en": "The resulting evidence is unlikely to yield a straightforward answer. Management must reconcile commercial objectives with the need to maintain an accessible service, and the trade-offs may differ between branches. Anna recommends that the company make an explicit distinction between improvements in operational performance and improvements in the customer experience. By acknowledging the limits of each measure, the review can inform a more flexible policy without sacrificing the benefits of technology.",
          "zh": "由此产生的证据不太可能得出简单明了的答案。管理层必须协调商业目标与维持服务可及性的需求，不同门店面临的权衡也可能不同。安娜建议公司明确区分运营绩效改善与顾客体验改善。通过承认各项指标的局限，审查可以为更灵活的政策提供依据，同时保留技术带来的收益。"
        }
      ]
    },
    "items": [
      {
        "id": "spiral-seamless-transaction",
        "phrase": "a seamless transaction",
        "meaning": "一次顺畅无缝的交易",
        "example": "The platform aims to provide a seamless transaction.",
        "translation": "平台旨在提供顺畅无缝的交易体验。",
        "question": "A payment that proceeds smoothly without interruption is ____.",
        "options": [
          "a disrupted service",
          "a seamless transaction",
          "an abandoned order"
        ],
        "correct": 1,
        "explanation": "seamless 表示不同阶段衔接自然、无明显中断。"
      },
      {
        "id": "spiral-expense-of",
        "phrase": "come at the expense of",
        "meaning": "以牺牲……为代价",
        "example": "Short-term savings may come at the expense of service quality.",
        "translation": "短期节省可能以服务质量为代价。",
        "question": "Efficiency gains should not ____ accessibility.",
        "options": [
          "come at the expense to",
          "come on the expense of",
          "come at the expense of"
        ],
        "correct": 2,
        "explanation": "come at the expense of 表示获得一项好处时牺牲另一项利益。"
      },
      {
        "id": "spiral-reconcile-objectives",
        "phrase": "reconcile commercial objectives",
        "meaning": "协调商业目标",
        "example": "The board must reconcile commercial objectives with social responsibilities.",
        "translation": "董事会必须协调商业目标与社会责任。",
        "question": "The organisation needs to ____ with its obligation to serve the public.",
        "options": [
          "reconcile commercial objectives",
          "ignore every concern",
          "abandon all evidence"
        ],
        "correct": 0,
        "explanation": "reconcile A with B 表示调和、协调存在冲突的目标或要求。"
      },
      {
        "id": "spiral-explicit-distinction",
        "phrase": "make an explicit distinction",
        "meaning": "作出明确区分",
        "example": "The report should make an explicit distinction between correlation and causation.",
        "translation": "报告应明确区分相关与因果。",
        "question": "The evaluator should ____ between a faster process and a better outcome.",
        "options": [
          "make an explicit distance",
          "make an explicit distinction",
          "draw an explicit conflict"
        ],
        "correct": 1,
        "explanation": "make a distinction between A and B 指区分两者；explicit 强调清楚表述。"
      }
    ],
    "prompt": "Write a recommendation explaining how transaction metrics may overlook excluded customers and what evidence could address the problem.",
    "reference": "Apparent efficiency may come at the expense of accessibility. The company should make an explicit distinction between completed transactions and successful customer experiences, while reconciling commercial objectives with service quality."
  },
  {
    "id": "c2:spiral-cafe:06:v1",
    "level": "C2",
    "title": "What an abandoned order cannot tell us",
    "zh": "一份未完成订单所隐藏的信息",
    "series": {
      "title": "From a Cup of Tea to a Business Decision · 从一杯茶到商业决策",
      "episode": 6,
      "reading": [
        {
          "en": "The café chain’s review culminates in a dispute over what counts as evidence of customer preference. A manager observes that the overwhelming majority of completed transactions are digital and infers that the traditional ordering process has become redundant. The inference is superficially compelling, yet it presupposes that customers who find digital ordering inaccessible continue to appear in the same dataset. Their absence may be construed as acquiescence when it is, in fact, an artefact of the selection mechanism through which the data were generated.",
          "zh": "咖啡连锁的审查最终引发一场争论：什么才算顾客偏好的证据。一名经理发现绝大多数完成的交易都是数字交易，于是推断传统点餐流程已变得多余。这一推断表面上很有说服力，却预设那些无法便捷使用数字点餐的顾客仍会出现在同一数据集中。他们的缺席可能被解读为默认接受，但实际上可能只是数据生成过程中的筛选机制所致。"
        },
        {
          "en": "Anna contends that the evidential force of the statistic is contingent on how the population of interest is defined. If the relevant population consists solely of customers who completed an order, the figures may accurately describe their behaviour. If the company wishes to infer preferences among potential customers, however, the same figures are liable to mislead. A responsible evaluation must therefore interrogate the assumptions underlying the measure, including whether changes in the composition of the customer base are attributable to the ordering system itself.",
          "zh": "安娜认为，该统计数据的证据效力取决于如何定义研究对象群体。如果相关群体仅由完成订单的顾客组成，数据可能准确描述其行为。但如果公司希望推断潜在顾客的偏好，同一数据就可能产生误导。因此，负责任的评估必须深入审视指标背后的假设，包括顾客群体构成的变化是否归因于点餐系统本身。"
        },
        {
          "en": "None of this establishes that digital ordering is intrinsically exclusionary or that the company should indefinitely retain every legacy procedure. Rather, it exposes the limits of a conclusion drawn from observations that are systematically conditioned by the very intervention under review. The board agrees to preserve alternative channels during a further trial and to qualify the claims made in its public report. By resisting the temptation to collapse distinct questions into a single measure, the company can formulate a policy whose justification remains commensurate with the evidence available.",
          "zh": "这些分析尚无法确定数字点餐本身必然具有排斥性，也无法证明公司应无限期保留所有旧流程。它揭示了从特定观察结果推导结论的局限：这些观察本身受到正在审查的干预措施的系统性影响。董事会同意在进一步试行期间保留替代渠道，并对公开报告中的主张加以限定。避免把不同的问题归结为单一指标，公司才能制定与现有证据相称、理由充分的政策。"
        }
      ]
    },
    "items": [
      {
        "id": "spiral-construed",
        "phrase": "be construed as",
        "meaning": "被解读为",
        "example": "Silence may be construed as agreement in some contexts.",
        "translation": "沉默在某些语境中可能被解读为同意。",
        "question": "Failure to respond should not automatically ____ consent.",
        "options": [
          "be construed at",
          "be construed for",
          "be construed as"
        ],
        "correct": 2,
        "explanation": "construe A as B 表示将 A 理解为 B；被动形式为 be construed as。"
      },
      {
        "id": "spiral-evidential-force",
        "phrase": "the evidential force",
        "meaning": "证据效力",
        "example": "The sample design affects the evidential force of the findings.",
        "translation": "样本设计影响研究发现的证据效力。",
        "question": "A biased sample may weaken ____ of a statistic.",
        "options": [
          "the evidential force",
          "the physical force",
          "the financial cost"
        ],
        "correct": 0,
        "explanation": "evidential force 指证据对某项论断的支持力度。"
      },
      {
        "id": "spiral-interrogate-assumptions",
        "phrase": "interrogate the assumptions",
        "meaning": "深入审视假设",
        "example": "The review must interrogate the assumptions underlying the forecast.",
        "translation": "审查必须深入审视预测背后的假设。",
        "question": "Before accepting the model, researchers should ____ on which it rests.",
        "options": [
          "suppress all criticism",
          "interrogate the assumptions",
          "confirm every prediction"
        ],
        "correct": 1,
        "explanation": "interrogate 在学术语境中可表示严格追问或审视，而非仅指讯问某人。"
      },
      {
        "id": "spiral-commensurate",
        "phrase": "commensurate with",
        "meaning": "与……相称",
        "example": "Confidence in a conclusion should be commensurate with the strength of the evidence.",
        "translation": "对结论的信心应与证据力度相称。",
        "question": "The certainty of the claim should be ____ the quality of the data.",
        "options": [
          "commensurate to",
          "commensurate at",
          "commensurate with"
        ],
        "correct": 2,
        "explanation": "commensurate with 表示程度、规模或价值与另一事物相匹配。"
      }
    ],
    "prompt": "Assess the selection problem in the café's data. Distinguish the claims the data support from those that require additional evidence, and formulate a qualified recommendation.",
    "reference": "The predominance of digital transactions among completed orders cannot establish preferences across the entire potential customer population. The board should interrogate the assumptions underlying its metric, preserve alternative channels during evaluation, and make claims commensurate with the evidence."
  }
];
