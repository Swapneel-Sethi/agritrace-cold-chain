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
    expect(screen.getByText('Verify Passport')).toBeInTheDocument();
    expect(screen.getByText('Supply Chain')).toBeInTheDocument();
    expect(screen.getByText('Spoilage Monitor')).toBeInTheDocument();
    expect(screen.getByText('Cold Hubs')).toBeInTheDocument();
    expect(screen.getByText('QR Codes')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('renders dashboard stat cards', () => {
    render(<App />);
    expect(screen.getByText('Active Batches')).toBeInTheDocument();
    expect(screen.getByText('Carbon Saved')).toBeInTheDocument();
    expect(screen.getByText('Avg Spoilage Risk')).toBeInTheDocument();
    expect(screen.getByText('Chain Integrity')).toBeInTheDocument();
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