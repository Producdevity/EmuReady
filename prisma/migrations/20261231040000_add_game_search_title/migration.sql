BEGIN;
SET LOCAL lock_timeout = '2s';

-- "Marvel's Spider-Man 2" becomes " marvels spider man 2 / marvelsspiderman2 spiderman2 man2 2 ".
-- Folds and splits like title-words.ts. Public searches have at most 200 characters.
CREATE FUNCTION "gameSearchTitle"(title TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = ''
AS $$
  SELECT ' ' || words || ' / ' || coalesce((
    SELECT string_agg(joined, ' ' ORDER BY position)
    FROM (
      SELECT position, left(string_agg(word, '') OVER (
        ORDER BY position ROWS BETWEEN CURRENT ROW AND 199 FOLLOWING
      ), 200) AS joined
      FROM unnest(string_to_array(words, ' ')) WITH ORDINALITY AS split(word, position)
    ) AS starts
  ), '') || ' '
  FROM (
    SELECT btrim(regexp_replace(normalize(regexp_replace(
      replace(replace(replace(
        translate(lower(normalize(translate(title, '™®©''’‘`´゛゜', ''), NFKD)), 'øłđς', 'oldσ'),
        'æ', 'ae'), 'œ', 'oe'), 'ß', 'ss'),
      '[\u0300-\u036f\u20d0-\u20f0\ufe00-\ufe0f]', '', 'g'), NFC),
      '[\u0001-/:-`{-¿×÷\u0375\u03f6\u0482\u05be\u05c0\u05c3\u05c6\u05f3-\u060f\u061b-\u061f'
      '\u066a-\u066d\u06d4\u06dd\u06de\u06e9\u06fd\u06fe\u0964\u0965\u0970\u0e3f\u0e4f\u0e5a\u0e5b'
      '\u2000-\u214d\u214f\u218a-\u245f\u2500-\u2775\u2794-\u2bff\u3000-\u3004\u3008-\u3020\u3030'
      '\u3037\u303d-\u303f\u30a0\u30fb\ufeff-\ufffd\U0001f000-\U0001f0ff\U0001f10d-\U0001faff]+', ' ', 'g')) AS words
  ) AS folded
$$;

ALTER TABLE "Game"
  ADD COLUMN "searchTitle" TEXT GENERATED ALWAYS AS ("gameSearchTitle"(title)) STORED;

COMMIT;
