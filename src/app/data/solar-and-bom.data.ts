import {
  BomLineItem,
  BomModuleDefinition,
  BomModuleId,
  BomSummary,
  BuildStep,
  ClimateZoneId,
  SolarThermalBoost,
} from '../models/hvac.models';

/**
 * Rooftop evacuated-tube solar thermal array parameters.
 * Serves as Stage 2 on the cold side of the heat pump in winter:
 * solar-heated glycol raises evaporator entering temperature (+18°F to +38°F)
 * during daylight hours, lifting effective COP and reducing winter engine gas burn.
 */
export const BASE_SOLAR_HOME_SQFT = 2200;
export const SOLAR_TUBE_COUNT = 60; // 2 collectors × 30 evacuated borosilicate tubes (at 2,200 sq ft)
export const SOLAR_COLLECTOR_AREA_SQFT = 82;
export const SOLAR_HARDWARE_COST = 3850;
export const SOLAR_ANNUAL_MAINT = 45;

export interface SolarSizing {
  homeSqFt: number;
  tubeCount: number;
  apertureSqFt: number;
  tubesLineTotal: number;
  rackingLineTotal: number;
  linesLineTotal: number;
  fixedBosTotal: number;
  hardwareCost: number;
  costDelta: number;
}

const SOLAR_BASE_TUBES_COST = 1960;
const SOLAR_BASE_RACKING_COST = 520;
const SOLAR_BASE_LINES_COST = 390;
const SOLAR_FIXED_BOS_COST = 440 + 360 + 180; // Pump station + Stage-2 plate HX + differential controller

export function computeSolarSizing(homeSqFt: number): SolarSizing {
  const clampedSqFt = Math.min(4500, Math.max(1000, Math.round(homeSqFt / 100) * 100));
  const ratio = clampedSqFt / BASE_SOLAR_HOME_SQFT;
  // Scale smoothly in pairs of evacuated tubes (28–124 tubes; exact 60 tubes at 2,200 sq ft)
  const tubeCount = Math.max(28, Math.min(124, Math.round((SOLAR_TUBE_COUNT * ratio) / 2) * 2));
  const tubeScale = tubeCount / SOLAR_TUBE_COUNT;
  const apertureSqFt = Math.round(SOLAR_COLLECTOR_AREA_SQFT * tubeScale);
  const tubesLineTotal = Math.round(SOLAR_BASE_TUBES_COST * tubeScale);
  const rackingLineTotal = Math.round(SOLAR_BASE_RACKING_COST * tubeScale);
  const linesLineTotal = Math.round(SOLAR_BASE_LINES_COST * (0.65 + 0.35 * tubeScale));
  const hardwareCost = tubesLineTotal + rackingLineTotal + linesLineTotal + SOLAR_FIXED_BOS_COST;

  return {
    homeSqFt: clampedSqFt,
    tubeCount,
    apertureSqFt,
    tubesLineTotal,
    rackingLineTotal,
    linesLineTotal,
    fixedBosTotal: SOLAR_FIXED_BOS_COST,
    hardwareCost,
    costDelta: hardwareCost - SOLAR_HARDWARE_COST,
  };
}

export const FRIDGE_HARDWARE_COST = 1150;
export const FRIDGE_ANNUAL_MAINT = 25;

/** Installation, electrical permits, pressure testing & commissioning markup */
export const PRO_INSTALL_RATE = 0.18;

/**
 * Zone-calibrated winter solar irradiance multiplier reflecting average daylight
 * hours and clear-sky factor (higher in Zones 1–4, lowest in Subarctic Zone 8).
 */
const ZONE_WINTER_SOLAR_PROFILE: Record<
  ClimateZoneId,
  { gasReductionPct: number; effBoostPct: number; copLift: number; tempLiftF: number }
> = {
  1: { gasReductionPct: 26, effBoostPct: 44, copLift: 0.95, tempLiftF: 36 },
  2: { gasReductionPct: 25, effBoostPct: 42, copLift: 0.90, tempLiftF: 34 },
  3: { gasReductionPct: 24, effBoostPct: 40, copLift: 0.85, tempLiftF: 32 },
  4: { gasReductionPct: 22, effBoostPct: 37, copLift: 0.78, tempLiftF: 29 },
  5: { gasReductionPct: 20, effBoostPct: 34, copLift: 0.72, tempLiftF: 27 },
  6: { gasReductionPct: 17, effBoostPct: 28, copLift: 0.62, tempLiftF: 23 },
  7: { gasReductionPct: 14, effBoostPct: 23, copLift: 0.50, tempLiftF: 19 },
  8: { gasReductionPct: 8, effBoostPct: 13, copLift: 0.30, tempLiftF: 12 },
};

