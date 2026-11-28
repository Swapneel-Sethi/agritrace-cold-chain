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
