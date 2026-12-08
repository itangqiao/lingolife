BEGIN;
ALTER TABLE "LexemeSense" ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "Word" ADD COLUMN "lexemeKey" TEXT;
-- Unicode normalization matches the shared dictionary's NFKC spelling key.
WITH normalized AS (
 SELECT DISTINCT ON (key) key, "text" FROM (
  SELECT btrim(regexp_replace(lower(replace(replace(normalize("text", NFKC), '’', ''''), '‘', '''')), '[[:space:]]+', ' ', 'g')) AS key, "text" FROM "Word"
 ) AS source WHERE key <> '' ORDER BY key, "text"
)
INSERT INTO "Lexeme" ("normalized","text","forms")
SELECT key,"text",ARRAY[]::TEXT[] FROM normalized ON CONFLICT ("normalized") DO NOTHING;
UPDATE "Word" w SET "lexemeKey"=l."normalized" FROM "Lexeme" l
WHERE l."normalized"=btrim(regexp_replace(lower(replace(replace(normalize(w."text", NFKC), '’', ''''), '‘', '''')), '[[:space:]]+', ' ', 'g'));
ALTER TABLE "Word" ADD CONSTRAINT "Word_lexemeKey_fkey" FOREIGN KEY ("lexemeKey") REFERENCES "Lexeme"("normalized") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Word_lexemeKey_idx" ON "Word"("lexemeKey");
COMMIT;