export function computeSolarThermalBoost(
  zoneId: ClimateZoneId,
  baseWinterChpCostPerTherm: number,
  homeSqFt = BASE_SOLAR_HOME_SQFT
): SolarThermalBoost {
  const profile = ZONE_WINTER_SOLAR_PROFILE[zoneId];
  const sizing = computeSolarSizing(homeSqFt);
  const savedPerTherm = Number(
    (baseWinterChpCostPerTherm * (profile.gasReductionPct / 100)).toFixed(2)
  );
  return {
    zoneId,
    gasReductionPct: profile.gasReductionPct,
    winterEffBoostPct: profile.effBoostPct,
    copLift: profile.copLift,
    evapTempLiftF: profile.tempLiftF,
    savedPerTherm,
    tubeCount: sizing.tubeCount,
    apertureSqFt: sizing.apertureSqFt,
    hardwareCost: sizing.hardwareCost,
  };
}

export const BOM_MODULES: BomModuleDefinition[] = [
  {
    id: 'core',
    code: 'CORE',
    name: 'Core Gas-Engine CHP Heat Pump & Blower',
    shortName: 'Core Platform',
    description:
      'Required base assembly: natural gas engine, belt-driven compressor & air blower, outdoor evaporator coil, coolant radiator, corrugated exhaust exchanger, and CO safety enclosure.',
    optional: false,
    tempTier: 'Outdoor air → 120°F supply ducts',
    accentClass: 'text-emerald-700 dark:text-emerald-400',
    activeBorderClass: 'border-emerald-600/70 dark:border-emerald-500/60',
  },
  {
    id: 'dhw',
    code: 'OPT-1',
    name: 'Hot Water Integrator',
    shortName: 'Hot Water Integrator',
    description:
      'Double-wall vented heat exchanger, insulated buffer storage tank, circulating pump, and 3-way thermostatic bypass valve for potable domestic hot water.',
    optional: true,
    tempTier: '120–140°F potable tank',
    accentClass: 'text-orange-700 dark:text-orange-400',
    activeBorderClass: 'border-orange-500/70 dark:border-orange-500/60',
  },
  {
    id: 'dryer',
    code: 'OPT-2',
    name: 'Clothes Dryer (Hydronic Loop)',
    shortName: 'Clothes Dryer',
    description:
      'Sealed air-to-water intake coil integrated into a standard dryer cabinet, powered by 145–155°F buffered tank water—zero exhaust-to-lint fire or CO risk.',
    optional: true,
    tempTier: '145–155°F laundry coil',
    accentClass: 'text-amber-700 dark:text-amber-400',
    activeBorderClass: 'border-amber-500/70 dark:border-amber-500/60',
  },
  {
    id: 'refrigerator',
    code: 'OPT-3',
    name: 'Refrigerator (Hybrid Heat-Recovery Loop)',
    shortName: 'Refrigerator',
    description:
      'Waste-heat-assisted absorption/hybrid cold-box condenser interface that shifts refrigerator heat into the DHW preheat loop and trims kitchen compressor electricity.',
    optional: true,
    tempTier: '34–40°F fridge · 95°F sink',
    accentClass: 'text-indigo-700 dark:text-indigo-400',
    activeBorderClass: 'border-indigo-500/70 dark:border-indigo-500/60',
  },
  {
    id: 'solar',
    code: 'OPT-4',
    name: 'Solar Heat Generator Tubes (Roof)',
    shortName: 'Roof Solar Tubes',
    description:
      'Two 30-tube evacuated borosilicate glass solar collectors on the roof acting as Stage 2 on the cold side of the heat pump during winter to boost evaporator temperature and COP.',
    optional: true,
    tempTier: '85–140°F glycol → Stage-2 evap',
    accentClass: 'text-yellow-700 dark:text-yellow-400',
    activeBorderClass: 'border-yellow-500/70 dark:border-yellow-500/60',
  },
  {
    id: 'pool',
    code: 'OPT-5',
    name: 'Swimming Pool Condenser Dump',
    shortName: 'Pool Heat Dump',
    description:
      'Marine-grade titanium shell-and-tube condenser coil, pump interlock flow switch, and 3-way diverter valve turning an outdoor pool into a high-COP summer heat sink.',
    optional: true,
    tempTier: '78–84°F pool water sink',
    accentClass: 'text-cyan-700 dark:text-cyan-400',
    activeBorderClass: 'border-cyan-600/70 dark:border-cyan-500/60',
  },
];

