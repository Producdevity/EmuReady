import { normalizeString } from '@/utils/text'

/** findGamesForIgdb.sql has the same signs. The plus and all numerals stay: N+ and N++ are two games. */
const SIGNS =
  /[\u0300-\u036f -*,-/:-`{-±´-¸»¿×÷\u2000-\u206f\u20a0-\u214f\u2190-\u245f\u2500-\u2775\u2794-\u2bff\u3000-\u3004\u3008-\u3020\u3030]+/g

export function gameTitleKey(title: string): string {
  return normalizeString(title).replace(SIGNS, '')
}
