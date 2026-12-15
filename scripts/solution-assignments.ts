/**
 * Задания трёх направлений инженера решений.
 * Их читают и полный seed, и добавочное обновление живой базы.
 * Уже существующую строку с тем же id обновление не переписывает.
 */
export const SOLUTION_ASSIGNMENTS = [
  {
    id: "asg-se-engineering",
    competencyId: "comp-inzhenernaya-samostoyatelnost-1s",
    name: "Доработка с проверкой сценария",
    learnText: "Как провести изменение на коде, запросе и проверке в пределах задачи.",
    verifyText: "Есть код или настройка, запрос и проверка основного сценария и исключения.",
    level: 1,
  },
  {
    id: "asg-se-systems",
    competencyId: "comp-sistemnyi-analiz-resheniya",
    name: "Описание сценария и данных",
    learnText: "Как описать сценарий пользователя и собрать примеры данных.",
    verifyText: "Описан сценарий пользователя, приведены примеры данных и названо исключение.",
    level: 1,
  },
  {
    id: "asg-se-business",
    competencyId: "comp-biznes-analiz-resheniya",
    name: "Согласование правила с владельцем процесса",
    learnText: "Как отделить настройку от смены бизнес-правила.",
    verifyText: "Владелец процесса подтвердил правило или записан его отказ.",
    level: 1,
  },
] as const;
