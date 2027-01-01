import assert from 'node:assert/strict';
import test from 'node:test';
import { computeMaxEfficiencyScenario } from './max-efficiency-preview.data';

test('max efficiency preview scenario computes baseline full-recovery savings accurately', () => {
  const baseline = computeMaxEfficiencyScenario('baseline');

  assert.equal(baseline.combinedEfficiencyPct, 354);
  assert.equal(baseline.peakEfficiencyPct, 364);
  assert.equal(baseline.systems.length, 4);
  assert.equal(baseline.systems[0].id, 'chp');
  assert.ok(baseline.chpAnnualCost > 0 && baseline.chpAnnualCost < 1200);
  assert.ok(baseline.savingsVsHeatPump > 1500);
  assert.ok(baseline.savingsVsFurnace > 1300);
  assert.ok(baseline.savingsVsBaseboard > 4000);
  assert.equal(baseline.tenYearMaxSavingsVsHp, baseline.savingsVsHeatPump * 10);
});

test('northeast cold peak scenario exceeds baseline savings vs electric heat pump', () => {
  const baseline = computeMaxEfficiencyScenario('baseline');
  const peak = computeMaxEfficiencyScenario('peak_northeast');

  assert.ok(peak.savingsVsHeatPump > baseline.savingsVsHeatPump);
  assert.ok(peak.pctVsHeatPump >= 50);
  assert.ok(peak.tenYearMaxSavingsVsHp > baseline.tenYearMaxSavingsVsHp);
});
