import type { FinancialProfile } from "@/engine/types";
import type { UserPersona } from "@/types";

/** Every persona is fictional. */
const base: Omit<FinancialProfile, "monthlyIncome" | "essentialExpenses" | "discretionaryExpenses" | "liquidSavings"> = {
  incomeType: "salary",
  incomeStability: "steady",
  lowestMonthlyIncome: null,
  debts: [],
  investmentsValue: 0,
  monthlyInvesting: 0,
  upcomingExpenses: [],
};

export const personas: UserPersona[] = [
  {
    id: "student",
    code: "Persona A",
    name: "Student",
    summary: "A small monthly allowance, with essential costs taking most of it.",
    profile: {
      ...base,
      incomeType: "allowance",
      monthlyIncome: 8000,
      essentialExpenses: 5500,
      discretionaryExpenses: 1500,
      liquidSavings: 3000,
    },
  },
  {
    id: "intern",
    code: "Persona B",
    name: "Intern",
    summary: "A stipend with an end date, and some savings already set aside.",
    profile: {
      ...base,
      incomeType: "stipend",
      incomeStability: "temporary",
      monthlyIncome: 20000,
      essentialExpenses: 12000,
      discretionaryExpenses: 3000,
      liquidSavings: 15000,
    },
  },
  {
    id: "first-job",
    code: "Persona C",
    name: "First-job employee",
    summary: "A new salary, an education loan and a trip coming up.",
    profile: {
      ...base,
      monthlyIncome: 35000,
      essentialExpenses: 20000,
      discretionaryExpenses: 5000,
      debts: [{ id: "loan", kind: "education", monthlyPayment: 4000, outstanding: 180000, annualRate: 10.5 }],
      liquidSavings: 40000,
      upcomingExpenses: [{ id: "trip", label: "Festival travel", amount: 12000, monthsAway: 4, payFrom: "savings" }],
    },
  },
  {
    id: "higher-income",
    code: "Persona D",
    name: "Higher-income beginner",
    summary: "A higher salary and a healthy balance, still new to investing.",
    profile: {
      ...base,
      monthlyIncome: 60000,
      essentialExpenses: 30000,
      discretionaryExpenses: 10000,
      liquidSavings: 100000,
    },
  },
  {
    id: "freelancer",
    code: "Persona E",
    name: "Freelance designer",
    summary: "Good months and lean months, a long way apart.",
    profile: {
      ...base,
      incomeType: "freelance",
      incomeStability: "variable",
      monthlyIncome: 45000,
      lowestMonthlyIncome: 26000,
      essentialExpenses: 22000,
      discretionaryExpenses: 6000,
      liquidSavings: 60000,
    },
  },
  {
    id: "card-balance",
    code: "Persona F",
    name: "Earner with a card balance",
    summary: "Comfortable on paper, but carrying a credit card balance.",
    profile: {
      ...base,
      monthlyIncome: 55000,
      essentialExpenses: 24000,
      discretionaryExpenses: 9000,
      debts: [{ id: "card", kind: "credit-card", monthlyPayment: 3000, outstanding: 40000, annualRate: 42 }],
      liquidSavings: 90000,
      investmentsValue: 25000,
      monthlyInvesting: 2000,
    },
  },
];

export function getPersona(id: string): UserPersona | undefined {
  return personas.find((persona) => persona.id === id);
}