export const BOM_LINE_ITEMS: BomLineItem[] = [
  // ================= CORE PLATFORM =================
  {
    id: 'core-engine',
    moduleId: 'core',
    partName: 'Derated Natural Gas Engine (1.0–1.8 L Class)',
    spec: 'Liquid-cooled cast block, natural gas carb/mixer, low-RPM governor (1,500–2,000 RPM)',
    qty: 1,
    unit: 'unit',
    unitPrice: 3850,
    supplierNote: 'Industrial micro-CHP / Kubota-class block',
    required: true,
  },
  {
    id: 'core-compressor',
    moduleId: 'core',
    partName: 'Belt-Driven Scroll Compressor + Reversing Valve',
    spec: '3.5-ton open-drive R-454B/R-32 compatible compressor with magnetic clutch & 4-way valve',
    qty: 1,
    unit: 'kit',
    unitPrice: 1950,
    supplierNote: 'Commercial open-drive HVAC supply',
    required: true,
  },
  {
    id: 'core-blower',
    moduleId: 'core',
    partName: 'Shaft-Driven Air Handler Blower & Pulley Assembly',
    spec: '1,400 CFM squirrel-cage blower, variable-pitch sheaves, kevlar V-belt & tensioner',
    qty: 1,
    unit: 'kit',
    unitPrice: 820,
    supplierNote: 'Direct mechanical drive (0 W grid draw)',
    required: true,
  },
  {
    id: 'core-evap',
    moduleId: 'core',
    partName: 'Stage-1 Outdoor Evaporator / Condenser Coil',
    spec: '3.5-ton aluminum fin-tube coil, low-ambient defrost sensor, insulated copper line set (25 ft)',
    qty: 1,
    unit: 'kit',
    unitPrice: 1480,
    supplierNote: 'Standard residential split coil',
    required: true,
  },
  {
    id: 'core-radiator',
    moduleId: 'core',
    partName: 'Indoor Engine Coolant Radiator Coil',
    spec: 'Aluminum bar-plate hydronic coil sized for 185°F coolant → house supply plenum',
    qty: 1,
    unit: 'unit',
    unitPrice: 640,
    supplierNote: 'Brazed industrial heater core',
    required: true,
  },
  {
    id: 'core-exhaust',
    moduleId: 'core',
    partName: 'Corrugated Stainless Exhaust Heat Exchanger',
    spec: '316L double-sealed corrugated flue tube, condensate trap, secondary stripper shroud',
    qty: 1,
    unit: 'unit',
    unitPrice: 1120,
    supplierNote: 'Welded stainless fabrication',
    required: true,
  },
  {
    id: 'core-enclosure',
    moduleId: 'core',
    partName: 'Acoustic Enclosure & Elastomeric Vibration Mounts',
    spec: 'Powder-coated steel cabinet, 2" mass-loaded vinyl/mineral wool lining, 4 shear mounts',
    qty: 1,
    unit: 'kit',
    unitPrice: 1350,
    supplierNote: 'Target <48 dBA at 3 ft',
    required: true,
  },
  {
    id: 'core-controls',
    moduleId: 'core',
    partName: 'PLC Controller, Gas Regulator & Redundant CO Safety',
    spec: '24V controller board, dual-shutoff gas valve, 2× hardwired CO detectors, temp probes',
    qty: 1,
    unit: 'kit',
    unitPrice: 1290,
    supplierNote: 'Fail-closed interlock on flue leak/CO',
    required: true,
  },
  {
    id: 'core-ducting',
    moduleId: 'core',
    partName: 'Plenum Sheet Metal, Dampers & Flue Pipe',
    spec: 'Galvanized supply/return transitions, stainless B-vent terminal, silicone hoses & clamps',
    qty: 1,
    unit: 'lot',
    unitPrice: 1500,
    supplierNote: 'Core mechanical room tie-in',
    required: true,
  },

  // ================= OPT-1: HOT WATER INTEGRATOR =================
  {
    id: 'dhw-hx',
    moduleId: 'dhw',
    partName: 'Vented Double-Wall Heat Exchanger',
    spec: 'ASME/code-compliant double-wall plate exchanger with leak-detection port',
    qty: 1,
    unit: 'unit',
    unitPrice: 540,
    supplierNote: 'Mandatory potable water separation',
    required: false,
  },
  {
    id: 'dhw-tank',
    moduleId: 'dhw',
    partName: '65-Gal Insulated Buffer / DHW Tank',
    spec: 'Glass-lined tank with dual side coil ports, T&P relief valve & mixing valve',
    qty: 1,
    unit: 'unit',
    unitPrice: 480,
    supplierNote: 'Anti-scald tempering to 120°F outlets',
    required: false,
  },
  {
    id: 'dhw-pump',
    moduleId: 'dhw',
    partName: 'Bronze Circulator Pump & 3-Way Bypass Valve',
    spec: 'Variable-speed ECM pump + thermostatic diverter (opens >140°F tank limit)',
    qty: 1,
    unit: 'kit',
    unitPrice: 260,
    supplierNote: 'Includes isolation ball valves & gauges',
    required: false,
  },
  {
    id: 'dhw-piping',
    moduleId: 'dhw',
    partName: 'Copper/PEX-A Manifold & Pipe Insulation',
    spec: 'Type-L copper near HX, 3/4" PEX-A, 1" elastomeric foam insulation, expansion tank',
    qty: 1,
    unit: 'lot',
    unitPrice: 120,
    supplierNote: 'Potable hot water tie-in kit',
    required: false,
  },

  // ================= OPT-2: CLOTHES DRYER =================
  {
    id: 'dryer-coil',
    moduleId: 'dryer',
    partName: 'Hydronic Air-to-Water Intake Coil',
    spec: '3-row copper/aluminum finned coil rated for 160°F supply & low air pressure drop',
    qty: 1,
    unit: 'unit',
    unitPrice: 340,
    supplierNote: 'Mounts in dryer intake plenum',
    required: false,
  },
  {
    id: 'dryer-unit-mod',
    moduleId: 'dryer',
    partName: 'Dryer Drum Cabinet & Lint-Safe Duct Kit',
    spec: 'Heavy-duty electric dryer frame (element disabled), steel transition box & lint trap',
    qty: 1,
    unit: 'unit',
    unitPrice: 290,
    supplierNote: 'Zero exhaust flue near lint stream',
    required: false,
  },
  {
    id: 'dryer-pump',
    moduleId: 'dryer',
    partName: 'Dedicated Circulator Pump & Aquastat Relay',
    spec: 'Compact 120V bronze pump wired to dryer start relay + tank temp cutout',
    qty: 1,
    unit: 'kit',
    unitPrice: 195,
    supplierNote: 'Runs only during active dry cycles',
    required: false,
  },
  {
    id: 'dryer-lines',
    moduleId: 'dryer',
    partName: 'Insulated 3/4" PEX Supply/Return Run',
    spec: 'Up to 35 ft oxygen-barrier PEX, brass press fittings, air purger & check valve',
    qty: 1,
    unit: 'lot',
    unitPrice: 125,
    supplierNote: 'Connects DHW tank to laundry room',
    required: false,
  },

  // ================= OPT-3: REFRIGERATOR =================
  {
    id: 'fridge-hx',
    moduleId: 'refrigerator',
    partName: 'Hybrid Thermal-Assist Condenser Coil & Heat Bridge',
    spec: 'Micro-plate refrigerant-to-glycol heat exchanger reclaiming fridge heat into DHW preheat',
    qty: 1,
    unit: 'unit',
    unitPrice: 460,
    supplierNote: 'Dumps kitchen heat into cold-water inlet',
    required: false,
  },
  {
    id: 'fridge-module',
    moduleId: 'refrigerator',
    partName: 'High-Efficiency Absorption/Hybrid Cooling Pack',
    spec: 'Dual-mode thermal-assisted evaporator module (lowers peak electric draw ~45%)',
    qty: 1,
    unit: 'kit',
    unitPrice: 410,
    supplierNote: 'Fits 18–22 cu ft insulated cabinet',
    required: false,
  },
  {
    id: 'fridge-lines',
    moduleId: 'refrigerator',
    partName: 'Insulated 3/8" Micro-Line Set & Valve Manifold',
    spec: 'Pre-insulated twin copper/PEX loop (30 ft), bypass solenoid & flow restrictor',
    qty: 1,
    unit: 'lot',
    unitPrice: 165,
    supplierNote: 'Routed inside basement joist bay',
    required: false,
  },
  {
    id: 'fridge-ctrl',
    moduleId: 'refrigerator',
    partName: 'Dual-Setpoint Controller & Condenser Bypass',
    spec: 'NTC thermistor probes, defrost interlock & auto fallback to ambient air coil',
    qty: 1,
    unit: 'kit',
    unitPrice: 115,
    supplierNote: 'Keeps food safe during tank maintenance',
    required: false,
  },

  // ================= OPT-4: ROOFTOP SOLAR THERMAL TUBES =================
  {
    id: 'solar-tubes',
    moduleId: 'solar',
    partName: 'Evacuated-Tube Solar Thermal Collectors (30-Tube)',
    spec: 'Borosilicate twin-glass vacuum tubes with copper heat pipes & insulated header manifold',
    qty: 2,
    unit: 'array',
    unitPrice: 980,
    supplierNote: '60 total tubes · ~82 sq ft aperture',
    required: false,
  },
  {
    id: 'solar-racking',
    moduleId: 'solar',
    partName: 'Anodized Aluminum Roof Rack & Flashing Kit',
    spec: 'Tilted 35–55° winter-optimized standoff brackets, EPDM lag boots & stainless bolts',
    qty: 1,
    unit: 'kit',
    unitPrice: 520,
    supplierNote: 'Rated for 130 mph wind / snow load',
    required: false,
  },
  {
    id: 'solar-pump-station',
    moduleId: 'solar',
    partName: 'Solar Glycol Pump Station & Expansion Tank',
    spec: 'High-temp circulator, flowmeter, pressure relief (75 psi), check valve & 4.4-gal tank',
    qty: 1,
    unit: 'kit',
    unitPrice: 440,
    supplierNote: 'Pre-plumbed insulated wall station',
    required: false,
  },
  {
    id: 'solar-hx',
    moduleId: 'solar',
    partName: 'Stage-2 Cold-Side Plate Heat Exchanger',
    spec: '30-plate brazed stainless HX coupling warm solar glycol to heat pump evaporator loop',
    qty: 1,
    unit: 'unit',
    unitPrice: 360,
    supplierNote: 'Winter Stage-2 evaporator boost',
    required: false,
  },
  {
    id: 'solar-lines',
    moduleId: 'solar',
    partName: 'UV-Rated Twin Insulated Solar Line Set & Glycol',
    spec: '50 ft corrugated stainless twin tube + 5 gal non-toxic propylene glycol (-40°F rated)',
    qty: 1,
    unit: 'lot',
    unitPrice: 390,
    supplierNote: 'Freeze-proof roof-to-basement run',
    required: false,
  },
  {
    id: 'solar-ctrl',
    moduleId: 'solar',
    partName: 'Differential Solar Controller & Pt1000 Sensors',
    spec: 'Compares collector vs. cold-side temp; enables Stage 2 boost & anti-stagnation dump',
    qty: 1,
    unit: 'kit',
    unitPrice: 180,
    supplierNote: 'Prevents night reverse-cooling',
    required: false,
  },

  // ================= OPT-5: POOL HEAT DUMP =================
  {
    id: 'pool-hx',
    moduleId: 'pool',
    partName: 'Marine-Grade Titanium Shell-and-Tube Exchanger',
    spec: '200k BTU/hr titanium coil resistant to chlorine, bromine & saltwater chlorinators',
    qty: 1,
    unit: 'unit',
    unitPrice: 1680,
    supplierNote: 'Replaces outdoor air condenser in summer',
    required: false,
  },
  {
    id: 'pool-valves',
    moduleId: 'pool',
    partName: '3-Way Motorized Diverter & Bypass Valve',
    spec: 'Actuated CPVC/brass diverter opens outdoor dump if pool exceeds 86°F setpoint',
    qty: 1,
    unit: 'kit',
    unitPrice: 460,
    supplierNote: 'Prevents pool overheating in July/Aug',
    required: false,
  },
  {
    id: 'pool-interlock',
    moduleId: 'pool',
    partName: 'Paddle Flow Switch & Pool Pump Interlock Relay',
    spec: '24V flow safety relay forces pool filtration pump ON before AC heat rejection',
    qty: 1,
    unit: 'kit',
    unitPrice: 240,
    supplierNote: 'Protects compressor from no-flow trip',
    required: false,
  },
  {
    id: 'pool-piping',
    moduleId: 'pool',
    partName: '2" Schedule-80 CPVC Tie-In & Insulated Fittings',
    spec: 'Unions, check valves, winterization drain tees & chemical-resistant gaskets',
    qty: 1,
    unit: 'lot',
    unitPrice: 220,
    supplierNote: 'Allows fast autumn freeze draindown',
    required: false,
  },
];

