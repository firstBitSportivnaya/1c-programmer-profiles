import { professionalUrl, specialistUrl } from "../src/lib/exam-materials";

/** Одна строка на экзамен. Ключ не зависит от названия и текущей редакции. */
const skills = {
  platform: "comp-navyki-programmirovaniya-na-yazyke-1s",
  product: "comp-znanie-tipovyh-konfiguracii",
  operations: "comp-tehnologicheskii-zhurnal-i-monitoring",
};

type Exam = [key: string, subject: string, skill?: keyof typeof skills];

// https://1c.ru/prof/examred.jsp
const professional: Exam[] = [
  ["platform", "Платформа 1С:Предприятие 8", "platform"],
  ["technology", "Технологические вопросы", "operations"],
  ["bp", "1С:Бухгалтерия 8"],
  ["ut", "1С:Управление торговлей 8"],
  ["zup", "1С:Зарплата и управление персоналом 8"],
  ["erp", "1С:ERP Управление предприятием"],
];

// https://1c.ru/spec/texts/relevant_exam.htm
const specialist: Exam[] = [
  ["platform", "Платформа 1С:Предприятие 8", "platform"],
  ["ut", "Управление торговлей"],
  ["bp", "Бухгалтерская подсистема"],
  ["zup", "Расчет зарплаты и управление персоналом"],
];

const consultant: Exam[] = [
  ["erp-management", "1С:ERP · Управленческий учет"],
  ["erp-production", "1С:ERP · Управление производством и организация ремонтов"],
];

const formats = {
  prof: {
    title: "1С:Профессионал",
    level: 1,
    exams: professional,
    preparation: "Разберите темы экзамена и проверьте себя по доступным примерам вопросов.",
    url: professionalUrl,
  },
  spec: {
    title: "1С:Специалист",
    level: 2,
    exams: specialist,
    preparation: "Решите практический билет в учебной базе и проверьте результат на контрольных данных.",
    url: specialistUrl,
  },
  consultant: {
    title: "1С:Специалист-консультант",
    level: 2,
    exams: consultant,
    preparation: "Разберите билет по внедрению. Покажите на примере заказчика настройки, ход операции и результат.",
    url: specialistUrl,
  },
} as const;

export const CERTIFICATION_ASSIGNMENTS = Object.entries(formats).flatMap(([format, exam]) =>
  exam.exams.map(([key, subject, skill = "product"]) => {
    const name = `${exam.title} — ${subject}`;
    return {
      id: `asg-cert-${format}-${key}`,
      competencyId: skills[skill],
      name,
      level: exam.level,
      learnText: `Проверьте условия допуска и актуальную редакцию экзамена «${name}». ${exam.preparation} Разберите ошибки и повторите задания, которые вызвали затруднения.\n${exam.url}`,
      verifyText: `Сдайте экзамен «${name}». Предъявите руководителю сертификат или официальное подтверждение сдачи. Сверьте направление и дату. Запись, курс, пробный билет и сертификат другого экзамена не засчитываются.`,
    };
  }),
);
