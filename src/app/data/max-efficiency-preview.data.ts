import { ClimateZoneId } from '../models/hvac.models';
import {
  BASE_HOME_SQ_FT,
  EIA_RATE_PRESETS,
  IECC_ZONE_MAP,
} from './climate-and-rates.data';
import { computeSolarThermalBoost } from './solar-and-bom.data';

const REF_GAS_RATE = 1.88;
const REF_ELECTRIC_RATE = 0.224;

export type PreviewScenarioId = 'baseline' | 'peak_northeast';

export interface MaxEfficiencySystemRow {
  id: 'chp' | 'furnace' | 'heatpump' | 'baseboard';
  name: string;
  sublabel: string;
  efficiencyLabel: string;
  annualFuelCost: number;
  annualSavingsVsChp: number;
  savingsPctVsChp: number;
  tenYearFuelSavings: number;
  barWidthPct: number;
  highlight: boolean;
}

export interface MaxEfficiencyScenario {
  id: PreviewScenarioId;
  tabLabel: string;
  contextLine: string;
  combinedEfficiencyPct: number;
  peakEfficiencyPct: number;
  chpAnnualCost: number;
  savingsVsHeatPump: number;
  pctVsHeatPump: number;
  savingsVsFurnace: number;
  pctVsFurnace: number;
  savingsVsBaseboard: number;
  pctVsBaseboard: number;
  tenYearMaxSavingsVsHp: number;
  systems: MaxEfficiencySystemRow[];
}

export function computeMaxEfficiencyScenario(
  scenarioId: PreviewScenarioId
): MaxEfficiencyScenario {
  const isPeak = scenarioId === 'peak_northeast';
  const zoneId: ClimateZoneId = isPeak ? 6 : 5;
  const zone = IECC_ZONE_MAP[zoneId];
  const preset =
    EIA_RATE_PRESETS.find((p) => p.id === (isPeak ? 'northeast' : 'baseline')) ??
    EIA_RATE_PRESETS[0];

  const winterLoad = zone.defaultWinterTherms;
  const summerLoad = zone.defaultSummerTherms;
  const gFactor = preset.gasRate / REF_GAS_RATE;
  const eFactor = preset.electricRate / REF_ELECTRIC_RATE;

  const solarBoost = computeSolarThermalBoost(zoneId, 1.34 * gFactor, BASE_HOME_SQ_FT);
  const peakSolarZone1 = computeSolarThermalBoost(1, 1.34 * gFactor, BASE_HOME_SQ_FT);

  // Full recovery suite: Core (150) + DHW (+25) + Pool (+120) + Dryer (+18) + Fridge (+7) + Roof Solar
  const combinedEfficiencyPct = 150 + 25 + 120 + 18 + 7 + solarBoost.winterEffBoostPct;
  const peakEfficiencyPct = 150 + 25 + 120 + 18 + 7 + peakSolarZone1.winterEffBoostPct;

  const solarMult = 1 - solarBoost.gasReductionPct / 100;

  // Matched household services: Space Heat/Cool + DHW + Pool + Dryer + Fridge
  const separateWinter = (0.25 + 0.05) * eFactor * winterLoad;
  const separateSummer =
    (1.16 * gFactor + 1.24 * gFactor + 0.42 * eFactor + 0.09 * eFactor) * summerLoad;

  const chpWinter = Math.max(0, 1.34 * solarMult * gFactor - 0.06 * eFactor) * winterLoad;
  const chpSummer = Math.max(0, 1.52 * gFactor - 0.07 * eFactor) * summerLoad;
  const chpCost = Math.round(chpWinter + chpSummer);

  const furnaceCost = Math.round(
    (1187 / 600) * gFactor * winterLoad +
      (6.565 / 3.3) * eFactor * summerLoad +
      separateWinter +
      separateSummer
  );

  const heatpumpCost = Math.round(
    (1576 / 600) * eFactor * winterLoad +
      (6.565 / 4.2) * eFactor * summerLoad +
      separateWinter +
      separateSummer
  );

  const baseboardCost = Math.round(
    (3939 / 600) * eFactor * winterLoad +
      (6.565 / 2.4) * eFactor * summerLoad +
      separateWinter +
      separateSummer
  );

  const maxCost = Math.max(1, baseboardCost);

  const buildCompetitor = (
    id: 'furnace' | 'heatpump' | 'baseboard',
    name: string,
    sublabel: string,
    efficiencyLabel: string,
    annualFuelCost: number
  ): MaxEfficiencySystemRow => {
    const annualSavingsVsChp = Math.max(0, annualFuelCost - chpCost);
    const savingsPctVsChp = Math.round((annualSavingsVsChp / Math.max(1, annualFuelCost)) * 100);
    return {
      id,
      name,
      sublabel,
      efficiencyLabel,
      annualFuelCost,
      annualSavingsVsChp,
      savingsPctVsChp,
      tenYearFuelSavings: annualSavingsVsChp * 10,
      barWidthPct: Math.max(10, Math.round((annualFuelCost / maxCost) * 100)),
      highlight: false,
    };
  };

  const chpRow: MaxEfficiencySystemRow = {
    id: 'chp',
    name: 'Gas-Engine CHP (Full Recovery Suite)',
    sublabel: 'Heating, AC, DHW, Pool, Dryer, Fridge + Stage-2 Roof Solar',
    efficiencyLabel: `~${combinedEfficiencyPct}% combined`,
    annualFuelCost: chpCost,
    annualSavingsVsChp: 0,
    savingsPctVsChp: 0,
    tenYearFuelSavings: 0,
    barWidthPct: Math.max(10, Math.round((chpCost / maxCost) * 100)),
    highlight: true,
  };

  const furnaceRow = buildCompetitor(
    'furnace',
    '95% Gas Furnace + SEER2 15 AC',
    'Plus separate DHW, pool heater & electric dryer',
    '95% AFUE / 330% AC',
    furnaceCost
  );

  const hpRow = buildCompetitor(
    'heatpump',
    'Cold-Climate Electric Heat Pump + AC',
    'SEER2 20 AC + separate DHW, pool heater & dryer',
    '250% heat / 420% AC',
    heatpumpCost
  );

  const baseboardRow = buildCompetitor(
    'baseboard',
    'Electric Resistance + Window AC',
    'Plus separate DHW, pool heater & electric dryer',
    '100% heat / 240% AC',
    baseboardCost
  );

  return {
    id: scenarioId,
    tabLabel: isPeak ? 'Northeast Cold Peak' : 'US Baseline (2,200 sq ft)',
    contextLine: `${BASE_HOME_SQ_FT.toLocaleString()} sq ft · IECC ${zone.shortLabel} (${zone.name}) · ${winterLoad} winter / ${summerLoad} summer thm · $${preset.gasRate.toFixed(2)}/thm & $${preset.electricRate.toFixed(3)}/kWh`,
    combinedEfficiencyPct,
    peakEfficiencyPct,
    chpAnnualCost: chpCost,
    savingsVsHeatPump: hpRow.annualSavingsVsChp,
    pctVsHeatPump: hpRow.savingsPctVsChp,
    savingsVsFurnace: furnaceRow.annualSavingsVsChp,
    pctVsFurnace: furnaceRow.savingsPctVsChp,
    savingsVsBaseboard: baseboardRow.annualSavingsVsChp,
    pctVsBaseboard: baseboardRow.savingsPctVsChp,
    tenYearMaxSavingsVsHp: hpRow.tenYearFuelSavings,
    systems: [chpRow, furnaceRow, hpRow, baseboardRow],
  };
}
