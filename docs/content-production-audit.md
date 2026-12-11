# 内容生产与软件开发分离：源码审计（P0/P1）

基线：main ef5d9dd535943fc0fc09d324521495dfccfaf2f7。本轮为源码审计；未统计本机数据库实际存量，也未迁移其他模块的数据。

| 模块 | 已核查的实际内容源 | 后续交付方向 |
| --- | --- | --- |
| 主线故事 | StoryRevision / StoryChapter，旧 JSON 和 SQL 为预置数据 | 现有内容包导入、审核、发布，保留旧迁移 |
| 分级阅读 | reading-lab-content.ts、adaptive-reading-content.ts、core-reading-content.ts 包含固定正文及题目；reading-lab.ts 引用固定内容 | 优先复用 CMS reading/publish、ReadingDocument、StudioReadingPublication；核查固定课程和已发布材料的消费入口 |
| 主题词汇、搭配、例句 | topic-vocabulary-content.ts、core-consensus-content.ts、wider-level-content.ts、spiral-cafe-content.ts 包含固定教学条目及连续阅读 | 复用现有词库、义项、表达与练习发布流程；保留稳定课程/题目 ID，先验证学习统计关联 |
| 听力 | connected-speech-content.ts 内含固定连读例句；story-listening.ts 读取 StoryListeningLesson 及关联章节版本 | 优先核查现有训练内容编辑与导入能力；章节听力需保留 revision 关联 |
| 人生模拟 | story-life.ts 读取数据库世界状态及活动；游戏规则与内容需分别审计 | 保留规则代码，独立补齐可维护的业务内容入口 |
| 外部词库 | breadth-bootstrap.ts 复用多个独立数据导入器，按来源 hash 可恢复 | 延续来源可追踪的独立导入模式 |
| 插图 | 章节媒体引用存于版本 payload，媒体文件另行管理；CMS 已有生成与验证入口 | 分离文件备份与内容版本；核查所有新增素材是否仍需源码提交 |

## 优先级与验收边界

P0：故事导入预演、草稿与发布、迁移守卫、历史数据保护和隔离恢复验收。现有单章手动发布兼容保持不变。

P1：按真实消费者入口逐项梳理固定教材。先分级阅读，再主题词汇/练习，随后听力和媒体。每个模块需确认内容格式、稳定身份、导入幂等性、发布可见性、既有进度引用与回归测试。优先复用现有 API；若现有 CMS 无法发布到对应消费者，补齐最小缺口。不要为了迁移静态数据改变业务规则或创建第二套 CMS。旧内容在完成验证前保留。

当前迁移 guard 针对新增 SQL 的直接 INSERT/COPY，并非所有 SQL 写入的完备检测。历史迁移不变；后续若需要扩充检测范围，应依据实际遗漏加测试。
