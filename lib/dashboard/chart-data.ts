/**
 * Static historical analytics for the revenue trend chart.
 * Monthly aggregates — created once as static seed data since
 * historical monthly tables are outside prototype scope.
 */

export interface MonthlyRevenue {
  month: string;
  invoiced: number;
  collected: number;
}

export const REVENUE_HISTORY: MonthlyRevenue[] = [
  { month: "Feb", invoiced: 42000, collected: 38000 },
  { month: "Mar", invoiced: 48000, collected: 41000 },
  { month: "Apr", invoiced: 51000, collected: 46000 },
  { month: "May", invoiced: 54000, collected: 49000 },
  { month: "Jun", invoiced: 62000, collected: 53000 },
  { month: "Jul", invoiced: 56800, collected: 40900 },
];
