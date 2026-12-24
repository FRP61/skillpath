import type { components } from "@/api/schema";

export type Language = NonNullable<
  components["schemas"]["AskTutor"]["language"]
>;

/** Each language by its own name, in the order of the list. */
export const languageNames: Record<Language, string> = {
  en: "English",
  uk: "Українська",
  ru: "Русский",
  es: "Español",
  de: "Deutsch",
  fr: "Français",
  pt: "Português",
  pl: "Polski",
  tr: "Türkçe",
  zh: "中文",
  hi: "हिन्दी",
  ar: "العربية",
};
export const languages = Object.keys(languageNames) as Language[];

// Only in memory: it lasts between lessons until the page is reloaded.
let chosen: Language | undefined;

export function chooseLanguage(language: Language) {
  chosen = language;
}

/** The student's choice, else the browser language, else English. */
export function currentLanguage(): Language {
  const locale = navigator.language.split("-")[0]?.toLowerCase();
  return chosen ?? languages.find((code) => code === locale) ?? "en";
}
