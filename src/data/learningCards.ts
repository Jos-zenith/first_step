export const learningCards = [
  {
    id: "surplus",
    title: "Surplus is not the same as money to invest",
    definition: "Coming expenses, a safety margin and your emergency fund claim part of what is left over.",
  },
  {
    id: "capacity",
    title: "Comfort and capacity are different",
    definition: "Comfort is how a fall would feel. Capacity is whether your finances could take it.",
  },
  {
    id: "buffer",
    title: "Emergency fund",
    definition: "Savings you can reach within days, sized against your essential monthly costs.",
  },
  {
    id: "horizon",
    title: "Time horizon",
    definition: "How soon the money for a goal might be needed.",
  },
  {
    id: "diversification",
    title: "Diversification",
    definition: "Spreading an amount so one holding does not decide the result.",
  },
] as const;

export type LearningCardId = (typeof learningCards)[number]["id"];
