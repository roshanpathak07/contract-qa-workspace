// Pure JavaScript: no AI, no database. The LLM calls this through a tool (Step 7B),
// so every cost figure in the app comes from here and never from model arithmetic.

function assertNumber(name, value, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${name} must be a number.`);
  }
  if (value < min || value > max) {
    throw new Error(`${name} must be between ${min} and ${max}.`);
  }
}

const toDollars = (cents) => cents / 100;

/**
 * Year-by-year rent with a fixed annual percentage increase.
 *
 * Year 1 monthly rent = base_monthly_cost.
 * At the start of each later year, monthly rent = previous year's monthly rent
 * x (1 + percent / 100), rounded to the nearest cent.
 * Annual rent = 12 x monthly rent.
 * All arithmetic is done in whole cents to avoid floating-point drift.
 */
export function calculateRentProjection({
  base_monthly_cost,
  annual_escalation_percent,
  years,
} = {}) {
  assertNumber('base_monthly_cost', base_monthly_cost, 0, 1e9);
  assertNumber('annual_escalation_percent', annual_escalation_percent, 0, 100);
  if (!Number.isInteger(years) || years < 1 || years > 50) {
    throw new Error('years must be a whole number from 1 to 50.');
  }

  const rate = 1 + annual_escalation_percent / 100;
  let monthlyCents = Math.round(base_monthly_cost * 100);
  let totalCents = 0;
  const rows = [];

  for (let year = 1; year <= years; year += 1) {
    if (year > 1) monthlyCents = Math.round(monthlyCents * rate);
    const annualCents = monthlyCents * 12;
    totalCents += annualCents;
    rows.push({
      year,
      monthly_rent: toDollars(monthlyCents),
      annual_rent: toDollars(annualCents),
    });
  }

  return {
    years: rows,
    total_rent: toDollars(totalCents),
    assumptions:
      `Year 1 monthly rent is ${base_monthly_cost}. At the start of each later year the monthly ` +
      `rent increases by ${annual_escalation_percent}% over the previous year's monthly rent, ` +
      `rounded to the nearest cent. Annual rent is 12 times the monthly rent. ` +
      `Taxes, fees and other charges are not included.`,
  };
}
