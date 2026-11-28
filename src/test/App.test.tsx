import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import App from '../App';

Object.defineProperty(window, 'location', {
  value: { hash: '' },
  writable: true,
});

describe('App Layout', () => {
  beforeEach(() => {
    window.location.hash = '#dashboard';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the app sidebar with AgriTrace branding', () => {
    render(<App />);
    expect(screen.getByText('AgriTrace')).toBeInTheDocument();
  });

  it('renders navigation menu items', () => {
    render(<App />);
    expect(screen.getAllByText('Dashboard').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Create Batch')).toBeInTheDocument();
    expect(screen.getByText('APMC Inspector')).toBeInTheDocument();
    expect(screen.getByText('Driver Portal')).toBeInTheDocument();
    expect(screen.getByText('Retail Portal')).toBeInTheDocument();
    expect(screen.getByText('Verify Passport')).toBeInTheDocument();
    expect(screen.getByText('Supply Chain')).toBeInTheDocument();
    expect(screen.getByText('Spoilage Monitor')).toBeInTheDocument();
    expect(screen.getByText('Cold Hubs')).toBeInTheDocument();
    expect(screen.getByText('QR Codes')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('renders dashboard stat cards', () => {
    render(<App />);
    expect(screen.getByText('Active Lots')).toBeInTheDocument();
    expect(screen.getByText('Awaiting Collection')).toBeInTheDocument();
    expect(screen.getByText('APMC Certified')).toBeInTheDocument();
    expect(screen.getByText('Delivered')).toBeInTheDocument();
  });

  it('toggles sidebar collapse when menu button is clicked', () => {
    render(<App />);
    const menuButton = screen.getAllByRole('button')[0];
    fireEvent.click(menuButton);
    const sidebar = document.querySelector('aside');
    expect(sidebar).toBeInTheDocument();
  });

  it('displays Recent Activity section on dashboard', () => {
    render(<App />);
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    expect(screen.getByText('System Status')).toBeInTheDocument();
  });

  it('shows System Online indicator', () => {
    render(<App />);
    expect(screen.getByText('System Online')).toBeInTheDocument();
  });

  it('shows API Connected status in top bar', () => {
    render(<App />);
    expect(screen.getByText('API Connected')).toBeInTheDocument();
  });
});

describe('Role separation: farmer vs APMC inspector', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#dashboard';
  });

  it('never asks the farmer for inspector name or certification ID', () => {
    window.location.hash = '#create-batch';
    render(<App />);

    // Farmer does NOT provide inspector info
    expect(screen.queryByText(/APMC Inspector Name/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/APMC Certification ID/i)).not.toBeInTheDocument();
    // Farmer only provides their declared grade (non-binding)
    expect(screen.getByText('Your Declared Grade')).toBeInTheDocument();
    expect(screen.queryByText('Avg Spoilage Risk')).not.toBeInTheDocument();
  });

  it('gates the inspector queue behind an inspector sign-in', () => {
    window.location.hash = '#apmc-inspector';
    render(<App />);

    // Inspector must sign in first
    expect(screen.getByRole('heading', { name: 'APMC Inspector Portal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign in as Inspector/i })).toBeInTheDocument();
    expect(screen.queryByText('Collection & Certification')).not.toBeInTheDocument();
  });

  it('creates a lot and shows it as CREATED with a stable QR label', async () => {
    // 1. Create batch as farmer
    window.location.hash = '#create-batch';
    const { rerender } = render(<App />);

    // Fill farmer fields only - no inspector fields
    fireEvent.change(screen.getByPlaceholderText('Enter crop name'), { target: { value: 'Tomatoes' } });
    fireEvent.change(screen.getByPlaceholderText('Enter weight in kg'), { target: { value: '250' } });
    fireEvent.change(screen.getByPlaceholderText('Enter farmer name'), { target: { value: 'Rajesh Patil' } });
    fireEvent.change(screen.getByPlaceholderText('Enter city, state (e.g., Nashik, Maharashtra)'), {
      target: { value: 'Nashik, Maharashtra' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Batch/i }));

    await screen.findByText(/Lot created/i);

    // Navigate to QR codes page
    window.location.hash = '#qr-codes';
    window.dispatchEvent(new Event('hashchange'));

    // Use findAllByText to wait for async content
    const batchElements = await screen.findAllByText(/BATCH-/);
    expect(batchElements.length).toBeGreaterThan(0);

    // A fresh lot is CREATED, not certified — the label asserts identity only.
    expect((await screen.findAllByText('CREATED')).length).toBeGreaterThan(0);
  });
});

describe('End-to-end: one lot through all four portals', () => {
  const go = (hash: string) => {
    act(() => {
      window.location.hash = hash;
      window.dispatchEvent(new Event('hashchange'));
    });
  };

  it('walks farm → APMC collection → certification → driver → retail receipt → passport', async () => {
    window.localStorage.clear();
    window.location.hash = '#create-batch';
    render(<App />);

    // --- 1. Farmer creates the lot ---
    fireEvent.change(screen.getByPlaceholderText('Enter crop name'), { target: { value: 'Grapes' } });
    fireEvent.change(screen.getByPlaceholderText('Enter weight in kg'), { target: { value: '120' } });
    fireEvent.change(screen.getByPlaceholderText('Enter farmer name'), { target: { value: 'Rajesh Patil' } });
    fireEvent.change(screen.getByPlaceholderText('Enter city, state (e.g., Nashik, Maharashtra)'), {
      target: { value: 'Nashik, Maharashtra' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Batch/i }));
    await screen.findByText(/Lot created/i);

    const lotId = screen.getAllByText(/^BATCH-/)[0].textContent as string;
    expect(lotId).toMatch(/^BATCH-/);

    // --- 2. APMC agent registers custody ---
    go('#apmc-inspector');
    fireEvent.change(screen.getByPlaceholderText('e.g., Sunil Deshmukh'), { target: { value: 'Sunil Deshmukh' } });
    fireEvent.change(screen.getByPlaceholderText('e.g., APMC-MH-2024-12345'), {
      target: { value: 'APMC-MH-2024-12345' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g., Nashik APMC, Pimpalgaon'), {
      target: { value: 'Nashik APMC' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign in as Inspector/i }));

    fireEvent.click(await screen.findByText(lotId));
    fireEvent.click(screen.getByRole('button', { name: /Register Collection/i }));
    await screen.findByText(/Custody registered/i);

    // --- 3. Inspector signs the grade ---
    fireEvent.click(screen.getByRole('button', { name: /Inspect now/i }));
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Sign & Certify Batch/i }));
    await screen.findByText(/Inspection signed/i);

    // --- 4. Driver picks up and logs a temperature ---
    go('#driver');
    fireEvent.change(screen.getByPlaceholderText('e.g. Imran Shaikh'), { target: { value: 'Imran Shaikh' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. MH-15-GQ-4471'), { target: { value: 'MH-15-GQ-4471' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. Sahyadri Cold Logistics'), {
      target: { value: 'Sahyadri Cold Logistics' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign in$/i }));

    fireEvent.click(await screen.findByText(lotId));
    fireEvent.change(screen.getByPlaceholderText('e.g. Nashik → Mumbai via NH-60'), {
      target: { value: 'Nashik → Mumbai via NH-60' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. FreshMart DC, Bhiwandi'), {
      target: { value: 'FreshMart DC, Bhiwandi' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Start Trip/i }));
    await screen.findByText(/Picked up by /i);

    fireEvent.change(screen.getByPlaceholderText('e.g. Sinnar toll plaza'), { target: { value: 'Sinnar toll plaza' } });
    fireEvent.click(screen.getByRole('button', { name: /Log Reading/i }));
    await screen.findByText('Sinnar toll plaza');

    // --- 5. Retailer confirms receipt ---
    go('#retail');
    fireEvent.change(screen.getByPlaceholderText('e.g. FreshMart Andheri'), { target: { value: 'FreshMart Andheri' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. FM-MUM-018'), { target: { value: 'FM-MUM-018' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. Priya Nair'), { target: { value: 'Priya Nair' } });
    fireEvent.click(screen.getByRole('button', { name: /^Sign in$/i }));

    fireEvent.click(await screen.findByText(lotId));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Receipt/i }));
    await screen.findByText(/Receipt confirmed/i);

    // --- 6. Consumer scans the same lot and sees the whole chain ---
    go(`#passport/${encodeURIComponent(lotId)}`);
    expect((await screen.findAllByText('DELIVERED')).length).toBeGreaterThan(0);
    await screen.findByText(/6 blocks on chain/);
    expect(screen.getByText(/FARM HARVEST/)).toBeInTheDocument();
    expect(screen.getByText(/APMC COLLECTION/)).toBeInTheDocument();
    expect(screen.getByText(/APMC INSPECTION/)).toBeInTheDocument();
    expect(screen.getByText(/DRIVER HANDOFF/)).toBeInTheDocument();
    expect(screen.getByText(/TRANSIT TELEMETRY/)).toBeInTheDocument();
    expect(screen.getByText(/RETAIL SHELF/)).toBeInTheDocument();
    expect(screen.getByText(/Sunil Deshmukh \(APMC Inspector\)/)).toBeInTheDocument();
    expect(screen.getByText(/Imran Shaikh \(Driver/)).toBeInTheDocument();
  });
});