export const MODULE_BASE_COSTS: Record<BomModuleId, number> = BOM_MODULES.reduce(
  (acc, mod) => {
    acc[mod.id] = BOM_LINE_ITEMS.filter((item) => item.moduleId === mod.id).reduce(
      (sum, item) => sum + item.qty * item.unitPrice,
      0
    );
    return acc;
  },
  {} as Record<BomModuleId, number>
);

export function getScaledBomLineItems(homeSqFt: number): BomLineItem[] {
  const sizing = computeSolarSizing(homeSqFt);
  return BOM_LINE_ITEMS.map((item) => {
    if (item.id === 'solar-tubes') {
      const arrayLabel = (sizing.tubeCount / 30).toFixed(1).replace(/\.0$/, '');
      return {
        ...item,
        qty: 1,
        unit: 'array set',
        unitPrice: sizing.tubesLineTotal,
        supplierNote: `${sizing.tubeCount} total tubes (~${arrayLabel}× 30-tube equiv.) · ~${sizing.apertureSqFt} sq ft aperture`,
      };
    }
    if (item.id === 'solar-racking') {
      return {
        ...item,
        qty: 1,
        unitPrice: sizing.rackingLineTotal,
        supplierNote: `Rated for 130 mph wind / snow load · sized for ${sizing.tubeCount} tubes`,
      };
    }
    if (item.id === 'solar-lines') {
      return {
        ...item,
        qty: 1,
        unitPrice: sizing.linesLineTotal,
        supplierNote: `Freeze-proof roof-to-basement run · ${sizing.homeSqFt.toLocaleString()} sq ft home`,
      };
    }
    return item;
  });
}

