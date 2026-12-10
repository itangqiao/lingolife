-- PostgreSQL native GIN inverted index over distinct normalized ASCII candidate words.
-- Exact word/phrase matching remains in reading-targets.ts; this is a superset filter.
-- PostgreSQL 16 UTF-8 (project CI); no extension or separate synchronization table.
CREATE FUNCTION lingolife_reading_candidate_words(body text)
RETURNS text[] LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT COALESCE(array_agg(DISTINCT token COLLATE "C"), ARRAY[]::text[])
  FROM regexp_split_to_table(
    translate(normalize(body, NFKC), 'ABCDEFGHIJKLMNOPQRSTUVWXYZİ', 'abcdefghijklmnopqrstuvwxyzi') COLLATE "C",
    '[^a-z]+'
  ) AS parts(token)
  WHERE token <> '' AND length(token) <= 100;
$$;

CREATE INDEX "ReadingDocument_candidate_words_gin"
  ON "ReadingDocument" USING GIN (lingolife_reading_candidate_words(text));
