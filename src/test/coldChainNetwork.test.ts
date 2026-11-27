import {
  VERIFIED_COLD_HUBS,
  findNearestRescueHub,
  calculateDistanceKm,
} from '../lib/coldChainNetwork';

describe('VERIFIED_COLD_HUBS', () => {
  it('contains 6 verified cold storage hubs', () => {
    expect(VERIFIED_COLD_HUBS).toHaveLength(6);
  });

  it('each hub has required fields', () => {
    for (const hub of VERIFIED_COLD_HUBS) {
      expect(hub.id).toBeDefined();
      expect(hub.name).toBeDefined();
      expect(hub.city).toBeDefined();
      expect(hub.state).toBeDefined();
      expect(hub.latitude).toBeDefined();
      expect(hub.longitude).toBeDefined();
      expect(hub.capacityTonnes).toBeGreaterThan(0);
      expect(hub.availableCapacityTonnes).toBeGreaterThanOrEqual(0);
      expect(hub.fssaiLicense).toMatch(/^FSSAI-/);
    }
  });

  it('includes hubs across multiple states', () => {
    const states = new Set(VERIFIED_COLD_HUBS.map((h) => h.state));
    expect(states.size).toBeGreaterThan(1);
  });
});

describe('calculateDistanceKm', () => {
  it('calculates distance between Nashik and Surat', () => {
    const dist = calculateDistanceKm(19.9975, 73.7898, 21.1702, 72.8311);
    expect(dist).toBeGreaterThan(100);
    expect(dist).toBeLessThan(300);
  });

  it('returns 0 for same coordinates', () => {
    const dist = calculateDistanceKm(19.9975, 73.7898, 19.9975, 73.7898);
    expect(dist).toBe(0);
  });

  it('returns positive distance for different coordinates', () => {
    const dist = calculateDistanceKm(28.7041, 77.1025, 19.9975, 73.7898);
    expect(dist).toBeGreaterThan(0);
  });
});

describe('findNearestRescueHub', () => {
  it('finds the nearest hub with sufficient capacity', () => {
    const result = findNearestRescueHub(28.7041, 77.1025, 100);
    expect(result.hub).toBeDefined();
    expect(result.distanceKm).toBeGreaterThanOrEqual(0);
    expect(result.estimatedDrivingMinutes).toBeGreaterThanOrEqual(0);
    expect(result.hub.availableCapacityTonnes).toBeGreaterThanOrEqual(100);
  });

  it('returns the closest available hub', () => {
    const delhi = findNearestRescueHub(28.7041, 77.1025, 100);
    const nashik = findNearestRescueHub(19.9975, 73.7898, 100);
    expect(delhi.hub.city).toBe('Delhi');
    expect(nashik.hub.city).toBe('Nashik');
  });

  it('estimates driving time based on 45 km/h', () => {
    const result = findNearestRescueHub(28.7041, 77.1025, 100);
    const expectedMinutes = Math.round((result.distanceKm / 45) * 60);
    expect(result.estimatedDrivingMinutes).toBe(expectedMinutes);
  });

  it('filters hubs by required capacity', () => {
    const large = findNearestRescueHub(28.7041, 77.1025, 100);
    expect(large.hub.availableCapacityTonnes).toBeGreaterThanOrEqual(100);
  });

  it('handles coordinates near a hub', () => {
    const result = findNearestRescueHub(19.9975, 73.7898, 10);
    expect(result.distanceKm).toBeLessThan(50);
  });
});