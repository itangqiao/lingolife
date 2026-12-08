# Vocabulary source and tag policy

Every published topic item displays a collocation/practice tag. Items with a verified CoreSense display the normalized headword, part of speech, source-list membership, exact number of matching lists and the applicable exam groups. The six pinned word-only sources are:
- Graduate: Liu Xiaoyan 2025, Tang Chi 2025, Red Book 2025.
- IELTS: 7-day high-frequency core words, Cambridge IELTS reading test-point words, Duck Circle IELTS core words 2.0.

When at least one graduate source and one IELTS source contain the same headword, show both exam labels and the cross-exam overlap label. Source-specific titles remain visible. Membership is an exact headword claim; it does not establish that a phrase, collocation or particular sense appears in the source. The lesson's contextual meaning and contrast remain independently authored.

Original scenario expressions without verified CoreSense metadata receive "theme extension" and "exam list unverified" labels. They are still taught and reviewed, but do not inflate exam-list coverage. The import pipeline pins source blob SHA and validates row and unique-word counts. Raw third-party lists remain external/local inputs; dataset licensing and attribution must be checked before redistributing any exported word data.

The six source names, group classification, tag counts and unverified-item fallback are covered by `topic-vocabulary.test.ts`.
