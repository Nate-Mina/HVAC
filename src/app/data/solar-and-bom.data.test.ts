import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOM_LINE_ITEMS,
  BOM_MODULES,
  BUILD_STEPS,
  MODULE_BASE_COSTS,
  PRO_INSTALL_RATE,
  SOLAR_HARDWARE_COST,
  computeBomSummary,
  computeSolarSizing,
  computeSolarThermalBoost,
  getScaledBomLineItems,
} from './solar-and-bom.data';

test('solar thermal boost scales realistically across IECC climate zones', () => {
  const zone2 = computeSolarThermalBoost(2, 1.34);
  const zone5 = computeSolarThermalBoost(5, 1.34);
  const zone8 = computeSolarThermalBoost(8, 1.34);

  assert.equal(zone5.hardwareCost, SOLAR_HARDWARE_COST);
  assert.ok(zone2.gasReductionPct > zone5.gasReductionPct);
  assert.ok(zone5.gasReductionPct > zone8.gasReductionPct);
  assert.ok(zone5.evapTempLiftF > 0 && zone5.copLift > 0);
  assert.equal(zone5.savedPerTherm, Number((1.34 * (zone5.gasReductionPct / 100)).toFixed(2)));
});

test('solar roof tube cost and BOM line items scale accurately with home square footage', () => {
  const small = computeSolarSizing(1200);
  const base = computeSolarSizing(2200);
  const large = computeSolarSizing(3500);
  const xlarge = computeSolarSizing(4500);

  assert.equal(base.tubeCount, 60);
  assert.equal(base.apertureSqFt, 82);
  assert.equal(base.hardwareCost, SOLAR_HARDWARE_COST);
  assert.equal(base.costDelta, 0);

  assert.ok(small.hardwareCost < base.hardwareCost);
  assert.ok(base.hardwareCost < large.hardwareCost);
  assert.ok(large.hardwareCost < xlarge.hardwareCost);
  assert.ok(small.tubeCount < base.tubeCount && base.tubeCount < large.tubeCount);

  for (const sqFt of [1000, 1600, 2200, 2800, 3500, 4500]) {
    const sizing = computeSolarSizing(sqFt);
    const itemsSum = getScaledBomLineItems(sqFt)
      .filter((i) => i.moduleId === 'solar')
      .reduce((sum, i) => sum + i.qty * i.unitPrice, 0);
    assert.equal(itemsSum, sizing.hardwareCost);

    const summary = computeBomSummary(
      { core: true, dhw: false, dryer: false, refrigerator: false, solar: true, pool: false },
      false,
      0,
      sizing.costDelta
    );
    assert.equal(summary.optionalHardwareSubtotal, sizing.hardwareCost);
  }
});

test('module base costs equal exact sum of line items and match expected totals', () => {
  assert.equal(MODULE_BASE_COSTS.core, 14000);
  assert.equal(MODULE_BASE_COSTS.dhw, 1400);
  assert.equal(MODULE_BASE_COSTS.dryer, 950);
  assert.equal(MODULE_BASE_COSTS.refrigerator, 1150);
  assert.equal(MODULE_BASE_COSTS.solar, 3850);
  assert.equal(MODULE_BASE_COSTS.pool, 2600);

  for (const mod of BOM_MODULES) {
    const manualSum = BOM_LINE_ITEMS.filter((i) => i.moduleId === mod.id).reduce(
      (sum, i) => sum + i.qty * i.unitPrice,
      0
    );
    assert.equal(MODULE_BASE_COSTS[mod.id], manualSum);
  }
});

test('computeBomSummary accurately toggles optional checkboxes and pro install markup', () => {
  const noneSelected = computeBomSummary(
    { core: true, dhw: false, dryer: false, refrigerator: false, solar: false, pool: false },
    false
  );
  assert.equal(noneSelected.coreHardwareSubtotal, 14000);
  assert.equal(noneSelected.optionalHardwareSubtotal, 0);
  assert.equal(noneSelected.installAndPermits, 0);
  assert.equal(noneSelected.totalSystemCost, 14000);
  assert.equal(noneSelected.selectedOptionalCount, 0);

  const requestedSubset = computeBomSummary(
    { core: true, dhw: true, dryer: true, refrigerator: true, solar: true, pool: false },
    true
  );
  const expectedOpt = 1400 + 950 + 1150 + 3850;
  const expectedHw = 14000 + expectedOpt;
  const expectedInstall = Math.round(expectedHw * PRO_INSTALL_RATE);
  assert.equal(requestedSubset.optionalHardwareSubtotal, expectedOpt);
  assert.equal(requestedSubset.hardwareSubtotal, expectedHw);
  assert.equal(requestedSubset.installAndPermits, expectedInstall);
  assert.equal(requestedSubset.totalSystemCost, expectedHw + expectedInstall);
  assert.equal(requestedSubset.selectedOptionalCount, 4);
});

test('build steps cover every module in strict sequential order', () => {
  assert.equal(BUILD_STEPS.length, 8);
  BUILD_STEPS.forEach((step, idx) => {
    assert.equal(step.stepNumber, idx + 1);
    assert.ok(step.instructions.length >= 3);
    assert.ok(step.tools.length >= 3);
    assert.ok(step.safetyCheck.length > 15);
  });

  const coveredModules = new Set(BUILD_STEPS.map((s) => s.moduleId));
  for (const mod of BOM_MODULES) {
    assert.ok(coveredModules.has(mod.id), `Missing build step for module ${mod.id}`);
  }
});
