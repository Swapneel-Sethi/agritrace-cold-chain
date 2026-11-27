/**
 * Scope 3 Freight & Cold-Chain Carbon Accounting Engine
 * Implements GHG Protocol Corporate Value Chain (Scope 3) Standard
 * and DEFRA 2024 Freight Emission Factors.
 */

export interface CarbonAudit {
  distanceKm: number;
  cargoWeightTonnes: number;
  transitHours: number;
  transportEmissionsKg: number;
  reeferEmissionsKg: number;
  totalEmissionsKg: number;
  emissionPerKgProduce: number; // kg CO2e per kg of food
  benchmarkPerKgProduce: number; // Indian unorganized diesel freight benchmark
  carbonSavedKg: number;
  percentLowerThanBenchmark: number;
  methodologyDetails: {
    transportFactor: string;
    reeferFactor: string;
    benchmarkFactor: string;
    formula: string;
  };
}

/**
 * Emission factors based on DEFRA 2024 / CPCB India:
 * - Rigid Diesel HCV (>17 tonne capacity, 50% laden): 0.114 kg CO2e / tonne-km
 * - Auxiliary Refrigeration Unit (Chiller/Freezer): 2.35 kg CO2e / operating hour
 * - Indian Unorganized Freight Benchmark (Uncontrolled, older fleet): 0.178 kg CO2e / tonne-km
 */
const TRANSPORT_FACTOR_KG_PER_TONNE_KM = 0.114;
const REEFER_FACTOR_KG_PER_HOUR = 2.35;
const BENCHMARK_FACTOR_KG_PER_TONNE_KM = 0.178;

export function calculateCarbonAudit(
  distanceKm: number,
  cargoWeightKg: number,
  transitHours: number,
  isReeferElectricAssisted: boolean = true
): CarbonAudit {
  const cargoWeightTonnes = cargoWeightKg / 1000;
  
  // Transport diesel combustion
  const transportEmissionsKg = distanceKm * cargoWeightTonnes * TRANSPORT_FACTOR_KG_PER_TONNE_KM;
  
  // Reefer unit emissions (efficient hybrid reefer uses 30% less than legacy generators)
  const effectiveReeferRate = isReeferElectricAssisted 
    ? REEFER_FACTOR_KG_PER_HOUR * 0.70 
    : REEFER_FACTOR_KG_PER_HOUR;
    
  const reeferEmissionsKg = transitHours * effectiveReeferRate;
  
  const totalEmissionsKg = transportEmissionsKg + reeferEmissionsKg;
  const emissionPerKgProduce = totalEmissionsKg / cargoWeightKg;
  
  // Conventional unorganized Indian logistics comparison
  const benchmarkTotal = (distanceKm * cargoWeightTonnes * BENCHMARK_FACTOR_KG_PER_TONNE_KM) + (transitHours * REEFER_FACTOR_KG_PER_HOUR * 1.2);
  const benchmarkPerKgProduce = benchmarkTotal / cargoWeightKg;
  
  const carbonSavedKg = Math.max(0, benchmarkTotal - totalEmissionsKg);
  const percentLowerThanBenchmark = Math.round(((benchmarkTotal - totalEmissionsKg) / benchmarkTotal) * 100);

  return {
    distanceKm,
    cargoWeightTonnes: parseFloat(cargoWeightTonnes.toFixed(3)),
    transitHours,
    transportEmissionsKg: parseFloat(transportEmissionsKg.toFixed(2)),
    reeferEmissionsKg: parseFloat(reeferEmissionsKg.toFixed(2)),
    totalEmissionsKg: parseFloat(totalEmissionsKg.toFixed(2)),
    emissionPerKgProduce: parseFloat(emissionPerKgProduce.toFixed(3)),
    benchmarkPerKgProduce: parseFloat(benchmarkPerKgProduce.toFixed(3)),
    carbonSavedKg: parseFloat(carbonSavedKg.toFixed(2)),
    percentLowerThanBenchmark,
    methodologyDetails: {
      transportFactor: "0.114 kg CO2e / tonne-km (DEFRA 2024 Heavy Commercial Vehicle)",
      reeferFactor: isReeferElectricAssisted ? "1.645 kg CO2e / hr (Euro-6 E-Hybrid Chiller)" : "2.35 kg CO2e / hr (Standard Diesel Aux)",
      benchmarkFactor: "0.178 kg CO2e / tonne-km (CPCB / MoEFCC Unorganized Baseline)",
      formula: "Total CO2e = (Distance × Tonnes × 0.114) + (Hours × Reefer_Rate)"
    }
  };
}
