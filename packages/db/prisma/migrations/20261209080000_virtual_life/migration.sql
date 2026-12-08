BEGIN;
CREATE TABLE "StoryLifePlace" ("id" TEXT PRIMARY KEY,"level" TEXT NOT NULL,"content" JSONB NOT NULL);
CREATE INDEX "StoryLifePlace_level_idx" ON "StoryLifePlace"("level");
CREATE TABLE "StoryLifeActivity" ("id" TEXT PRIMARY KEY,"placeId" TEXT NOT NULL REFERENCES "StoryLifePlace"("id") ON DELETE RESTRICT ON UPDATE CASCADE,"content" JSONB NOT NULL);
CREATE INDEX "StoryLifeActivity_placeId_idx" ON "StoryLifeActivity"("placeId");
CREATE TABLE "StoryLifeAction" ("id" TEXT PRIMARY KEY,"level" TEXT NOT NULL,"day" INTEGER NOT NULL CHECK ("day">=1),"activityId" TEXT NOT NULL REFERENCES "StoryLifeActivity"("id") ON DELETE RESTRICT ON UPDATE CASCADE,"snapshot" JSONB NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE("level","day","activityId"));
CREATE INDEX "StoryLifeAction_level_day_idx" ON "StoryLifeAction"("level","day");
INSERT INTO "StoryLifePlace" ("id","level","content") VALUES
('A2:home','A2','{"title":"合租住所","en":"Shared home","chapterIndex":0,"worldPlace":"home","description":"安排家务、休息和生活预算。"}'::jsonb),
('A2:cafe','A2','{"title":"咖啡馆","en":"Café","chapterIndex":1,"worldPlace":"café","description":"开始兼职并练习顾客沟通。"}'::jsonb),
('A2:library','A2','{"title":"英语学习中心","en":"Library","chapterIndex":0,"worldPlace":"library","description":"安排自习和英语练习。"}'::jsonb),
('A2:market','A2','{"title":"社区商店","en":"Market","chapterIndex":0,"worldPlace":"market","description":"购买食材，练习日常购物。"}'::jsonb),
('A2:transport','A2','{"title":"公交站","en":"Bus stop","chapterIndex":0,"worldPlace":"transport","description":"规划路线及日常出行。"}'::jsonb),
('B1:home','B1','{"title":"合租公寓","en":"Shared apartment","chapterIndex":0,"worldPlace":"home","description":"规划生活和学习。"}'::jsonb),
('B1:cafe','B1','{"title":"咖啡馆","en":"Café","chapterIndex":0,"worldPlace":"café","description":"处理工作和培训任务。"}'::jsonb),
('B1:centre','B1','{"title":"社区中心","en":"Community centre","chapterIndex":0,"worldPlace":"centre","description":"准备活动和服务资料。"}'::jsonb),
('B1:library','B1','{"title":"图书馆","en":"Library","chapterIndex":0,"worldPlace":"library","description":"练习面试和学习表达。"}'::jsonb),
('B1:market','B1','{"title":"社区商店","en":"Market","chapterIndex":0,"worldPlace":"market","description":"安排一周生活开销。"}'::jsonb),
('B2:home','B2','{"title":"城市公寓","en":"Apartment","chapterIndex":0,"worldPlace":"home","description":"平衡工作、学习与休息。"}'::jsonb),
('B2:office','B2','{"title":"科技公司","en":"Office","chapterIndex":0,"worldPlace":"office","description":"参与项目、分析资料和沟通。"}'::jsonb),
('B2:library','B2','{"title":"专业学习中心","en":"Library","chapterIndex":0,"worldPlace":"library","description":"发展专业技能。"}'::jsonb),
('B2:market','B2','{"title":"城市商店","en":"Market","chapterIndex":0,"worldPlace":"market","description":"管理个人生活开支。"}'::jsonb),
('B2:career','B2','{"title":"职业交流中心","en":"Career centre","chapterIndex":5,"worldPlace":"office","description":"了解职业机会并准备交流。"}'::jsonb);
INSERT INTO "StoryLifeActivity" ("id","placeId","content") VALUES
('A2:rest','A2:home','{"title":"休息","en":"Take some time to rest.","slots":1,"cash":0,"kind":"rest","outcome":"休息一段时间，留出个人空间。"}'::jsonb),
('A2:housework','A2:home','{"title":"整理住所","en":"Clean the kitchen and tidy the room.","slots":1,"cash":0,"kind":"home","outcome":"完成日常家务。"}'::jsonb),
('A2:budget','A2:home','{"title":"规划预算","en":"Plan your spending for the day.","slots":1,"cash":0,"kind":"budget","outcome":"查看并规划虚拟账目。"}'::jsonb),
('A2:study','A2:library','{"title":"自习","en":"Spend time studying English.","slots":2,"cash":0,"kind":"study","outcome":"安排英语自习时段。"}'::jsonb),
('A2:groceries','A2:market','{"title":"采购食材","en":"Buy groceries for your meals.","slots":1,"cash":-18,"kind":"expense","outcome":"购买食材。"}'::jsonb),
('A2:shift','A2:cafe','{"title":"咖啡馆兼职","en":"Work a shift at the café.","slots":3,"cash":65,"kind":"work","outcome":"完成一次模拟兼职班次。"}'::jsonb),
('A2:coffee','A2:cafe','{"title":"买杯咖啡","en":"Order a cup of coffee.","slots":1,"cash":-5,"kind":"expense","outcome":"在咖啡馆消费。"}'::jsonb),
('A2:bus','A2:transport','{"title":"公交出行","en":"Take the bus and check the route.","slots":1,"cash":-4,"kind":"expense","outcome":"完成一次模拟公交出行。"}'::jsonb),
('B1:rest','B1:home','{"title":"休息","en":"Take some time to rest.","slots":1,"cash":0,"kind":"rest","outcome":"休息一段时间，留出个人空间。"}'::jsonb),
('B1:housework','B1:home','{"title":"整理住所","en":"Clean the kitchen and tidy the room.","slots":1,"cash":0,"kind":"home","outcome":"完成日常家务。"}'::jsonb),
('B1:budget','B1:home','{"title":"规划预算","en":"Plan your spending for the day.","slots":1,"cash":0,"kind":"budget","outcome":"查看并规划虚拟账目。"}'::jsonb),
('B1:study','B1:library','{"title":"自习","en":"Spend time studying English.","slots":2,"cash":0,"kind":"study","outcome":"安排英语自习时段。"}'::jsonb),
('B1:groceries','B1:market','{"title":"采购食材","en":"Buy groceries for your meals.","slots":1,"cash":-18,"kind":"expense","outcome":"购买食材。"}'::jsonb),
('B1:shift','B1:cafe','{"title":"咖啡馆工作","en":"Work a café shift.","slots":3,"cash":85,"kind":"work","outcome":"完成一次模拟工作班次。"}'::jsonb),
('B1:volunteer','B1:centre','{"title":"社区服务","en":"Help prepare a community session.","slots":2,"cash":0,"kind":"community","outcome":"参与一次社区服务。"}'::jsonb),
('B1:interview','B1:library','{"title":"面试准备","en":"Prepare for an interview.","slots":1,"cash":0,"kind":"study","outcome":"安排面试准备。"}'::jsonb),
('B2:rest','B2:home','{"title":"休息","en":"Take some time to rest.","slots":1,"cash":0,"kind":"rest","outcome":"休息一段时间，留出个人空间。"}'::jsonb),
('B2:housework','B2:home','{"title":"整理住所","en":"Clean the kitchen and tidy the room.","slots":1,"cash":0,"kind":"home","outcome":"完成日常家务。"}'::jsonb),
('B2:budget','B2:home','{"title":"规划预算","en":"Plan your spending for the day.","slots":1,"cash":0,"kind":"budget","outcome":"查看并规划虚拟账目。"}'::jsonb),
('B2:study','B2:library','{"title":"自习","en":"Spend time studying English.","slots":2,"cash":0,"kind":"study","outcome":"安排英语自习时段。"}'::jsonb),
('B2:groceries','B2:market','{"title":"采购食材","en":"Buy groceries for your meals.","slots":1,"cash":-18,"kind":"expense","outcome":"购买食材。"}'::jsonb),
('B2:shift','B2:office','{"title":"项目工作","en":"Complete a scheduled project shift.","slots":3,"cash":140,"kind":"work","outcome":"完成一次模拟项目工作。"}'::jsonb),
('B2:meeting','B2:office','{"title":"项目会议","en":"Prepare for a project meeting.","slots":1,"cash":0,"kind":"work","outcome":"安排项目沟通。"}'::jsonb),
('B2:consult','B2:career','{"title":"职业探索","en":"Research a potential career opportunity.","slots":2,"cash":0,"kind":"study","outcome":"了解职位及发展机会。"}'::jsonb);
COMMIT;
