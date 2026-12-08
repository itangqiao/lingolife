# C1–C2 argument analysis

## Learning design

The advanced topic reader separates lexical knowledge from discourse comprehension. Four questions accompany each of the four C1/C2 public-decision readings. Each question cites an exact sentence from the passage and targets one rhetorical function:

- **Thesis:** identify the central claim and its scope.
- **Evidence:** distinguish reported observations, causal explanations and unsupported inference.
- **Concession:** recognise qualifications that strengthen a balanced argument.
- **Counterargument:** identify a challenged assumption or competing position.
- **Inference:** infer an unstated mechanism from the evidence.
- **Implication:** derive a proportionate action or consequence from the reasoning.

C1 tasks focus on policy evaluation, performance indicators, confounding factors and evidence design. C2 tasks examine institutional authority, performative measurement, dissent, consensus and revisable judgement.

## Interaction and evidence

The reader displays a verbatim evidence sentence with each question. The learner selects one of three interpretations, then receives the correct interpretation and an explanation after submission. Four collocation questions, four argument questions and the open written response remain separate.

The API withholds argument answer indices and explanations until submission. It validates the number and range of answers server-side. A separate nullable analysisAnswers, analysisCorrect and analysisTotal group is stored on TopicVocabularyAttempt; existing answers, correct and total continue to represent the four collocation questions. The course catalogue exposes the latest argument score independently.

Requests are idempotent for the same UUID and identical answers. Reusing an ID with changed lexical or argument answers is rejected. Existing attempts with null argument fields remain valid. The database migration adds nullable columns and a consistency constraint without rewriting prior learning history.

## Limits

These are editorially authored reading-comprehension tasks. They do not certify a learner's CEFR level, automatically score written production, infer vocabulary mastery, or alter FSRS schedules and mastery stars. The exact quotation is an evidence anchor, not a guarantee that the selected interpretation is the only defensible reading outside the supplied context.
