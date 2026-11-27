import {
  calculateRemainingShelfLife,
  calculateDecayMultiplier,
  CROP_PROFILES,
} from '../lib/spoilageKinetics';

describe('CROP_PROFILES', () => {
  it('contains expected crop profiles', () => {
    expect(CROP_PROFILES['Tomatoes']).toBeDefined();
    expect(CROP_PROFILES['Strawberries']).toBeDefined();
    expect(CROP_PROFILES['Spinach & Leafy Greens']).toBeDefined();
  });

  it('Tomatoes profile has correct values', () => {
    const p = CROP_PROFILES['Tomatoes'];
    expect(p.optimalTempMin).toBe(4.0);
    expect(p.optimalTempMax).toBe(7.0);
    expect(p.baseShelfLifeHours).toBe(168);
    expect(p.q10Factor).toBe(2.5);
  });

  it('Strawberries profile has shorter shelf life', () => {
    const s = CROP_PROFILES['Strawberries'];
    const t = CROP_PROFILES['Tomatoes'];
    expect(s.baseShelfLifeHours).toBeLessThan(t.baseShelfLifeHours);
  });
});

describe('calculateDecayMultiplier', () => {
  it('returns 1.0 when temperature is at or below optimal', () => {
    expect(calculateDecayMultiplier('Tomatoes', 4.0)).toBe(1.0);
    expect(calculateDecayMultiplier('Tomatoes', 5.5)).toBe(1.0);
  });

  it('returns >1.0 when temperature is above optimal', () => {
    const result = calculateDecayMultiplier('Tomatoes', 14.0);
    expect(result).toBeGreaterThan(1.0);
  });

  it('falls back to Tomatoes for unknown crop', () => {
    const unknown = calculateDecayMultiplier('Unknown Crop' as any, 20.0);
    const tomatoes = calculateDecayMultiplier('Tomatoes', 20.0);
    expect(unknown).toBe(tomatoes);
  });

  it('increases with higher temperature', () => {
    const low = calculateDecayMultiplier('Tomatoes', 12.0);
    const high = calculateDecayMultiplier('Tomatoes', 22.0);
    expect(high).toBeGreaterThan(low);
  });
});

describe('calculateRemainingShelfLife', () => {
  it('returns full shelf life when no time has elapsed', () => {
    const result = calculateRemainingShelfLife('Tomatoes', 0, 5.0);
    expect(result.remainingHours).toBe(168);
    expect(result.healthPercent).toBe(100);
    expect(result.urgencyStatus).toBe('NOMINAL');
  });

  it('reduces shelf life as hours elapse', () => {
    const fresh = calculateRemainingShelfLife('Tomatoes', 10, 5.0);
    const aged = calculateRemainingShelfLife('Tomatoes', 100, 5.0);
    expect(aged.remainingHours).toBeLessThan(fresh.remainingHours);
  });

  it('accelerates decay at higher temperatures', () => {
    const cool = calculateRemainingShelfLife('Tomatoes', 24, 5.0);
    const warm = calculateRemainingShelfLife('Tomatoes', 24, 15.0);
    expect(warm.decayMultiplier).toBeGreaterThan(cool.decayMultiplier);
    expect(warm.remainingHours).toBeLessThan(cool.remainingHours);
  });

  it('clamps remaining hours at 0', () => {
    const result = calculateRemainingShelfLife('Tomatoes', 10000, 30.0);
    expect(result.remainingHours).toBe(0);
    expect(result.healthPercent).toBe(0);
  });

  it('returns CRITICAL_SPOILAGE when temp exceeds critical', () => {
    const result = calculateRemainingShelfLife('Strawberries', 1, 10.0);
    expect(result.urgencyStatus).toBe('CRITICAL_SPOILAGE');
  });

  it('returns CRITICAL_SPOILAGE when health is very low', () => {
    const result = calculateRemainingShelfLife('Tomatoes', 150, 8.0);
    expect(result.urgencyStatus).toBe('CRITICAL_SPOILAGE');
  });

  it('returns NOMINAL for optimal conditions', () => {
    const result = calculateRemainingShelfLife('Tomatoes', 24, 5.0);
    expect(result.urgencyStatus).toBe('NOMINAL');
  });

  it('includes decay multiplier rounded to 2 decimals', () => {
    const result = calculateRemainingShelfLife('Tomatoes', 24, 15.0);
    expect(result.decayMultiplier).toBeCloseTo(Math.round(result.decayMultiplier * 100) / 100, 2);
  });
});