BEGIN;
SET LOCAL lock_timeout = '2s';

-- "Marvel's Spider-Man" becomes " marvels spider man marvelsspiderman ".
-- Splits titles like title-search.ts splits what people type.
CREATE FUNCTION "gameSearchTitle"(title TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = ''
AS $$
  SELECT ' ' || words || ' ' || replace(words, ' ', '') || ' '
  FROM (
    SELECT btrim(regexp_replace(normalize(regexp_replace(
      replace(replace(replace(
        translate(lower(normalize(translate(title, '™®©''’‘`´', ''), NFKD)), 'øłđ', 'old'),
        'æ', 'ae'), 'œ', 'oe'), 'ß', 'ss'),
      '[\u0300-\u036f]', '', 'g'), NFC),
      '[\u0001-/:-`{-¿×÷\u2000-\u2bff\u3000-\u3004\u3008-\u3030\u30a0\u30fb]+', ' ', 'g')) AS words
  ) AS folded
$$;

ALTER TABLE "Game"
  ADD COLUMN "searchTitle" TEXT GENERATED ALWAYS AS ("gameSearchTitle"(title)) STORED;

COMMIT;
