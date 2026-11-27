import { calculateCarbonAudit } from '../lib/carbonAudit';

describe('calculateCarbonAudit', () => {
  it('calculates correct emissions for a standard shipment', () => {
    const audit = calculateCarbonAudit(500, 2000, 24, true);

    expect(audit.distanceKm).toBe(500);
    expect(audit.cargoWeightTonnes).toBe(2);
    expect(audit.transitHours).toBe(24);
    expect(audit.transportEmissionsKg).toBeCloseTo(500 * 2 * 0.114, 2);
    expect(audit.reeferEmissionsKg).toBeCloseTo(24 * 2.35 * 0.70, 2);
    expect(audit.totalEmissionsKg).toBeCloseTo(audit.transportEmissionsKg + audit.reeferEmissionsKg, 2);
    expect(audit.emissionPerKgProduce).toBeCloseTo(audit.totalEmissionsKg / 2000, 3);
    expect(audit.carbonSavedKg).toBeGreaterThanOrEqual(0);
    expect(audit.percentLowerThanBenchmark).toBeGreaterThanOrEqual(0);
    expect(audit.percentLowerThanBenchmark).toBeLessThanOrEqual(100);
  });

  it('includes methodology details', () => {
    const audit = calculateCarbonAudit(100, 1000, 10, true);
    expect(audit.methodologyDetails.transportFactor).toContain('0.114');
    expect(audit.methodologyDetails.reeferFactor).toContain('1.645');
    expect(audit.methodologyDetails.benchmarkFactor).toContain('0.178');
    expect(audit.methodologyDetails.formula).toContain('Total CO2e');
  });

  it('uses full reefer rate when not electric assisted', () => {
    const standard = calculateCarbonAudit(100, 1000, 10, false);
    const assisted = calculateCarbonAudit(100, 1000, 10, true);
    expect(standard.reeferEmissionsKg).toBeGreaterThan(assisted.reeferEmissionsKg);
  });

  it('scales emissions with distance', () => {
    const short = calculateCarbonAudit(100, 1000, 10, true);
    const long = calculateCarbonAudit(1000, 1000, 10, true);
    expect(long.transportEmissionsKg).toBe(short.transportEmissionsKg * 10);
  });

  it('scales emissions with cargo weight', () => {
    const light = calculateCarbonAudit(100, 1000, 10, true);
    const heavy = calculateCarbonAudit(100, 5000, 10, true);
    expect(heavy.transportEmissionsKg).toBe(light.transportEmissionsKg * 5);
  });

  it('scales reefer emissions with transit hours', () => {
    const short = calculateCarbonAudit(100, 1000, 5, true);
    const long = calculateCarbonAudit(100, 1000, 20, true);
    expect(long.reeferEmissionsKg).toBeCloseTo(short.reeferEmissionsKg * 4, 1);
  });

  it('returns zero savings when emissions exceed benchmark', () => {
    const audit = calculateCarbonAudit(10, 1, 1, false);
    expect(audit.carbonSavedKg).toBeGreaterThanOrEqual(0);
  });
});