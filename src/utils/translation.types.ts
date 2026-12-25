export interface LanguageDetectionResult {
  isEnglish: boolean
  detectedLanguage: string
  confidence: number
}

export interface TranslationResult {
  translatedText: string
  originalLanguage: string
  targetLanguage: string
}
