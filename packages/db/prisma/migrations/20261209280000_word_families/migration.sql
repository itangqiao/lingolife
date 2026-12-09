BEGIN;
CREATE TABLE "WordFamily" (
 "id" TEXT PRIMARY KEY, "root" TEXT NOT NULL, "normalized" TEXT NOT NULL UNIQUE, "label" TEXT NOT NULL, "source" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "WordFamilyMember" (
 "id" TEXT PRIMARY KEY, "familyId" TEXT NOT NULL REFERENCES "WordFamily"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "text" TEXT NOT NULL, "normalized" TEXT NOT NULL, "part" TEXT NOT NULL, "meaning" TEXT NOT NULL,
 "collocation" TEXT NOT NULL DEFAULT '', "example" TEXT NOT NULL, "source" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("familyId","normalized"),
 CHECK ("part" IN ('noun','verb','adjective','adverb')),
 CHECK ("source" IN ('project-v1','manual'))
);
CREATE INDEX "WordFamilyMember_normalized_idx" ON "WordFamilyMember"("normalized");
CREATE TABLE "WordFamilyAttempt" (
 "id" TEXT PRIMARY KEY, "memberId" TEXT NOT NULL REFERENCES "WordFamilyMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "familyId" TEXT NOT NULL, "prompt" TEXT NOT NULL, "options" TEXT[] NOT NULL, "selected" INTEGER NOT NULL,
 "answer" INTEGER NOT NULL, "correct" BOOLEAN NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK (cardinality("options") >= 3 AND "selected" >= 0 AND "selected" < cardinality("options") AND "answer" >= 0 AND "answer" < cardinality("options")),
 CHECK ("correct" = ("selected" = "answer"))
);
CREATE INDEX "WordFamilyAttempt_familyId_createdAt_idx" ON "WordFamilyAttempt"("familyId","createdAt");
CREATE INDEX "WordFamilyAttempt_memberId_createdAt_idx" ON "WordFamilyAttempt"("memberId","createdAt");
INSERT INTO "WordFamily" ("id","root","normalized","label","source") VALUES
('family-v1-develop', 'develop', 'develop', '发展与开发', 'project-v1'),
('family-v1-decide', 'decide', 'decide', '决定与决策', 'project-v1'),
('family-v1-communicate', 'communicate', 'communicate', '交流与沟通', 'project-v1'),
('family-v1-educate', 'educate', 'educate', '教育与培养', 'project-v1'),
('family-v1-employ', 'employ', 'employ', '就业与雇佣', 'project-v1'),
('family-v1-improve', 'improve', 'improve', '改善与进步', 'project-v1'),
('family-v1-respond', 'respond', 'respond', '回应与反应', 'project-v1'),
('family-v1-produce', 'produce', 'produce', '生产与产出', 'project-v1'),
('family-v1-analyse', 'analyse', 'analyse', '分析与研究（英式拼写）', 'project-v1'),
('family-v1-compete', 'compete', 'compete', '竞争与竞赛', 'project-v1');
INSERT INTO "WordFamilyMember" ("id","familyId","text","normalized","part","meaning","collocation","example","source") VALUES
('family-v1-develop-1', 'family-v1-develop', 'develop', 'develop', 'verb', '发展；开发', 'develop a strategy', 'The team plans to develop a new strategy.', 'project-v1'),
('family-v1-develop-2', 'family-v1-develop', 'development', 'development', 'noun', '发展；开发过程', 'economic development', 'The region has seen rapid economic development.', 'project-v1'),
('family-v1-develop-3', 'family-v1-develop', 'developer', 'developer', 'noun', '开发者；开发商', 'software developer', 'She works as a software developer.', 'project-v1'),
('family-v1-develop-4', 'family-v1-develop', 'developed', 'developed', 'adjective', '发达的；成熟的', 'developed economies', 'Some developed economies face an ageing population.', 'project-v1'),
('family-v1-decide-1', 'family-v1-decide', 'decide', 'decide', 'verb', '决定', 'decide to do something', 'We must decide whether to accept the offer.', 'project-v1'),
('family-v1-decide-2', 'family-v1-decide', 'decision', 'decision', 'noun', '决定；决策', 'make a decision', 'The manager made a difficult decision yesterday.', 'project-v1'),
('family-v1-decide-3', 'family-v1-decide', 'decisive', 'decisive', 'adjective', '果断的；决定性的', 'decisive action', 'The crisis required decisive action.', 'project-v1'),
('family-v1-decide-4', 'family-v1-decide', 'indecisive', 'indecisive', 'adjective', '犹豫不决的', 'indecisive about', 'He was indecisive about which course to take.', 'project-v1'),
('family-v1-communicate-1', 'family-v1-communicate', 'communicate', 'communicate', 'verb', '交流；传达', 'communicate clearly', 'Good leaders communicate clearly with their teams.', 'project-v1'),
('family-v1-communicate-2', 'family-v1-communicate', 'communication', 'communication', 'noun', '交流；沟通', 'effective communication', 'Effective communication can prevent many misunderstandings.', 'project-v1'),
('family-v1-communicate-3', 'family-v1-communicate', 'communicative', 'communicative', 'adjective', '乐于交流的；交际的', 'communicative approach', 'The teacher uses a communicative approach in class.', 'project-v1'),
('family-v1-educate-1', 'family-v1-educate', 'educate', 'educate', 'verb', '教育；培养', 'educate the public', 'The campaign aims to educate the public about recycling.', 'project-v1'),
('family-v1-educate-2', 'family-v1-educate', 'education', 'education', 'noun', '教育', 'access to education', 'Everyone should have access to education.', 'project-v1'),
('family-v1-educate-3', 'family-v1-educate', 'educational', 'educational', 'adjective', '教育性的；教育的', 'educational resources', 'The library provides free educational resources.', 'project-v1'),
('family-v1-educate-4', 'family-v1-educate', 'educator', 'educator', 'noun', '教育工作者', 'experienced educator', 'An experienced educator designed the course.', 'project-v1'),
('family-v1-employ-1', 'family-v1-employ', 'employ', 'employ', 'verb', '雇用', 'employ local workers', 'The company hopes to employ local workers.', 'project-v1'),
('family-v1-employ-2', 'family-v1-employ', 'employment', 'employment', 'noun', '就业；雇用', 'employment opportunities', 'The project created new employment opportunities.', 'project-v1'),
('family-v1-employ-3', 'family-v1-employ', 'employee', 'employee', 'noun', '雇员', 'new employee', 'Each new employee receives training.', 'project-v1'),
('family-v1-employ-4', 'family-v1-employ', 'employer', 'employer', 'noun', '雇主', 'responsible employer', 'A responsible employer provides a safe workplace.', 'project-v1'),
('family-v1-employ-5', 'family-v1-employ', 'unemployed', 'unemployed', 'adjective', '失业的', 'remain unemployed', 'Some graduates remain unemployed for several months.', 'project-v1'),
('family-v1-improve-1', 'family-v1-improve', 'improve', 'improve', 'verb', '改善；提高', 'improve performance', 'Regular feedback can improve performance.', 'project-v1'),
('family-v1-improve-2', 'family-v1-improve', 'improvement', 'improvement', 'noun', '改善；进步', 'significant improvement', 'There was a significant improvement in her results.', 'project-v1'),
('family-v1-improve-3', 'family-v1-improve', 'improved', 'improved', 'adjective', '改进的', 'improved service', 'Customers welcomed the improved service.', 'project-v1'),
('family-v1-respond-1', 'family-v1-respond', 'respond', 'respond', 'verb', '回应；作出反应', 'respond to a request', 'Please respond to the request by Friday.', 'project-v1'),
('family-v1-respond-2', 'family-v1-respond', 'response', 'response', 'noun', '回应；反应', 'immediate response', 'The emergency required an immediate response.', 'project-v1'),
('family-v1-respond-3', 'family-v1-respond', 'responsive', 'responsive', 'adjective', '反应迅速的；积极响应的', 'responsive to feedback', 'The team is responsive to feedback.', 'project-v1'),
('family-v1-produce-1', 'family-v1-produce', 'produce', 'produce', 'verb', '生产；产生', 'produce electricity', 'Solar panels produce electricity from sunlight.', 'project-v1'),
('family-v1-produce-2', 'family-v1-produce', 'production', 'production', 'noun', '生产；产量', 'increase production', 'The factory plans to increase production.', 'project-v1'),
('family-v1-produce-3', 'family-v1-produce', 'producer', 'producer', 'noun', '生产者；制片人', 'film producer', 'A film producer oversees the project.', 'project-v1'),
('family-v1-produce-4', 'family-v1-produce', 'productive', 'productive', 'adjective', '富有成效的', 'productive meeting', 'We had a productive meeting this morning.', 'project-v1'),
('family-v1-analyse-1', 'family-v1-analyse', 'analyse', 'analyse', 'verb', '分析', 'analyse data', 'Researchers analyse data before drawing conclusions.', 'project-v1'),
('family-v1-analyse-2', 'family-v1-analyse', 'analysis', 'analysis', 'noun', '分析', 'detailed analysis', 'The report includes a detailed analysis of the problem.', 'project-v1'),
('family-v1-analyse-3', 'family-v1-analyse', 'analytical', 'analytical', 'adjective', '分析性的；善于分析的', 'analytical skills', 'The job requires strong analytical skills.', 'project-v1'),
('family-v1-analyse-4', 'family-v1-analyse', 'analyst', 'analyst', 'noun', '分析师', 'financial analyst', 'A financial analyst reviewed the figures.', 'project-v1'),
('family-v1-compete-1', 'family-v1-compete', 'compete', 'compete', 'verb', '竞争；参赛', 'compete for a place', 'Students compete for a place on the team.', 'project-v1'),
('family-v1-compete-2', 'family-v1-compete', 'competition', 'competition', 'noun', '竞争；比赛', 'intense competition', 'Small businesses face intense competition.', 'project-v1'),
('family-v1-compete-3', 'family-v1-compete', 'competitive', 'competitive', 'adjective', '有竞争力的；竞争激烈的', 'competitive price', 'The shop offers a competitive price.', 'project-v1'),
('family-v1-compete-4', 'family-v1-compete', 'competitor', 'competitor', 'noun', '竞争者', 'main competitor', 'Their main competitor launched a new product.', 'project-v1');
COMMIT;
