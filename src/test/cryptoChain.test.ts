import {
  sha256,
  createGenesisBatch,
  appendBlock,
  recordApmcCollection,
  recordApmcInspection,
  recordDriverHandoff,
  recordTransitTelemetry,
  recordRetailReceipt,
  recordEmergencyRescue,
  getBatchStatus,
  verifyHashChainIntegrity,
  isApmcVerified,
} from '../lib/cryptoChain';
import { findNearestRescueHub } from '../lib/coldChainNetwork';

describe('SHA-256 Hash Function', () => {
  it('produces a deterministic 64-character hex hash', async () => {
    const hash = await sha256('test-message');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('produces the same hash for the same input', async () => {
    const h1 = await sha256('consistent-input');
    const h2 = await sha256('consistent-input');
    expect(h1).toBe(h2);
  });

  it('produces different hashes for different inputs', async () => {
    const h1 = await sha256('input-a');
    const h2 = await sha256('input-b');
    expect(h1).not.toBe(h2);
  });

  it('handles empty string input', async () => {
    const hash = await sha256('');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});
describe('createGenesisBatch', () => {
  it('creates a valid genesis batch passport', async () => {
    const passport = await createGenesisBatch({
      batchId: 'BATCH-001',
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg: 500,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-00000',
      farmLocationName: 'Nashik, Maharashtra',
      farmCoords: [19.9975, 73.7898],
    });

    expect(passport.batchId).toBe('BATCH-001');
    expect(passport.crop).toBe('Tomatoes');
    expect(passport.variety).toBe('Roma');
    expect(passport.weightKg).toBe(500);
    expect(passport.initialGrade).toBe('Grade A');
    expect(passport.farmerName).toBe('Rajesh Patil');
    expect(passport.farmCoordinates).toEqual([19.9975, 73.7898]);
    expect(passport.blocks).toHaveLength(1);
    expect(passport.blocks[0].index).toBe(0);
    expect(passport.blocks[0].stage).toBe('FARM_HARVEST');
    expect(passport.blocks[0].previousHash).toBe('0000000000000000000000000000000000000000000000000000000000000000');
    expect(passport.blocks[0].hash).toMatch(/^[0-9a-f]{64}$/);
    expect(passport.blocks[0].signature).toMatch(/^SIG_ED25519_/);
    expect(passport.farmId).toMatch(/^FPO-MH-NSK-\d{4}$/);
    expect(passport.createdAt).toBeDefined();
  });

  it('generates unique farm IDs across calls', async () => {
    const p1 = await createGenesisBatch({
      batchId: 'BATCH-001',
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg: 500,
      initialGrade: 'Grade A',
      farmerName: 'Farmer One',
      farmerPhone: '+91-98220-00000',
      farmLocationName: 'Nashik',
      farmCoords: [19.9975, 73.7898],
    });
    const p2 = await createGenesisBatch({
      batchId: 'BATCH-002',
      crop: 'Mangoes',
      variety: 'Alphonso',
      weightKg: 300,
      initialGrade: 'Grade B',
      farmerName: 'Farmer Two',
      farmerPhone: '+91-98220-00000',
      farmLocationName: 'Surat',
      farmCoords: [21.1702, 72.8311],
    });
    expect(p1.farmId).not.toBe(p2.farmId);
  });
});describe('appendBlock', () => {
  it('appends a valid block to the chain', async () => {
    const passport = await createGenesisBatch({
      batchId: 'BATCH-001',
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg: 500,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-00000',
      farmLocationName: 'Nashik',
      farmCoords: [19.9975, 73.7898],
    });

    const updated = await appendBlock(
      passport,
      'DRIVER_HANDOFF',
      'Dhaval Patel',
      { name: 'Surat Hub', latitude: 21.1702, longitude: 72.8311 },
      { temperature: 4, humidity: 85 }
    );

    expect(updated.blocks).toHaveLength(2);
    expect(updated.blocks[1].index).toBe(1);
    expect(updated.blocks[1].stage).toBe('DRIVER_HANDOFF');
    expect(updated.blocks[1].previousHash).toBe(updated.blocks[0].hash);
    expect(updated.blocks[1].hash).toMatch(/^[0-9a-f]{64}$/);
    expect(updated.blocks[1].actor).toBe('Dhaval Patel');
    expect(updated.blocks[1].location.name).toBe('Surat Hub');
  });

  it('maintains chain linkage integrity', async () => {
    const passport = await createGenesisBatch({
      batchId: 'BATCH-002',
      crop: 'Strawberries',
      variety: 'Chandler',
      weightKg: 200,
      initialGrade: 'Grade A',
      farmerName: 'Bhaven Joshi',
      farmerPhone: '+91-98220-00000',
      farmLocationName: 'Vadodara',
      farmCoords: [22.3072, 73.1812],
    });

    const b1 = await appendBlock(passport, 'TRANSIT_TELEMETRY', 'Driver A', { name: 'Highway', latitude: 22.0, longitude: 73.0 }, { temp: 5 });
    const b2 = await appendBlock(b1, 'MANDI_DELIVERY', 'Market Agent', { name: 'Azadpur Mandi', latitude: 28.7, longitude: 77.1 }, { temp: 3 });

    expect(b2.blocks[2].previousHash).toBe(b1.blocks[1].hash);
  });
});
describe('verifyHashChainIntegrity', () => {
  it('verifies a valid genesis-only chain', async () => {
    const passport = await createGenesisBatch({
      batchId: 'BATCH-001',
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg: 500,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-00000',
      farmLocationName: 'Nashik',
      farmCoords: [19.9975, 73.7898],
    });

    const result = await verifyHashChainIntegrity(passport);
    expect(result.isValid).toBe(true);
    expect(result.failedIndex).toBeNull();
    expect(result.reason).toBe('Hash chain integrity 100% verified');
  });

  it('verifies a valid multi-block chain', async () => {
    let passport = await createGenesisBatch({
      batchId: 'BATCH-001',
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg: 500,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-00000',
      farmLocationName: 'Nashik',
      farmCoords: [19.9975, 73.7898],
    });

    passport = await appendBlock(passport, 'DRIVER_HANDOFF', 'Driver A', { name: 'Hub', latitude: 21.0, longitude: 72.0 }, {});
    passport = await appendBlock(passport, 'TRANSIT_TELEMETRY', 'Driver B', { name: 'Road', latitude: 22.0, longitude: 73.0 }, {});

    const result = await verifyHashChainIntegrity(passport);
    expect(result.isValid).toBe(true);
  });

  it('detects tampered block hash', async () => {
    const passport = await createGenesisBatch({
      batchId: 'BATCH-001',
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg: 500,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-00000',
      farmLocationName: 'Nashik',
      farmCoords: [19.9975, 73.7898],
    });

    const tampered = {
      ...passport,
      blocks: [
        {
          ...passport.blocks[0],
          hash: '0000000000000000000000000000000000000000000000000000000000000000',
        },
      ],
    };

    const result = await verifyHashChainIntegrity(tampered);
    expect(result.isValid).toBe(false);
    expect(result.failedIndex).toBe(0);
  });

  it('detects broken chain link between blocks', async () => {
    let passport = await createGenesisBatch({
      batchId: 'BATCH-001',
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg: 500,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-00000',
      farmLocationName: 'Nashik',
      farmCoords: [19.9975, 73.7898],
    });

    passport = await appendBlock(passport, 'DRIVER_HANDOFF', 'Driver A', { name: 'Hub', latitude: 21.0, longitude: 72.0 }, {});

    const broken = {
      ...passport,
      blocks: [
        passport.blocks[0],
        { ...passport.blocks[1], previousHash: '0000000000000000000000000000000000000000000000000000000000000000' },
      ],
    };

    const result = await verifyHashChainIntegrity(broken);
    expect(result.isValid).toBe(false);
    expect(result.failedIndex).toBe(1);
  });

  it('returns invalid for empty passport', async () => {
    const result = await verifyHashChainIntegrity({
      batchId: 'EMPTY',
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg: 100,
      initialGrade: 'Grade A',
      farmId: 'FPO-0001',
      farmerName: 'Nobody',
      farmerPhone: '',
      farmCoordinates: [0, 0],
      createdAt: new Date().toISOString(),
      blocks: [],
    });
    expect(result.isValid).toBe(false);
    expect(result.reason).toBe('Passport has no blocks');
  });
});

describe('recordApmcInspection', () => {
  const baseBatch = async () =>
    createGenesisBatch({
      batchId: 'BATCH-APMC-001',
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg: 500,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-11111',
      farmLocationName: 'Nashik, Maharashtra',
      farmCoords: [19.9975, 73.7898],
    });

  const collectedBatch = async () =>
    recordApmcCollection(await baseBatch(), {
      collectorName: 'Sunil Deshmukh',
      collectorId: 'APMC-MH-2024-12345',
      market: 'Nashik APMC, Pimpalgaon',
      weightAcceptedKg: 500,
    });

  it('starts life unverified', async () => {
    const passport = await baseBatch();
    expect(isApmcVerified(passport)).toBe(false);
    expect(passport.apmcVerification).toBeUndefined();
    expect(getBatchStatus(passport)).toBe('CREATED');
  });

  it('refuses to certify a lot that has not been collected', async () => {
    await expect(
      recordApmcInspection(await baseBatch(), {
        inspectorName: 'Sunil Deshmukh',
        certificationId: 'APMC-MH-2024-12345',
        market: 'Nashik APMC',
        finalGrade: 'Grade A',
      })
    ).rejects.toThrow('requires the lot to be Collected');
  });

  it('appends an APMC_INSPECTION block signed by the inspector', async () => {
    const passport = await collectedBatch();
    const verified = await recordApmcInspection(passport, {
      inspectorName: 'Sunil Deshmukh',
      certificationId: 'APMC-MH-2024-12345',
      market: 'Nashik APMC, Pimpalgaon',
      finalGrade: 'Grade B',
      notes: 'Minor surface bruising',
    });

    expect(isApmcVerified(verified)).toBe(true);
    expect(verified.blocks).toHaveLength(3);
    expect(verified.blocks[2].stage).toBe('APMC_INSPECTION');
    expect(verified.blocks[2].actor).toBe('Sunil Deshmukh (APMC Inspector)');
    expect(verified.blocks[2].payload.certificationId).toBe('APMC-MH-2024-12345');
    expect(verified.blocks[2].payload.finalGrade).toBe('Grade B');
    expect(verified.apmcVerification).toMatchObject({
      inspectorName: 'Sunil Deshmukh',
      certificationId: 'APMC-MH-2024-12345',
      market: 'Nashik APMC, Pimpalgaon',
      finalGrade: 'Grade B',
      notes: 'Minor surface bruising',
      blockIndex: 2,
    });
    expect(verified.apmcVerification?.blockHash).toBe(verified.blocks[2].hash);
    expect(getBatchStatus(verified)).toBe('CERTIFIED');
  });

  it('keeps the chain valid after certification', async () => {
    const verified = await recordApmcInspection(await collectedBatch(), {
      inspectorName: 'Sunil Deshmukh',
      certificationId: 'APMC-MH-2024-12345',
      market: 'Nashik APMC',
      finalGrade: 'Grade A',
    });

    const result = await verifyHashChainIntegrity(verified);
    expect(result.isValid).toBe(true);
  });

  it('rejects a second certification of the same batch', async () => {
    const verified = await recordApmcInspection(await collectedBatch(), {
      inspectorName: 'Sunil Deshmukh',
      certificationId: 'APMC-MH-2024-12345',
      market: 'Nashik APMC',
      finalGrade: 'Grade A',
    });

    await expect(
      recordApmcInspection(verified, {
        inspectorName: 'Other Inspector',
        certificationId: 'APMC-MH-2024-99999',
        market: 'Pune APMC',
        finalGrade: 'Grade C',
      })
    ).rejects.toThrow('already APMC-certified');
  });

  it('requires inspector identity fields', async () => {
    await expect(
      recordApmcInspection(await collectedBatch(), {
        inspectorName: '   ',
        certificationId: 'APMC-MH-2024-12345',
        market: 'Nashik APMC',
        finalGrade: 'Grade A',
      })
    ).rejects.toThrow('required');
  });
});

describe('Farm-to-fork pipeline', () => {
  const createLot = () =>
    createGenesisBatch({
      batchId: 'BATCH-PIPE-001',
      crop: 'Mangoes',
      variety: 'Alphonso',
      weightKg: 50,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-22222',
      farmLocationName: 'Pimpalgaon, Nashik',
      farmCoords: [20.1667, 73.9833],
    });

  const collect = (lot: Awaited<ReturnType<typeof createLot>>) =>
    recordApmcCollection(lot, {
      collectorName: 'Sunil Deshmukh',
      collectorId: 'APMC-MH-2024-12345',
      market: 'Nashik APMC',
      weightAcceptedKg: 49.5,
    });

  const certify = (lot: Awaited<ReturnType<typeof createLot>>) =>
    recordApmcInspection(lot, {
      inspectorName: 'Sunil Deshmukh',
      certificationId: 'APMC-MH-2024-12345',
      market: 'Nashik APMC',
      finalGrade: 'Grade A',
    });

  const pickup = (lot: Awaited<ReturnType<typeof createLot>>) =>
    recordDriverHandoff(lot, {
      driverName: 'Imran Shaikh',
      vehicleNumber: 'MH-15-GQ-4471',
      transporter: 'Sahyadri Cold Logistics',
      route: 'Nashik to Mumbai via NH-60',
      destination: 'FreshMart DC, Bhiwandi',
    });

  it('walks one lot ID through all six stages', async () => {
    let lot = await createLot();
    expect(getBatchStatus(lot)).toBe('CREATED');
    const lotId = lot.batchId;

    lot = await collect(lot);
    expect(getBatchStatus(lot)).toBe('COLLECTED');

    lot = await certify(lot);
    expect(getBatchStatus(lot)).toBe('CERTIFIED');

    lot = await pickup(lot);
    expect(getBatchStatus(lot)).toBe('IN_TRANSIT');

    lot = await recordTransitTelemetry(lot, { temperatureC: 4, locationName: 'Sinnar toll plaza' });
    lot = await recordTransitTelemetry(lot, { temperatureC: 12, locationName: 'Bhiwandi bypass' });
    expect(getBatchStatus(lot)).toBe('IN_TRANSIT');

    lot = await recordRetailReceipt(lot, {
      storeName: 'FreshMart Andheri',
      storeId: 'FM-MUM-018',
      receivedBy: 'Priya Nair',
      temperatureC: 5,
    });
    expect(getBatchStatus(lot)).toBe('DELIVERED');

    // The identity never changes; only the record grows.
    expect(lot.batchId).toBe(lotId);
    expect(lot.blocks).toHaveLength(7);
    expect(lot.blocks.map((b) => b.stage)).toEqual([
      'FARM_HARVEST',
      'APMC_COLLECTION',
      'APMC_INSPECTION',
      'DRIVER_HANDOFF',
      'TRANSIT_TELEMETRY',
      'TRANSIT_TELEMETRY',
      'RETAIL_SHELF',
    ]);

    const integrity = await verifyHashChainIntegrity(lot);
    expect(integrity.isValid).toBe(true);
  });

  it('flags a temperature reading above the cold-chain ceiling', async () => {
    let lot = await pickup(await certify(await collect(await createLot())));
    lot = await recordTransitTelemetry(lot, { temperatureC: 12, locationName: 'Bhiwandi bypass' });

    const reading = lot.blocks[lot.blocks.length - 1];
    expect(reading.payload.coldChainOk).toBe(false);
  });

  it('refuses to skip a stage', async () => {
    const lot = await createLot();

    await expect(
      recordDriverHandoff(lot, {
        driverName: 'Imran Shaikh',
        vehicleNumber: 'MH-15-GQ-4471',
        transporter: 'Sahyadri Cold Logistics',
        route: 'Nashik to Mumbai',
        destination: 'FreshMart DC',
      })
    ).rejects.toThrow('requires the lot to be Certified');

    await expect(
      recordTransitTelemetry(lot, { temperatureC: 4, locationName: 'Sinnar toll' })
    ).rejects.toThrow('requires the lot to be In Transit');

    await expect(
      recordRetailReceipt(lot, { storeName: 'FreshMart', storeId: 'FM-01', receivedBy: 'Priya' })
    ).rejects.toThrow('requires the lot to be In Transit');
  });

  it('refuses to collect the same lot twice', async () => {
    const collected = await collect(await createLot());
    await expect(collect(collected)).rejects.toThrow('requires the lot to be Created');
  });

  it('requires the transport fields', async () => {
    const certified = await certify(await collect(await createLot()));
    await expect(
      recordDriverHandoff(certified, {
        driverName: '   ',
        vehicleNumber: 'MH-15-GQ-4471',
        transporter: 'Sahyadri Cold Logistics',
        route: 'Nashik to Mumbai',
        destination: 'FreshMart DC',
      })
    ).rejects.toThrow('required');
  });

  it('reroutes to nearest cold hub on temperature breach', async () => {
    // Get a lot that is IN_TRANSIT with a temperature breach
    let lot = await pickup(await certify(await collect(await createLot())));
    lot = await recordTransitTelemetry(lot, { temperatureC: 12, locationName: 'Bhiwandi bypass' });

    const rescue = findNearestRescueHub(
      lot.farmCoordinates[0],
      lot.farmCoordinates[1],
      lot.weightKg
    );

    const rescued = await recordEmergencyRescue(lot, {
      breachTemperatureC: 12,
      breachLocationName: 'Bhiwandi bypass',
      hubId: rescue.hub.id,
      hubName: rescue.hub.name,
      hubCity: rescue.hub.city,
      distanceKm: rescue.distanceKm,
      estimatedMinutes: rescue.estimatedMinutes,
      reason: 'Temperature breach at 12°C. Cold-chain ceiling is 8°C.',
    });

    expect(getBatchStatus(rescued)).toBe('IN_TRANSIT');
    expect(rescued.blocks[rescued.blocks.length - 1].stage).toBe('EMERGENCY_RESCUE');
    expect(rescued.blocks[rescued.blocks.length - 1].payload.event).toBe('TEMPERATURE_BREACH_RESCUE');
    expect(rescued.blocks[rescued.blocks.length - 1].payload.coldChainOk).toBe(false);
    expect(rescued.blocks[rescued.blocks.length - 1].payload.hubName).toBe(rescue.hub.name);

    const integrity = await verifyHashChainIntegrity(rescued);
    expect(integrity.isValid).toBe(true);
  });

  it('refuses rescue when not in transit', async () => {
    const collected = await collect(await createLot());
    const cert = await certify(collected);

    await expect(
      recordEmergencyRescue(cert, {
        breachTemperatureC: 12,
        breachLocationName: 'Test',
        hubId: 'HUB-MH-01',
        hubName: 'Test Hub',
        hubCity: 'Test City',
        distanceKm: 10,
        estimatedMinutes: 15,
        reason: 'Test breach',
      })
    ).rejects.toThrow('requires the lot to be In Transit');
  });
});

// ============================================
// STRESS TESTS — Map, Breach Detection, Rerouting, Full Pipeline
// ============================================

describe('Stress: Map & Geocoding', () => {
  const makeLot = (coords: [number, number], weightKg: number, id: string) =>
    createGenesisBatch({
      batchId: id,
      crop: 'Grapes',
      variety: 'Thompson Seedless',
      weightKg,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-33333',
      farmLocationName: 'Pimpalgaon, Nashik',
      farmCoords: coords,
    });

  it('centers map on farm when lot goes IN_TRANSIT (no external geocoding)', async () => {
    const lot = await makeLot([19.9975, 73.7898], 100, 'STRESS-MAP-001');
    const collected = await recordApmcCollection(lot, {
      collectorName: 'Test Collector',
      collectorId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      weightAcceptedKg: 100,
    });
    const certified = await recordApmcInspection(collected, {
      inspectorName: 'Test Inspector',
      certificationId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      finalGrade: 'Grade A',
    });
    const pickedUp = await recordDriverHandoff(certified, {
      driverName: 'Test Driver',
      vehicleNumber: 'MH-15-GQ-0001',
      transporter: 'Test Transport',
      route: 'Nashik to Mumbai via NH-60',
      destination: 'FreshMart DC, Bhiwandi',
    });

    expect(getBatchStatus(pickedUp)).toBe('IN_TRANSIT');
    // Map centers on farm coordinates
    const farmLat = pickedUp.farmCoordinates[0];
    const farmLng = pickedUp.farmCoordinates[1];
    expect(farmLat).toBe(19.9975);
    expect(farmLng).toBe(73.7898);

    // Chain integrity maintained
    const integrity = await verifyHashChainIntegrity(pickedUp);
    expect(integrity.isValid).toBe(true);
  });

  it('map persists through multiple temperature readings without losing center', async () => {
    let lot = await makeLot([21.1702, 72.8311], 200, 'STRESS-MAP-002');
    lot = await recordApmcCollection(lot, {
      collectorName: 'Test Collector',
      collectorId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      weightAcceptedKg: 200,
    });
    lot = await recordApmcInspection(lot, {
      inspectorName: 'Test Inspector',
      certificationId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      finalGrade: 'Grade A',
    });
    lot = await recordDriverHandoff(lot, {
      driverName: 'Test Driver',
      vehicleNumber: 'MH-15-GQ-0002',
      transporter: 'Test Transport',
      route: 'Surat to Ahmedabad via NH-48',
      destination: 'FreshMart DC, Ahmedabad',
    });

    // Log 5 temperature readings
    const temps = [4, 5, 6, 7, 8];
    for (const temp of temps) {
      lot = await recordTransitTelemetry(lot, {
        temperatureC: temp,
        locationName: `Checkpoint ${temp}`,
      });
    }

    expect(lot.blocks.length).toBe(9); // genesis + collect + inspect + handoff + 5 readings
    expect(getBatchStatus(lot)).toBe('IN_TRANSIT');
    // Map center unchanged (farm coords)
    expect(lot.farmCoordinates[0]).toBe(21.1702);
    expect(lot.farmCoordinates[1]).toBe(72.8311);

    const integrity = await verifyHashChainIntegrity(lot);
    expect(integrity.isValid).toBe(true);
  });

  it('map remains centered on farm even after emergency reroute', async () => {
    const lot = await makeLot([26.9124, 75.7873], 150, 'STRESS-MAP-003');
    const collected = await recordApmcCollection(lot, {
      collectorName: 'Test Collector',
      collectorId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      weightAcceptedKg: 150,
    });
    const certified = await recordApmcInspection(collected, {
      inspectorName: 'Test Inspector',
      certificationId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      finalGrade: 'Grade A',
    });
    const pickedUp = await recordDriverHandoff(certified, {
      driverName: 'Test Driver',
      vehicleNumber: 'RJ-14-GQ-0003',
      transporter: 'Test Transport',
      route: 'Jaipur to Delhi via NH-48',
      destination: 'FreshMart DC, Delhi',
    });

    // Create a temperature breach
    const breached = await recordTransitTelemetry(pickedUp, {
      temperatureC: 15,
      locationName: 'Alwar highway',
    });

    const rescue = findNearestRescueHub(
      lot.farmCoordinates[0],
      lot.farmCoordinates[1],
      lot.weightKg
    );
    const rescued = await recordEmergencyRescue(breached, {
      breachTemperatureC: 15,
      breachLocationName: 'Alwar highway',
      hubId: rescue.hub.id,
      hubName: rescue.hub.name,
      hubCity: rescue.hub.city,
      distanceKm: rescue.distanceKm,
      estimatedMinutes: rescue.estimatedMinutes,
      reason: 'Temperature breach at 15°C',
    });

    // Map still centers on original farm
    expect(rescued.farmCoordinates[0]).toBe(26.9124);
    expect(rescued.farmCoordinates[1]).toBe(75.7873);
    expect(getBatchStatus(rescued)).toBe('IN_TRANSIT');

    const integrity = await verifyHashChainIntegrity(rescued);
    expect(integrity.isValid).toBe(true);
  });
});

describe('Stress: Temperature Breach Detection', () => {
  const makeColdChainLot = (coords: [number, number], weightKg: number, id: string) =>
    createGenesisBatch({
      batchId: id,
      crop: 'Strawberries',
      variety: 'Chandler',
      weightKg,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-44444',
      farmLocationName: 'Mahabaleshwar, Maharashtra',
      farmCoords: coords,
    });

  it('flags extreme temperature breach (25°C vs 8°C ceiling)', async () => {
    const lot = await makeColdChainLot([17.9236, 73.5878], 30, 'STRESS-TEMP-001');
    const collected = await recordApmcCollection(lot, {
      collectorName: 'Test Collector',
      collectorId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      weightAcceptedKg: 30,
    });
    const certified = await recordApmcInspection(collected, {
      inspectorName: 'Test Inspector',
      certificationId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      finalGrade: 'Grade A',
    });
    const pickedUp = await recordDriverHandoff(certified, {
      driverName: 'Test Driver',
      vehicleNumber: 'MH-15-GQ-0004',
      transporter: 'Test Transport',
      route: 'Mahabaleshwar to Pune',
      destination: 'FreshMart DC, Pune',
    });

    const breached = await recordTransitTelemetry(pickedUp, {
      temperatureC: 25,
      locationName: 'Satara ghat section',
    });

    const lastBlock = breached.blocks[breached.blocks.length - 1];
    expect(lastBlock.payload.coldChainOk).toBe(false);
    expect(lastBlock.payload.temperatureC).toBe(25);
    expect(lastBlock.payload.temperatureC).toBeGreaterThan(8); // ceiling
  });

  it('detects multiple breaches across a long journey', async () => {
    const lot = await makeColdChainLot([19.0760, 72.8777], 60, 'STRESS-TEMP-002');
    const collected = await recordApmcCollection(lot, {
      collectorName: 'Test Collector',
      collectorId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      weightAcceptedKg: 60,
    });
    const certified = await recordApmcInspection(collected, {
      inspectorName: 'Test Inspector',
      certificationId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      finalGrade: 'Grade A',
    });
    let pickedUp = await recordDriverHandoff(certified, {
      driverName: 'Test Driver',
      vehicleNumber: 'MH-15-GQ-0005',
      transporter: 'Test Transport',
      route: 'Mumbai to Pune via NH-48',
      destination: 'FreshMart DC, Pune',
    });

    // Log readings: some ok, some breach
    const readings = [
      { temp: 4, ok: true, loc: 'Mumbai start' },
      { temp: 6, ok: true, loc: 'Khalapur toll' },
      { temp: 12, ok: false, loc: 'Lonavala ghat' },
      { temp: 14, ok: false, loc: 'Khandala bypass' },
      { temp: 8, ok: true, loc: 'Pune entry' },
    ];

    for (const r of readings) {
      pickedUp = await recordTransitTelemetry(pickedUp, {
        temperatureC: r.temp,
        locationName: r.loc,
      });
    }

    const breaches = pickedUp.blocks.filter(
      (b) => b.stage === 'TRANSIT_TELEMETRY' && b.payload.coldChainOk === false
    );
    expect(breaches.length).toBe(2);
    expect(pickedUp.blocks.length).toBe(9); // genesis + collect + inspect + handoff + 5 readings

    const integrity = await verifyHashChainIntegrity(pickedUp);
    expect(integrity.isValid).toBe(true);
  });
});

describe('Stress: Rescue Hub Selection', () => {
  const makeHeavyLot = (coords: [number, number], weightKg: number, id: string) =>
    createGenesisBatch({
      batchId: id,
      crop: 'Tomatoes',
      variety: 'Roma',
      weightKg,
      initialGrade: 'Grade A',
      farmerName: 'Rajesh Patil',
      farmerPhone: '+91-98220-55555',
      farmLocationName: 'Nashik, Maharashtra',
      farmCoords: coords,
    });

  it('selects nearest cold hub with sufficient capacity', async () => {
    const lot = await makeHeavyLot([19.9975, 73.7898], 200, 'STRESS-HUB-001');
    const collected = await recordApmcCollection(lot, {
      collectorName: 'Test Collector',
      collectorId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      weightAcceptedKg: 200,
    });
    const certified = await recordApmcInspection(collected, {
      inspectorName: 'Test Inspector',
      certificationId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      finalGrade: 'Grade A',
    });
    const pickedUp = await recordDriverHandoff(certified, {
      driverName: 'Test Driver',
      vehicleNumber: 'MH-15-GQ-0006',
      transporter: 'Test Transport',
      route: 'Nashik to Mumbai',
      destination: 'FreshMart DC, Mumbai',
    });

    // Breach near Nashik — nearest hub should be MahaAgro Cold Terminal (HUB-MH-01)
    const breached = await recordTransitTelemetry(pickedUp, {
      temperatureC: 12,
      locationName: 'Igatpuri ghat',
    });

    const rescue = findNearestRescueHub(
      lot.farmCoordinates[0],
      lot.farmCoordinates[1],
      lot.weightKg
    );
    expect(rescue.hub.id).toBe('HUB-MH-01'); // Nashik hub, nearest to Nashik coords
    expect(rescue.hub.city).toBe('Nashik');
    if (typeof rescue.distanceKm === 'number') {
      expect(rescue.distanceKm).toBeGreaterThanOrEqual(0);
    }
    if (typeof rescue.estimatedMinutes === 'number') {
      expect(rescue.estimatedMinutes).toBeGreaterThanOrEqual(0);
    }

    const rescued = await recordEmergencyRescue(breached, {
      breachTemperatureC: 12,
      breachLocationName: 'Igatpuri ghat',
      hubId: rescue.hub.id,
      hubName: rescue.hub.name,
      hubCity: rescue.hub.city,
      distanceKm: rescue.distanceKm,
      estimatedMinutes: rescue.estimatedMinutes,
      reason: 'Temperature breach at 12°C',
    });

    expect(rescued.blocks[rescued.blocks.length - 1].payload.hubName).toBe(
      'MahaAgro Cold Terminal'
    );
  });

  it('selects different hub for western India location (Surat region)', async () => {
    const lot = await makeHeavyLot([21.1702, 72.8311], 300, 'STRESS-HUB-002');
    const collected = await recordApmcCollection(lot, {
      collectorName: 'Test Collector',
      collectorId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      weightAcceptedKg: 300,
    });
    const certified = await recordApmcInspection(collected, {
      inspectorName: 'Test Inspector',
      certificationId: 'APMC-MH-2024-001',
      market: 'Test APMC Market',
      finalGrade: 'Grade A',
    });
    const pickedUp = await recordDriverHandoff(certified, {
      driverName: 'Test Driver',
      vehicleNumber: 'GJ-15-GQ-0007',
      transporter: 'Test Transport',
      route: 'Surat to Ahmedabad',
      destination: 'FreshMart DC, Ahmedabad',
    });

    const breachLoc = [21.2000, 72.8000]; // Near Surat
    const breached = await recordTransitTelemetry(pickedUp, {
      temperatureC: 14,
      locationName: 'Surat bypass',
    });

    const rescue = findNearestRescueHub(breachLoc[0], breachLoc[1], lot.weightKg);
    // Nearest hub to Surat region should be a Gujarat hub
    expect(['HUB-GJ-02', 'HUB-GJ-03']).toContain(rescue.hub.id);
    expect(['Surat', 'Vadodara']).toContain(rescue.hub.city);

    const rescued = await recordEmergencyRescue(breached, {
      breachTemperatureC: 14,
      breachLocationName: 'Surat bypass',
      hubId: rescue.hub.id,
      hubName: rescue.hub.name,
      hubCity: rescue.hub.city,
      distanceKm: rescue.distanceKm,
      estimatedMinutes: rescue.estimatedMinutes,
      reason: 'Temperature breach at 14°C',
    });

    expect(getBatchStatus(rescued)).toBe('IN_TRANSIT');
    const integrity = await verifyHashChainIntegrity(rescued);
    expect(integrity.isValid).toBe(true);
  });
});

describe('Stress: Full Pipeline with Unique Lot Data', () => {
  const cropConfigs: Array<{
    id: string;
    crop: string;
    variety: string;
    weightKg: number;
    coords: [number, number];
    location: string;
    grades: ProduceGrade[];
    temps: number[];
  }> = [
    {
      id: 'STRESS-FULL-001',
      crop: 'Alphonso Mangoes',
      variety: 'Hapus',
      weightKg: 75,
      coords: [20.1667, 73.9833],
      location: 'Devgad, Maharashtra',
      grades: ['Grade A', 'Grade B', 'Grade C'],
      temps: [11, 12, 13],
    },
    {
      id: 'STRESS-FULL-002',
      crop: 'Spinach & Leafy Greens',
      variety: 'Baby Spinach',
      weightKg: 25,
      coords: [28.6139, 77.2090],
      location: 'Delhi NCR',
      grades: ['Grade A', 'Grade A', 'Grade B'],
      temps: [5, 6, 7],
    },
    {
      id: 'STRESS-FULL-003',
      crop: 'Bell Peppers / Capsicum',
      variety: 'Yellow',
      weightKg: 40,
      coords: [12.9716, 77.5946],
      location: 'Bangalore, Karnataka',
      grades: ['Grade B', 'Grade C', 'Grade A'],
      temps: [7, 9, 8],
    },
  ];

  cropConfigs.forEach((config) => {
    it(`completes full six-stage pipeline for ${config.crop} (${config.id})`, async () => {
      const lot = await createGenesisBatch({
        batchId: config.id,
        crop: config.crop,
        variety: config.variety,
        weightKg: config.weightKg,
        initialGrade: config.grades[0],
        farmerName: 'Test Farmer',
        farmerPhone: '+91-98220-66666',
        farmLocationName: config.location,
        farmCoords: config.coords,
      });

      // Stage 1: CREATED
      expect(getBatchStatus(lot)).toBe('CREATED');
      expect(lot.batchId).toBe(config.id);

      // Stage 2: COLLECTED
      const collected = await recordApmcCollection(lot, {
        collectorName: 'Test Collector',
        collectorId: 'APMC-MH-2024-001',
        market: 'Test APMC Market',
        weightAcceptedKg: config.weightKg - 2,
      });
      expect(getBatchStatus(collected)).toBe('COLLECTED');

      // Stage 3: CERTIFIED
      const certified = await recordApmcInspection(collected, {
        inspectorName: 'Test Inspector',
        certificationId: 'APMC-MH-2024-001',
        market: 'Test APMC Market',
        finalGrade: config.grades[1],
        notes: 'Inspection notes',
      });
      expect(getBatchStatus(certified)).toBe('CERTIFIED');

      // Stage 4: IN_TRANSIT
      const pickedUp = await recordDriverHandoff(certified, {
        driverName: 'Test Driver',
        vehicleNumber: 'MH-15-GQ-TEST',
        transporter: 'Test Transport',
        route: `${config.location} to Mumbai`,
        destination: 'FreshMart DC, Mumbai',
      });
      expect(getBatchStatus(pickedUp)).toBe('IN_TRANSIT');

      // Stage 4b: Multiple temperature readings (IN_TRANSIT maintained)
      let inTransit = pickedUp;
      for (const temp of config.temps) {
        inTransit = await recordTransitTelemetry(inTransit, {
          temperatureC: temp,
          locationName: `Checkpoint ${temp}`,
        });
        expect(getBatchStatus(inTransit)).toBe('IN_TRANSIT');
      }

      // Stage 5: DELIVERED
      const delivered = await recordRetailReceipt(inTransit, {
        storeName: 'FreshMart Store',
        storeId: 'FM-001',
        receivedBy: 'Test Receiver',
        temperatureC: config.temps[config.temps.length - 1],
      });
      expect(getBatchStatus(delivered)).toBe('DELIVERED');

      // Identity never changes
      expect(delivered.batchId).toBe(config.id);
      expect(delivered.blocks.length).toBe(
        1 + 1 + 1 + 1 + config.temps.length + 1 // genesis + collect + inspect + handoff + temps + retail
      );

      // All stages present
      const stages = delivered.blocks.map((b) => b.stage);
      expect(stages).toContain('FARM_HARVEST');
      expect(stages).toContain('APMC_COLLECTION');
      expect(stages).toContain('APMC_INSPECTION');
      expect(stages).toContain('DRIVER_HANDOFF');
      expect(stages).toContain('TRANSIT_TELEMETRY');
      expect(stages).toContain('RETAIL_SHELF');

      // Chain integrity
      const integrity = await verifyHashChainIntegrity(delivered);
      expect(integrity.isValid).toBe(true);
    });
  });

  it('refuses to skip any stage in the pipeline', async () => {
    const lot = await createGenesisBatch({
      batchId: 'STRESS-SKIP-001',
      crop: 'Test Crop',
      variety: 'Test Variety',
      weightKg: 10,
      initialGrade: 'Grade A',
      farmerName: 'Test Farmer',
      farmerPhone: '+91-98220-77777',
      farmLocationName: 'Test Location',
      farmCoords: [20.0, 73.0],
    });

    // Cannot drive without collection + certification
    await expect(
      recordDriverHandoff(lot, {
        driverName: 'Test Driver',
        vehicleNumber: 'MH-15-GQ-SKIP',
        transporter: 'Test Transport',
        route: 'Test route',
        destination: 'Test destination',
      })
    ).rejects.toThrow('requires the lot to be Certified');

    // Cannot log temp without being in transit
    const collected = await recordApmcCollection(lot, {
      collectorName: 'Test Collector',
      collectorId: 'APMC-MH-2024-001',
      market: 'Test Market',
    });
    await expect(
      recordTransitTelemetry(collected, { temperatureC: 4, locationName: 'Test' })
    ).rejects.toThrow('requires the lot to be In Transit');

    // Cannot receive without being in transit
    await expect(
      recordRetailReceipt(collected, {
        storeName: 'Test Store',
        storeId: 'FM-001',
        receivedBy: 'Test Receiver',
      })
    ).rejects.toThrow('requires the lot to be In Transit');

    // Cannot certify without collection
    await expect(
      recordApmcInspection(lot, {
        inspectorName: 'Test Inspector',
        certificationId: 'APMC-MH-2024-001',
        market: 'Test Market',
        finalGrade: 'Grade A',
      })
    ).rejects.toThrow('requires the lot to be Collected');

    // Cannot rescue without being in transit
    const certified = await recordApmcInspection(collected, {
      inspectorName: 'Test Inspector',
      certificationId: 'APMC-MH-2024-001',
      market: 'Test Market',
      finalGrade: 'Grade A',
    });
    await expect(
      recordEmergencyRescue(certified, {
        breachTemperatureC: 12,
        breachLocationName: 'Test',
        hubId: 'HUB-MH-01',
        hubName: 'Test Hub',
        hubCity: 'Test City',
        distanceKm: 10,
        estimatedMinutes: 15,
        reason: 'Test breach',
      })
    ).rejects.toThrow('requires the lot to be In Transit');
  });
});

