export const professionalUrl = "https://uc1.1c.ru/ekzameny-1s/prof/";
export const specialistUrl = "https://1c.ru/spec/texts/ekz_1c_spec.htm";

// Текст задания редактируется. Ссылкой становится только известный адрес в конце инструкции.
export function examMaterialsUrl(text: string) {
  return [professionalUrl, specialistUrl].find((url) => text.trimEnd().endsWith(`\n${url}`));
}
