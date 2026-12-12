import { classifyPart, filterQuality, type PosFacet, type QualityFilter, type QualityWord } from '../../wordbooks/model/bank-overview.ts';
import { collectionPriority, hasMeaning, type VocabularyTag } from './vocabulary-tags.ts';

type Tags = ReadonlyMap<string, VocabularyTag[]>;

type MatchFilters = {
  tag: string;
  mastery: string;
  pos: PosFacet | 'all';
  query: string;
  reportSearch: boolean;
};

type DisplayFilters = {
  readiness: string;
  missingPart: boolean;
  rawPart: string;
  quality: QualityFilter;
  priority: boolean;
  alphabetic: boolean;
};

// The heading counts words with meanings before the display-only filters apply.
export function matchListWords<W extends QualityWord>(words: readonly W[], tags: Tags, filters: MatchFilters) {
  const query = filters.query.trim().toLowerCase();
  return words.filter(word => {
    if (filters.tag !== 'all') {
      const labels = tags.get(word.id);
      const matchesTag = filters.tag === 'exam:both'
        ? ['exam:雅思', 'exam:考研'].every(key => labels?.some(tag => tag.key === key))
        : labels?.some(tag => tag.key === filters.tag);
      if (!matchesTag) return false;
    }
    if (filters.mastery !== 'all' && word.mastery !== filters.mastery) return false;
    if (filters.pos !== 'all' && !classifyPart(word.part).includes(filters.pos)) return false;
    const searchable = filters.reportSearch
      ? `${word.text} ${word.meaning}`
      : `${word.text} ${word.meaning} ${word.part} ${word.phonetic}`;
    return searchable.toLowerCase().includes(query);
  });
}

export function visibleListWords<W extends QualityWord>(matching: readonly W[], tags: Tags, filters: DisplayFilters) {
  const rawPart = filters.rawPart.trim().toLowerCase();
  const rows = filterQuality(matching.filter(word =>
    (filters.readiness === 'all' || (filters.readiness === 'ready' ? hasMeaning(word) : !hasMeaning(word)))
    && (!filters.missingPart || !word.part.trim())
    && word.part.toLowerCase().includes(rawPart)
  ), filters.quality);
  const byText = (a: W, b: W) => a.text.localeCompare(b.text) || a.id.localeCompare(b.id);
  if (filters.priority) {
    return rows.sort((a, b) => collectionPriority(tags.get(b.id)) - collectionPriority(tags.get(a.id)) || byText(a, b));
  }
  return filters.alphabetic ? rows.sort(byText) : rows;
}
