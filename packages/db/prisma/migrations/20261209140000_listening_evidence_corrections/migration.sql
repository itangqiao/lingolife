BEGIN;
-- Correct explanatory citations only; scores, questions, answer indices and attempts remain untouched.
UPDATE "StoryListeningLesson" SET "content"=jsonb_set("content",'{questions,1,evidence}',to_jsonb('Yes, but get off one stop before the library and walk for five minutes.'::text),false) WHERE "id"='a2-10:listen:v1';
UPDATE "StoryListeningLesson" SET "content"=jsonb_set("content",'{questions,1,evidence}',to_jsonb('Good. We can offer the phone activity next week if the connection is working again.'::text),false) WHERE "id"='b1-03:listen:v1';
UPDATE "StoryListeningLesson" SET "content"=jsonb_set("content",'{questions,0,evidence}',to_jsonb('I''ve already promised a friend that I''ll attend an event at the library. I could help in the morning, or I could work an extra shift on Tuesday instead.'::text),false) WHERE "id"='b1-06:listen:v1';
UPDATE "StoryListeningLesson" SET "content"=jsonb_set("content",'{questions,0,evidence}',to_jsonb('The director''s email says that several projects will be reviewed, but it doesn''t identify which activities might be affected. I understand why people are worried.'::text),false) WHERE "id"='b2-01:listen:v1';
UPDATE "StoryListeningLesson" SET "content"=jsonb_set("content",'{questions,1,evidence}',to_jsonb('I''d suggest extending the trial to another clinic while we investigate the remaining problems.'::text),false) WHERE "id"='b2-04:listen:v1';
UPDATE "StoryListeningLesson" SET "content"=jsonb_set("content",'{questions,0,evidence}',to_jsonb('However, one of them was unsure whether to answer the employment question because she had never worked before.'::text),false) WHERE "id"='b1-08:listen:v1';
UPDATE "StoryListeningLesson" SET "content"=jsonb_set("content",'{questions,1,evidence}',to_jsonb('At the next workshop, let''s ask for anonymous feedback about the instructions and review it together.'::text),false) WHERE "id"='b1-08:listen:v1';
UPDATE "StoryListeningLesson" SET "content"=jsonb_set("content",'{questions,0,evidence}',to_jsonb('The arrangements depend partly on the project, so I recommend speaking with someone who works in the team before deciding.'::text),false) WHERE "id"='b2-07:listen:v1';
COMMIT;