export function computeBomSummary(
  selectedModules: Record<BomModuleId, boolean>,
  includeProInstall: boolean,
  coreEngineDelta = 0,
  solarCostDelta = 0
): BomSummary {
  const coreHardwareSubtotal = Math.max(0, Math.round(MODULE_BASE_COSTS.core + coreEngineDelta));

  let optionalHardwareSubtotal = 0;
  let selectedOptionalCount = 0;
  let selectedLineItemCount = 0;

  for (const item of BOM_LINE_ITEMS) {
    const active = item.moduleId === 'core' || Boolean(selectedModules[item.moduleId]);
    if (active) selectedLineItemCount += 1;
  }

  for (const mod of BOM_MODULES) {
    if (mod.optional && selectedModules[mod.id]) {
      const modCost =
        mod.id === 'solar'
          ? Math.max(0, Math.round(MODULE_BASE_COSTS.solar + solarCostDelta))
          : MODULE_BASE_COSTS[mod.id];
      optionalHardwareSubtotal += modCost;
      selectedOptionalCount += 1;
    }
  }

  const hardwareSubtotal = coreHardwareSubtotal + optionalHardwareSubtotal;
  const installAndPermits = includeProInstall ? Math.round(hardwareSubtotal * PRO_INSTALL_RATE) : 0;
  const totalSystemCost = hardwareSubtotal + installAndPermits;

  return {
    coreHardwareSubtotal,
    optionalHardwareSubtotal,
    hardwareSubtotal,
    installAndPermits,
    totalSystemCost,
    selectedOptionalCount,
    totalOptionalCount: BOM_MODULES.filter((m) => m.optional).length,
    selectedLineItemCount,
    includeProInstall,
  };
}

