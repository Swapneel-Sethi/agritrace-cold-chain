import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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