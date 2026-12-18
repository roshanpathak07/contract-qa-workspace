import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRentProjection } from '../src/services/costCalculator.js';

test('5 years at 3% escalation matches hand-calculated values', () => {
  const r = calculateRentProjection({
    base_monthly_cost: 4500,
    annual_escalation_percent: 3,
    years: 5,
  });
  assert.deepEqual(
    r.years.map((y) => y.monthly_rent),
    [4500, 4635, 4774.05, 4917.27, 5064.79]
  );
  assert.deepEqual(
    r.years.map((y) => y.annual_rent),
    [54000, 55620, 57288.6, 59007.24, 60777.48]
  );
  assert.equal(r.total_rent, 286693.32);
});

test('0% escalation is flat rent', () => {
  const r = calculateRentProjection({
    base_monthly_cost: 1000,
    annual_escalation_percent: 0,
    years: 3,
  });
  assert.equal(r.total_rent, 36000);
});

test('1 year is just 12 months of base rent', () => {
  const r = calculateRentProjection({
    base_monthly_cost: 2500.5,
    annual_escalation_percent: 4,
    years: 1,
  });
  assert.equal(r.years.length, 1);
  assert.equal(r.total_rent, 30006);
});

test('rejects invalid input with clear errors', () => {
  const ok = { base_monthly_cost: 1000, annual_escalation_percent: 3, years: 3 };
  assert.throws(() => calculateRentProjection({ ...ok, years: 0 }), /years/);
  assert.throws(() => calculateRentProjection({ ...ok, years: 2.5 }), /years/);
  assert.throws(() => calculateRentProjection({ ...ok, years: 51 }), /years/);
  assert.throws(() => calculateRentProjection({ ...ok, base_monthly_cost: -1 }), /base_monthly_cost/);
  assert.throws(() => calculateRentProjection({ ...ok, annual_escalation_percent: 150 }), /annual_escalation_percent/);
  assert.throws(() => calculateRentProjection({ ...ok, base_monthly_cost: '1000' }), /base_monthly_cost/);
  assert.throws(() => calculateRentProjection({}), /base_monthly_cost/);
});