export const BUILD_STEPS: BuildStep[] = [
  {
    stepNumber: 1,
    moduleId: 'core',
    title: 'Core Engine Mount, Shaft Drive & Heat Pump Loop',
    subtitle: 'Set vibration-isolated engine cabinet, belt-drive compressor, and indoor blower.',
    schematicNodeId: 'engine',
    optional: false,
    durationEst: '2 days',
    skillLevel: 'Pro Mech / HVAC',
    connections: 'Natural gas line → Engine → V-belt → Scroll Compressor + House Blower Fan',
    tools: ['Torque wrench', 'Laser pulley aligner', 'Vacuum pump & manifold gauges', 'Refrigerant flaring kit'],
    instructions: [
      'Anchor the steel acoustic enclosure on a level concrete pad using 4 elastomeric vibration mounts; leave 30" clearance on service sides.',
      'Mount the derated natural gas engine, align the open-drive scroll compressor and squirrel-cage blower pulleys with a laser straightedge, and tension the kevlar V-belt.',
      'Pipe the natural gas supply with a manual ball valve, sediment trap, pressure regulator, and dual fail-closed solenoid shutoff valve wired to the PLC.',
      'Connect the outdoor Stage-1 evaporator coil with insulated copper line set, install the 4-way reversing valve, pressure-test with dry nitrogen (350 psi), evacuate to <500 microns, and charge refrigerant.',
    ],
    safetyCheck:
      'Pressure-test gas fittings with leak solution; verify dual CO detectors inside the cabinet trip the gas shutoff relay within 3 seconds of test signal.',
  },
  {
    stepNumber: 2,
    moduleId: 'core',
    title: 'Radiator & Corrugated Exhaust Heat Recovery',
    subtitle: 'Capture ~70% engine waste heat into house supply ducts before safe outdoor venting.',
    schematicNodeId: 'exhaust',
    optional: false,
    durationEst: '1.5 days',
    skillLevel: 'Pro HVAC / Welder',
    connections: 'Engine coolant → Indoor Radiator Coil; Exhaust manifold → 316L Corrugated Flue → Outdoor vent',
    tools: ['Sheet metal brake/snips', 'High-temp silicone crimper', 'Manometer', 'Combustion / CO analyzer'],
    instructions: [
      'Plumb engine coolant supply/return hoses (50/50 glycol) through an insulated bulkhead directly to the aluminum bar-plate radiator coil inside the supply air plenum.',
      'Fabricate the sealed corrugated 316L stainless exhaust heat exchanger chamber downstream of the radiator; add a sloped stainless condensate drain with p-trap.',
      'Verify the flue-gas path is 100% gasketed and pressure-tested at positive static pressure so zero combustion gas can ever mix with conditioned house air.',
      'Run the cooled (~95–105°F) exhaust vent horizontally with 1/4" per foot slope through an insulated wall thimble to an exterior wind-rated cap.',
    ],
    safetyCheck:
      'Perform a full smoke/soap pressure test on all exhaust welds and verify <0 ppm CO leak inside the supply plenum using a calibrated meter.',
  },
  {
    stepNumber: 3,
    moduleId: 'dhw',
    title: 'Hot Water Integrator (Double-Wall DHW Loop)',
    subtitle: 'Route coolant & exhaust jacket heat into a 65-gal potable buffer tank safely.',
    schematicNodeId: 'dhw',
    optional: true,
    durationEst: '1 day',
    skillLevel: 'Licensed Plumber',
    connections: 'Coolant/exhaust loop → Double-Wall HX → 65-gal Tank → Tempering Valve → House faucets',
    tools: ['ProPress / brazing torch', 'Pipe cutter & reamer', 'Tube bender', 'Digital thermometer'],
    instructions: [
      'Place the 65-gallon insulated buffer tank within 12 ft of the CHP cabinet to minimize standby piping loss; set expansion tank and T&P relief discharge pipe.',
      'Mount the vented double-wall plate heat exchanger on the wall bracket. Connect engine-side glycol to Port A and potable tank circulation to Port B.',
      'Install the 3-way thermostatic bypass valve on the engine coolant loop set to divert excess heat to the outdoor radiator/pool whenever tank temperature reaches 140°F.',
      'Install an anti-scald mixing valve on the domestic outlet so household taps stay at a safe 120°F even if the buffer tank runs hotter for laundry.',
    ],
    safetyCheck:
      'Confirm the vented leak-detection port between the double walls is unobstructed and faces downward over a floor drain per plumbing code.',
  },
  {
    stepNumber: 4,
    moduleId: 'dryer',
    title: 'Hydronic Clothes Dryer Loop',
    subtitle: 'Replace the electric heating element with a 150°F sealed water-to-air intake coil.',
    schematicNodeId: 'dryer',
    optional: true,
    durationEst: '0.5–1 day',
    skillLevel: 'Advanced DIY / HVAC',
    connections: '145–155°F DHW Tank → Circulator Pump → Insulated 3/4" PEX → Dryer Intake Coil → Return',
    tools: ['PEX-A expander tool', 'Sheet metal shears', 'Multimeter', 'Hole saw kit'],
    instructions: [
      'Disconnect and remove/lock out the dryer’s electric resistance coil so only the drum motor and exhaust blower remain wired to the dryer timer.',
      'Mount the 3-row copper/aluminum hydronic coil inside the sealed rear steel intake box ahead of the drum so fresh room air warms to ~135–145°F cleanly.',
      'Run insulated 3/4" oxygen-barrier PEX-A supply and return lines from the upper buffer tank port to the laundry room with shutoff ball valves and an air bleeder.',
      'Wire the compact 120V bronze circulator pump through an aquastat + dryer-start relay so hot water flows only while the drum is actively tumbling.',
    ],
    safetyCheck:
      'Confirm zero engine exhaust piping enters the laundry area—only sealed hot water enters the intake coil, eliminating lint ignition and CO risks.',
  },
  {
    stepNumber: 5,
    moduleId: 'refrigerator',
    title: 'Hybrid Refrigerator Heat-Recovery Loop',
    subtitle: 'Reclaim kitchen condenser heat into DHW preheat while trimming compressor power.',
    schematicNodeId: 'refrigerator',
    optional: true,
    durationEst: '0.5 day',
    skillLevel: 'Appliance / Plumber',
    connections: 'Cold municipal inlet → Fridge Micro-Plate HX → DHW cold supply (with ambient fallback)',
    tools: ['Tube cutter', 'Insulated pipe crimper', 'Multimeter', 'Leak detector'],
    instructions: [
      'Mount the compact micro-plate heat exchanger behind the refrigerator alcove on a vibration-damped bracket with a drip tray.',
      'Route the pre-insulated twin 3/8" micro-line set through the floor/joist bay from the cold-water preheat feed leading into the DHW buffer tank.',
      'Install the bypass solenoid valve and NTC temperature probes so that if water flow stops or incoming water warms, the fridge smoothly switches back to its air condenser.',
      'Configure the dual-setpoint controller to log cabinet temperature (36–38°F) and auto-fallback to standard electric defrost if needed.',
    ],
    safetyCheck:
      'Verify food-zone alarm setpoint triggers at 42°F and ambient air coil bypass remains clear of dust or cabinet blockage.',
  },
  {
    stepNumber: 6,
    moduleId: 'solar',
    title: 'Rooftop Solar Evacuated Tubes (Stage-2 Cold Side)',
    subtitle: 'Mount 60 borosilicate tubes feeding warm glycol to boost winter heat pump COP.',
    schematicNodeId: 'solar',
    optional: true,
    durationEst: '1.5–2 days',
    skillLevel: 'Roofing + Hydronics',
    connections: 'South Roof Tubes → Insulated Twin Stainless Line → Pump Station → Stage-2 Plate HX → Heat Pump Evap',
    tools: ['Roof safety harness', 'Impact driver & sealant', 'Glycol fill/flush cart', 'Pipe insulation tape'],
    instructions: [
      'Locate rafters on the unshaded south-facing roof slope; lag-bolt flashing standoff brackets rated for local wind/snow loads and tilt racks 35–55° for low winter sun angles.',
      'Assemble both 30-tube header manifolds, slide copper heat pipes coated with thermal paste into the dry sockets, and lock evacuated borosilicate tubes into bottom clips.',
      'Drop the UV-rated twin insulated stainless line set through a sealed roof boot straight to the wall-mounted solar pump station and 4.4-gal expansion tank.',
      'Plumb the solar glycol loop through the 30-plate brazed stainless Stage-2 heat exchanger on the cold side of the heat pump evaporator, then purge and fill with -40°F propylene glycol.',
      'Wire the collector and evaporator Pt1000 probes to the differential controller: activate Stage-2 boost whenever collector temp exceeds cold-side temp by ≥12°F (stopping at night to prevent heat loss).',
    ],
    safetyCheck:
      'Cover tubes with opaque tarps while filling to avoid thermal shock or steam burns; verify 75 psi relief valve vents safely into a drain bucket.',
  },
  {
    stepNumber: 7,
    moduleId: 'pool',
    title: 'Swimming Pool Titanium Condenser Dump',
    subtitle: 'Tie house AC rejection & tank overflow into a corrosion-proof pool loop.',
    schematicNodeId: 'pool',
    optional: true,
    durationEst: '1 day',
    skillLevel: 'Pool Tech / HVAC',
    connections: 'AC Condenser + >140°F DHW Overflow → Titanium Shell HX → Pool Filter Return (interlocked)',
    tools: ['CPVC primer/cement', 'Torque wrench', 'Pipe standoffs', 'Flow gauge'],
    instructions: [
      'Cut into the pool equipment pad return line downstream of the filter and chlorinator check valve using 2" Schedule-80 CPVC unions for easy winter removal.',
      'Mount the marine-grade titanium shell-and-tube heat exchanger horizontally so water passes through the titanium shell and refrigerant/glycol stays inside the sealed coil.',
      'Install the motorized 3-way diverter valve and connect the paddle flow switch interlock relay to the CHP controller so AC condenser heat rejects to the pool only when water flows.',
      'Set the summer pool high-limit setpoint to 86°F; above that, the 3-way valve smoothly routes surplus heat back to the outdoor air condenser.',
    ],
    safetyCheck:
      'Confirm GFCI protection on all pad actuators and install winterization drain tees so zero trapped water freezes inside the titanium shell.',
  },
  {
    stepNumber: 8,
    moduleId: 'core',
    title: 'Commissioning, Balancing & First Light',
    subtitle: 'Verify belt tension, safety interlocks, thermal temperatures, and gas-to-heat ratio.',
    schematicNodeId: 'controls',
    optional: false,
    durationEst: '0.5 day',
    skillLevel: 'HVAC Engineer / Tech',
    connections: 'All active sensors → PLC Dashboard → Automatic Winter/Summer/Solar/DHW switching',
    tools: ['Infrared thermal camera', 'Anemometer', 'Combustion analyzer', 'Clamp ammeter'],
    instructions: [
      'Verify every installed module’s isolation valves are open, air purgers are bled, and expansion tanks hold specified cold-fill pressure (12–18 psi hydronic, 25–35 psi solar).',
      'Start the engine at idle RPM; confirm oil pressure, coolant rise to 180–190°F, steady blower airflow (~1,200–1,400 CFM), and zero belt slip under full compressor load.',
      'Test each safety trip sequentially: CO alarm relay, exhaust high-limit (>220°F cooled vent), tank over-temp (>155°F bypass), and pool flow-switch shutoff.',
      'Log baseline fuel meter burn rate over 1 hour alongside delivered supply-duct BTU, DHW delta-T, and (if installed) solar glycol delta-T to confirm target combined efficiency.',
    ],
    safetyCheck:
      'Complete signed checklist for CO (<0 ppm indoor), gas shutoff response, emergency red kill-switch on mechanical wall, and homeowner maintenance schedule.',
  },
];
