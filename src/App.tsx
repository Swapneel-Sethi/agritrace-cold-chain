import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Package,
  ShieldCheck,
  Activity,
  BarChart3,
  MapPin,
  QrCode,
  Settings,
  Menu,
  X,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  BadgeCheck,
  ClipboardCheck,
  LogOut,
  Lock,
  ArrowRight,
  Copy,
  Check,
  Truck,
  Store,
  ScanLine,
  Thermometer,
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';

import {
  BatchPassport,
  BatchStatus,
  ProduceGrade,
  ProvenanceBlock,
  COLD_CHAIN_MAX_C,
  createGenesisBatch,
  recordApmcCollection,
  recordApmcInspection,
  recordDriverHandoff,
  recordTransitTelemetry,
  recordRetailReceipt,
  recordEmergencyRescue,
  verifyHashChainIntegrity,
  isApmcVerified,
  getBatchStatus,
  findStageBlock,
} from './lib/cryptoChain';
import { loadBatches, saveBatches, saveBatch } from './lib/batchStore';
import { CROP_PROFILES, calculateRemainingShelfLife } from './lib/spoilageKinetics';
import { calculateCarbonAudit } from './lib/carbonAudit';
import { VERIFIED_COLD_HUBS, findNearestRescueHub } from './lib/coldChainNetwork';

// ---------- Persistence (shared via Supabase; localStorage fallback) ----------
const INSPECTOR_KEY = 'agritrace.inspector.v1';
const DRIVER_KEY = 'agritrace.driver.v1';
const RETAIL_KEY = 'agritrace.retail.v1';

export interface InspectorSession {
  name: string;
  certificationId: string;
  market: string;
}

export interface DriverSession {
  name: string;
  vehicleNumber: string;
  transporter: string;
}

export interface RetailSession {
  storeName: string;
  storeId: string;
  receivedBy: string;
}

function loadSession<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function saveSession<T>(key: string, value: T | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked */
  }
}

function loadBatches(): BatchPassport[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BATCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInspector(): InspectorSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(INSPECTOR_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.name && parsed.certificationId ? parsed : null;
  } catch {
    return null;
  }
}

const formatDate = (iso: string) => new Date(iso).toLocaleString();

// ---------- Component: Sidebar ----------
function Sidebar({
  collapsed,
  onToggle,
  currentPath,
}: {
  collapsed: boolean;
  onToggle: () => void;
  currentPath: string;
}) {
  const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard', href: '#dashboard' },
    { icon: Package, label: 'Create Batch', href: '#create-batch' },
    { icon: BadgeCheck, label: 'APMC Inspector', href: '#apmc-inspector' },
    { icon: Truck, label: 'Driver Portal', href: '#driver' },
    { icon: Store, label: 'Retail Portal', href: '#retail' },
    { icon: ShieldCheck, label: 'Verify Passport', href: '#verify-passport' },
    { icon: Activity, label: 'Supply Chain', href: '#supply-chain' },
    { icon: BarChart3, label: 'Spoilage Monitor', href: '#spoilage-monitor' },
    { icon: MapPin, label: 'Cold Hubs', href: '#cold-hubs' },
    { icon: QrCode, label: 'QR Codes', href: '#qr-codes' },
    { icon: Settings, label: 'Settings', href: '#settings' },
  ];

  const isActive = (href: string) => {
    if (href === '#verify-passport') return currentPath === href || currentPath.startsWith('#passport/');
    return currentPath === href;
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 border-r border-[#232529] bg-[#0f1011] transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      <div className="flex items-center justify-between h-16 px-4 border-b border-[#232529]">
        <div className="flex items-center gap-2 font-bold text-lg tracking-tight">
          <div className="w-8 h-8 rounded bg-[#5e6ad2] flex items-center justify-center text-xs font-bold text-white">
            A
          </div>
          {!collapsed && <span className="text-white">AgriTrace</span>}
        </div>
        <button onClick={onToggle} className="p-2 hover:bg-[#161719] rounded-lg" aria-label="Toggle sidebar">
          {collapsed ? <ChevronRight size={20} /> : <X size={20} />}
        </button>
      </div>

      <nav className="flex-1 py-4 overflow-y-auto">
        {navItems.map((item) => (
          <a
            key={item.label}
            href={item.href}
            className={`flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors ${
              isActive(item.href)
                ? 'bg-[#161719] text-[#f7f8f8]'
                : 'text-[#8a8f98] hover:bg-[#161719] hover:text-[#f7f8f8]'
            } rounded-lg`}
          >
            <item.icon className="w-5 h-5" />
            {!collapsed && <span>{item.label}</span>}
          </a>
        ))}
      </nav>

      <div className="p-4 border-t border-[#232529]">
        {!collapsed && (
          <div className="flex items-center gap-3 px-4 py-2 text-xs text-[#62666d]">
            <div className="w-2 h-2 rounded-full bg-[#10b981]" />
            <span>System Online</span>
          </div>
        )}
      </div>
    </aside>
  );
}

// ---------- Component: TopBar ----------
function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between h-16 border-b border-[#232529] bg-[#08090a]/80 backdrop-blur px-6">
      <button onClick={onMenuClick} className="p-2 hover:bg-[#161719] rounded-lg text-[#8a8f98] hover:text-white">
        <Menu size={20} />
      </button>
      <div className="flex items-center gap-4">
        <div className="relative">
          <input
            type="text"
            placeholder="Search batches..."
            className="w-48 bg-[#0f1011] border border-[#232529] rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5e6ad2] text-white placeholder-[#62666d]"
          />
        </div>
        <div className="flex items-center gap-3 px-4 py-2 bg-[#161719] border border-[#232529] rounded-full text-xs text-[#f7f8f8]">
          <div className="w-2 h-2 rounded-full bg-[#10b981] animate-pulse" />
          <span>API Connected</span>
        </div>
      </div>
    </header>
  );
}

// ---------- Component: StatCard ----------
function StatCard({ title, value, delta, icon: Icon }: { title: string; value: string; delta?: string; icon: any }) {
  return (
    <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="w-8 h-8 rounded bg-[#161719] flex items-center justify-center text-[#5e6ad2]">
          <Icon className="w-5 h-5" />
        </div>
        <div className="w-8 h-8 rounded-full bg-[#232529] flex items-center justify-center text-[10px] text-[#62666d]">
          LIVE
        </div>
      </div>
      <p className="text-xs font-medium text-[#62666d] uppercase tracking-wider mb-1">{title}</p>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-bold text-[#f7f8f8]">{value}</span>
        {delta && <span className="text-xs font-medium text-[#10b981]">{delta}</span>}
      </div>
    </div>
  );
}

// ---------- Component: BatchStatusPill ----------
const STATUS_PILL_STYLES: Record<BatchStatus, { className: string; icon: 'ok' | 'wait' | 'info' }> = {
  CREATED: { className: 'bg-[#62666d]/10 text-[#8a8f98] border border-[#62666d]/30', icon: 'wait' },
  COLLECTED: { className: 'bg-[#5e6ad2]/10 text-[#8b95e8] border border-[#5e6ad2]/30', icon: 'info' },
  CERTIFIED: { className: 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/30', icon: 'ok' },
  IN_TRANSIT: { className: 'bg-[#f59e0b]/10 text-[#f59e0b] border border-[#f59e0b]/30', icon: 'info' },
  DELIVERED: { className: 'bg-[#06b6d4]/10 text-[#22d3ee] border border-[#06b6d4]/30', icon: 'ok' },
};

const STATUS_PILL_LABELS: Record<BatchStatus, string> = {
  CREATED: 'CREATED',
  COLLECTED: 'COLLECTED',
  CERTIFIED: 'APMC CERTIFIED',
  IN_TRANSIT: 'IN TRANSIT',
  DELIVERED: 'DELIVERED',
};

function BatchStatusPill({ status }: { status: BatchStatus }) {
  const style = STATUS_PILL_STYLES[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${style.className}`}>
      {style.icon === 'ok' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
      {STATUS_PILL_LABELS[status]}
    </span>
  );
}

// ---------- Page: Dashboard ----------
function Dashboard({ batches }: { batches: BatchPassport[] }) {
  const byStatus = (status: BatchStatus) => batches.filter((b) => getBatchStatus(b) === status).length;
  const certifiedCount = batches.filter(isApmcVerified).length;
  const inFlight = byStatus('IN_TRANSIT') + byStatus('CERTIFIED');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Dashboard</h1>
        <p className="text-[#8a8f98]">Cold-chain provenance at a glance.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Lots" value={String(batches.length)} delta="this session" icon={Package} />
        <StatCard
          title="Awaiting Collection"
          value={String(byStatus('CREATED'))}
          delta={byStatus('COLLECTED') > 0 ? `${byStatus('COLLECTED')} with inspector` : 'queue clear'}
          icon={ScanLine}
        />
        <StatCard
          title="APMC Certified"
          value={String(certifiedCount)}
          delta={inFlight > 0 ? `${inFlight} in the chain` : 'all clear'}
          icon={BadgeCheck}
        />
        <StatCard
          title="Delivered"
          value={String(byStatus('DELIVERED'))}
          delta={byStatus('IN_TRANSIT') > 0 ? `${byStatus('IN_TRANSIT')} in transit` : 'no trucks out'}
          icon={Truck}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0f1011] border border-[#232529] rounded-xl p-6">
          <h2 className="text-lg font-bold text-[#f7f8f8] mb-4">Recent Activity</h2>
          <div className="space-y-3">
            {batches.slice(0, 5).map((batch) => {
              const status = getBatchStatus(batch);
              return (
                <div key={batch.batchId} className="flex items-center gap-3 py-2 border-b border-[#161719]/50 last:border-0">
                  <div className={`w-2 h-2 rounded-full ${status === 'CREATED' ? 'bg-[#62666d]' : status === 'DELIVERED' ? 'bg-[#06b6d4]' : 'bg-[#10b981]'}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-[#f7f8f8] font-mono truncate">{batch.batchId}</p>
                    <p className="text-xs text-[#62666d]">
                      {batch.crop} · {batch.farmerName} · {batch.blocks.length} blocks
                    </p>
                  </div>
                  <BatchStatusPill status={status} />
                </div>
              );
            })}
            {batches.length === 0 && (
              <p className="text-sm text-[#62666d] py-6 text-center">
                No lots yet. Create one from the farmer portal.
              </p>
            )}
          </div>
        </div>

        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
          <h2 className="text-lg font-bold text-[#f7f8f8] mb-4">System Status</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#8a8f98]">Hash Chain API</span>
              <span className="text-xs text-[#10b981]">Online</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#8a8f98]">Spoilage Engine</span>
              <span className="text-xs text-[#10b981]">Operational</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#8a8f98]">Carbon Audit</span>
              <span className="text-xs text-[#10b981]">Connected</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#8a8f98]">Cold Hub Network</span>
              <span className="text-xs text-[#10b981]">6 hubs active</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#8a8f98]">APMC Signing Service</span>
              <span className="text-xs text-[#10b981]">Online</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Page: CreateBatch (FARMER PORTAL) ----------
function CreateBatch({ onBatchCreated }: { onBatchCreated: (passport: BatchPassport) => void }) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    crop: '',
    variety: '',
    weightKg: '',
    initialGrade: 'Grade A' as ProduceGrade,
    farmerName: '',
    farmLocationName: '',
    farmerPhone: '',
  });
  const [createdPassport, setCreatedPassport] = useState<BatchPassport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const batchId = `BATCH-${Date.now()}`;

      let farmCoords: [number, number] = [0, 0];

      // Geocode any location name using OpenStreetMap Nominatim (works for any city worldwide)
      if (typeof fetch !== 'undefined') {
        try {
          const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(form.farmLocationName)}&limit=1`,
            { headers: { 'Accept-Language': 'en', 'User-Agent': 'AgriTrace/1.0' } }
          );
          const geoData = await geoRes.json();
          if (geoData && geoData.length > 0) {
            farmCoords = [parseFloat(geoData[0].lat), parseFloat(geoData[0].lon)];
          } else {
            setError(`Could not find location "${form.farmLocationName}". Please enter a valid city or address.`);
            setLoading(false);
            return;
          }
        } catch {
          setError('Geocoding service unavailable. Please enter a valid location.');
          setLoading(false);
          return;
        }
      }

      const passport = await createGenesisBatch({
        batchId,
        crop: form.crop,
        variety: form.variety,
        weightKg: parseFloat(form.weightKg),
        initialGrade: form.initialGrade,
        farmerName: form.farmerName,
        farmerPhone: form.farmerPhone,
        farmLocationName: form.farmLocationName,
        farmCoords,
      });
      setCreatedPassport(passport);
      onBatchCreated(passport);
    } catch (err) {
      setError('Failed to create batch passport. Please check your inputs.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setCreatedPassport(null);
    setForm({
      crop: '',
      variety: '',
      weightKg: '',
      initialGrade: 'Grade A',
      farmerName: '',
      farmLocationName: '',
      farmerPhone: '',
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Package className="w-4 h-4 text-[#5e6ad2]" />
          <span className="text-xs font-medium text-[#5e6ad2] uppercase tracking-wider">Farmer Portal</span>
        </div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Create Batch Passport</h1>
        <p className="text-[#8a8f98]">Register a new farm batch into the tamper-proof hash chain.</p>
      </div>

      {createdPassport && (
        <div className="bg-[#0f1011] border border-[#10b981]/30 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <CheckCircle2 className="w-5 h-5 text-[#10b981]" />
            <span className="font-medium text-[#f7f8f8]">
              Lot created — this ID and its QR label never change
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#62666d] uppercase">Lot ID</p>
              <p className="font-mono text-[#f7f8f8]">{createdPassport.batchId}</p>
            </div>
            <div>
              <p className="text-xs text-[#62666d] uppercase">Farm ID</p>
              <p className="font-mono text-[#f7f8f8]">{createdPassport.farmId}</p>
            </div>
            <div>
              <p className="text-xs font-[#62666d] uppercase text-[#62666d]">Crop</p>
              <p className="text-[#f7f8f8]">
                {createdPassport.crop} {createdPassport.variety ? `· ${createdPassport.variety}` : ''}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#62666d] uppercase">Status</p>
              <div className="mt-1">
                <BatchStatusPill status={getBatchStatus(createdPassport)} />
              </div>
            </div>
            <div className="md:col-span-2">
              <p className="text-xs text-[#62666d] uppercase">Genesis Block Hash</p>
              <p className="font-mono text-xs text-[#f7f8f8] truncate">{createdPassport.blocks[0].hash}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 mt-5">
            <a
              href="#qr-codes"
              className="inline-flex items-center gap-2 bg-[#5e6ad2] hover:bg-[#4a56b8] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              <QrCode className="w-4 h-4" />
              Print lot QR label
            </a>
            <button
              onClick={resetForm}
              className="inline-flex items-center gap-2 border border-[#232529] hover:bg-[#161719] text-[#f7f8f8] px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              Create another batch
            </button>
          </div>
          <p className="mt-4 text-xs text-[#62666d]">
            Hand this label to the APMC collection agent. The QR points at this lot's passport — every later
            handoff is added behind that link, so the sticker is printed once and never replaced.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-4">
        {error && (
          <div className="p-3 rounded bg-[#f43f5e]/10 border border-[#f43f5e]/20 text-sm text-[#f43f5e]">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98] uppercase">Crop</label>
            <input
              name="crop"
              value={form.crop}
              onChange={(e) => setForm({ ...form, crop: e.target.value })}
              placeholder="Enter crop name"
              required
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98] uppercase">Variety</label>
            <input
              name="variety"
              value={form.variety}
              onChange={(e) => setForm({ ...form, variety: e.target.value })}
              placeholder="Enter variety"
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98] uppercase">Weight (kg)</label>
            <input
              name="weightKg"
              type="number"
              value={form.weightKg}
              onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
              placeholder="Enter weight in kg"
              required
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98] uppercase">Your Declared Grade</label>
            <select
              name="initialGrade"
              value={form.initialGrade}
              onChange={(e) => setForm({ ...form, initialGrade: e.target.value as ProduceGrade })}
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            >
              <option value="Grade A">Grade A</option>
              <option value="Grade B">Grade B</option>
              <option value="Grade C">Grade C</option>
            </select>
            <p className="text-xs text-[#62666d]">Non-binding — the APMC inspector sets the certified grade.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98] uppercase">Farmer Name</label>
            <input
              name="farmerName"
              value={form.farmerName}
              onChange={(e) => setForm({ ...form, farmerName: e.target.value })}
              placeholder="Enter farmer name"
              required
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98] uppercase">Farmer Phone</label>
            <input
              name="farmerPhone"
              value={form.farmerPhone}
              onChange={(e) => setForm({ ...form, farmerPhone: e.target.value })}
              placeholder="Enter phone number"
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Farm Location</label>
          <input
            name="farmLocationName"
            value={form.farmLocationName}
            onChange={(e) => setForm({ ...form, farmLocationName: e.target.value })}
            placeholder="Enter city, state (e.g., Nashik, Maharashtra)"
            required
            className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
          />
          <p className="text-xs text-[#62666d]">Coordinates will be auto-filled based on location</p>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#5e6ad2] hover:bg-[#4a56b8] disabled:bg-[#2e3035] text-white font-medium py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Package className="w-4 h-4" />}
          <span>Create Batch</span>
        </button>
      </form>
    </div>
  );
}

// ---------- Page: APMC Inspector (MIDDLEMAN PORTAL) ----------
function InspectorSignIn({ onSignIn }: { onSignIn: (session: InspectorSession) => void }) {
  const [form, setForm] = useState({ name: '', certificationId: '', market: '' });
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.certificationId.trim() || !form.market.trim()) {
      setError('All fields are required.');
      return;
    }
    if (form.certificationId.trim().length < 4) {
      setError('Enter a valid APMC certification ID.');
      return;
    }
    setError(null);
    onSignIn({
      name: form.name.trim(),
      certificationId: form.certificationId.trim(),
      market: form.market.trim(),
    });
  };

  return (
    <div className="max-w-lg mx-auto">
      <div className="text-center mb-6">
        <div className="w-14 h-14 rounded-2xl bg-[#5e6ad2]/10 border border-[#5e6ad2]/30 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-7 h-7 text-[#5e6ad2]" />
        </div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">APMC Inspector Portal</h1>
        <p className="text-[#8a8f98] mt-1">
          Restricted to licensed APMC inspectors. Farmers cannot certify their own produce.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-4">
        {error && (
          <div className="p-3 rounded bg-[#f43f5e]/10 border border-[#f43f5e]/20 text-sm text-[#f43f5e]">{error}</div>
        )}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Inspector Full Name</label>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g., Sunil Deshmukh"
            required
            className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">APMC Certification ID</label>
          <input
            value={form.certificationId}
            onChange={(e) => setForm({ ...form, certificationId: e.target.value })}
            placeholder="e.g., APMC-MH-2024-12345"
            required
            className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">APMC Market / Yard</label>
          <input
            value={form.market}
            onChange={(e) => setForm({ ...form, market: e.target.value })}
            placeholder="e.g., Nashik APMC, Pimpalgaon"
            required
            className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
          />
        </div>
        <button
          type="submit"
          className="w-full bg-[#5e6ad2] hover:bg-[#4a56b8] text-white font-medium py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <BadgeCheck className="w-4 h-4" />
          Sign in as Inspector
        </button>
        <p className="text-xs text-[#62666d]">
          Demo build: identity is verified against the local inspector registry. In production this is an APMC-issued login.
        </p>
      </form>
    </div>
  );
}

function InspectionPanel({
  batch,
  inspector,
  onCertified,
}: {
  batch: BatchPassport;
  inspector: InspectorSession;
  onCertified: (passport: BatchPassport) => void;
}) {
  const [finalGrade, setFinalGrade] = useState<ProduceGrade>(batch.initialGrade);
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleCertify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed) {
      setError('Confirm that you physically inspected this batch before signing.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const updated = await recordApmcInspection(batch, {
        inspectorName: inspector.name,
        certificationId: inspector.certificationId,
        market: inspector.market,
        finalGrade,
        notes,
      });
      onCertified(updated);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sign the inspection.');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="bg-[#0f1011] border border-[#10b981]/30 rounded-xl p-6">
        <div className="flex items-center gap-3 mb-2">
          <CheckCircle2 className="w-5 h-5 text-[#10b981]" />
          <h2 className="text-lg font-bold text-[#f7f8f8]">Inspection signed</h2>
        </div>
        <p className="text-sm text-[#8a8f98]">
          {batch.batchId} is now APMC-certified. The same lot QR label resolves to your signed grade — nothing is
          reprinted. The lot is now ready for driver pickup.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleCertify} className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-[#f7f8f8]">{batch.batchId}</h2>
        <p className="text-sm text-[#8a8f98]">
          {batch.crop} {batch.variety ? `· ${batch.variety}` : ''} · {batch.weightKg} kg
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        <div className="p-3 rounded bg-[#08090a] border border-[#161719]">
          <p className="text-xs text-[#62666d] uppercase">Farmer</p>
          <p className="text-[#f7f8f8]">{batch.farmerName}</p>
        </div>
        <div className="p-3 rounded bg-[#08090a] border border-[#161719]">
          <p className="text-xs text-[#62666d] uppercase">Farm Location</p>
          <p className="text-[#f7f8f8]">{batch.blocks[0].location.name}</p>
        </div>
        <div className="p-3 rounded bg-[#08090a] border border-[#161719]">
          <p className="text-xs text-[#62666d] uppercase">Farmer-Declared Grade</p>
          <p className="text-[#f7f8f8]">{batch.initialGrade}</p>
        </div>
        <div className="p-3 rounded bg-[#08090a] border border-[#161719]">
          <p className="text-xs text-[#62666d] uppercase">Harvested</p>
          <p className="text-[#f7f8f8]">{formatDate(batch.createdAt)}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded bg-[#f43f5e]/10 border border-[#f43f5e]/20 text-sm text-[#f43f5e]">{error}</div>
      )}

      <div className="space-y-2">
        <label className="text-xs font-medium text-[#8a8f98] uppercase">Certified Grade</label>
        <select
          value={finalGrade}
          onChange={(e) => setFinalGrade(e.target.value as ProduceGrade)}
          className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
        >
          <option value="Grade A">Grade A</option>
          <option value="Grade B">Grade B</option>
          <option value="Grade C">Grade C</option>
        </select>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-[#8a8f98] uppercase">Inspection Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Moisture, damage, size, grading remarks..."
          className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
        />
      </div>

      <label className="flex items-start gap-3 p-3 rounded bg-[#08090a] border border-[#161719] cursor-pointer">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-0.5 accent-[#5e6ad2]"
        />
        <span className="text-sm text-[#8a8f98]">
          I physically inspected this batch and confirm the grade above. Signing adds an immutable block to the chain as{' '}
          <span className="text-[#f7f8f8]">
            {inspector.name} · {inspector.certificationId}
          </span>
          .
        </span>
      </label>

      <button
        type="submit"
        disabled={busy}
        className="w-full bg-[#10b981] hover:bg-[#0d9668] disabled:bg-[#2e3035] text-[#04120c] font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <BadgeCheck className="w-4 h-4" />}
        Sign &amp; Certify Batch
      </button>
    </form>
  );
}

// ---------- Component: CollectionForm ----------
function CollectionForm({
  batch,
  inspector,
  onCollected,
}: {
  batch: BatchPassport;
  inspector: InspectorSession;
  onCollected: (passport: BatchPassport) => void;
}) {
  const [collectorName, setCollectorName] = useState(inspector.name);
  const [collectorId, setCollectorId] = useState(inspector.certificationId);
  const [weight, setWeight] = useState(String(batch.weightKg));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const updated = await recordApmcCollection(batch, {
        collectorName,
        collectorId,
        market: inspector.market,
        weightAcceptedKg: Number(weight),
        locationName: batch.blocks[0].location.name,
      });
      onCollected(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register the collection.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]';

  return (
    <form onSubmit={handleSubmit} className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-[#f7f8f8]">{batch.batchId}</h2>
        <p className="text-sm text-[#8a8f98]">
          {batch.crop} {batch.variety ? `· ${batch.variety}` : ''} · {batch.weightKg} kg · {batch.farmerName}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        <div className="p-3 rounded bg-[#08090a] border border-[#161719]">
          <p className="text-xs text-[#62666d] uppercase">Farmer</p>
          <p className="text-[#f7f8f8]">{batch.farmerName}</p>
        </div>
        <div className="p-3 rounded bg-[#08090a] border border-[#161719]">
          <p className="text-xs text-[#62666d] uppercase">Pickup Location</p>
          <p className="text-[#f7f8f8]">{batch.blocks[0].location.name}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded bg-[#f43f5e]/10 border border-[#f43f5e]/20 text-sm text-[#f43f5e]">{error}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Collector Name</label>
          <input value={collectorName} onChange={(e) => setCollectorName(e.target.value)} className={inputClass} />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Collector ID</label>
          <input value={collectorId} onChange={(e) => setCollectorId(e.target.value)} className={inputClass} />
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-[#8a8f98] uppercase">Weight Accepted (kg)</label>
        <input
          type="number"
          min="0"
          step="0.1"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          className={inputClass}
        />
      </div>

      <p className="text-xs text-[#62666d]">
        Registering custody appends a handoff block to this lot. The lot ID and its printed QR label do not change.
      </p>

      <button
        type="submit"
        disabled={busy}
        className="w-full bg-[#5e6ad2] hover:bg-[#4a56b8] disabled:bg-[#2e3035] text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />}
        Register Collection
      </button>
    </form>
  );
}

function ApmcInspector({
  batches,
  inspector,
  onSignIn,
  onSignOut,
  onUpdated,
}: {
  batches: BatchPassport[];
  inspector: InspectorSession | null;
  onSignIn: (session: InspectorSession) => void;
  onSignOut: () => void;
  onUpdated: (passport: BatchPassport) => void;
}) {
  const [tab, setTab] = useState<'collect' | 'inspect'>('collect');
  const [collectId, setCollectId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ kind: 'collected' | 'certified'; batch: BatchPassport } | null>(null);

  if (!inspector) {
    return <InspectorSignIn onSignIn={onSignIn} />;
  }

  const awaitingCollection = batches.filter((b) => getBatchStatus(b) === 'CREATED');
  const awaitingInspection = batches.filter((b) => getBatchStatus(b) === 'COLLECTED');
  const certified = batches.filter(isApmcVerified);

  const collectBatch = awaitingCollection.find((b) => b.batchId === collectId) ?? null;
  const inspectBatch = awaitingInspection.find((b) => b.batchId === selectedId) ?? null;

  const tabClass = (active: boolean) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
      active ? 'bg-[#161719] text-[#f7f8f8] border border-[#5e6ad2]' : 'text-[#8a8f98] hover:text-white border border-transparent'
    }`;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BadgeCheck className="w-4 h-4 text-[#10b981]" />
            <span className="text-xs font-medium text-[#10b981] uppercase tracking-wider">APMC Inspector Portal</span>
          </div>
          <h1 className="text-2xl font-bold text-[#f7f8f8]">Collection &amp; Certification</h1>
          <p className="text-[#8a8f98]">Take custody of the lot, then sign the grade onto its chain.</p>
        </div>
        <div className="flex items-center gap-3 bg-[#0f1011] border border-[#232529] rounded-xl px-4 py-3">
          <div className="w-9 h-9 rounded-full bg-[#10b981]/10 border border-[#10b981]/30 flex items-center justify-center text-[#10b981] text-sm font-bold">
            {inspector.name.charAt(0).toUpperCase()}
          </div>
          <div className="text-sm">
            <p className="text-[#f7f8f8] font-medium">{inspector.name}</p>
            <p className="text-xs text-[#62666d]">
              {inspector.certificationId} · {inspector.market}
            </p>
          </div>
          <button
            onClick={onSignOut}
            title="Sign out"
            className="ml-2 p-2 rounded-lg text-[#8a8f98] hover:bg-[#161719] hover:text-white"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
          <p className="text-xs text-[#62666d] uppercase tracking-wider">Awaiting Collection</p>
          <p className="text-2xl font-bold text-[#8a8f98] mt-1">{awaitingCollection.length}</p>
        </div>
        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
          <p className="text-xs text-[#62666d] uppercase tracking-wider">Awaiting Inspection</p>
          <p className="text-2xl font-bold text-[#f59e0b] mt-1">{awaitingInspection.length}</p>
        </div>
        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
          <p className="text-xs text-[#62666d] uppercase tracking-wider">Certified By You</p>
          <p className="text-2xl font-bold text-[#10b981] mt-1">
            {certified.filter((b) => b.apmcVerification?.certificationId === inspector.certificationId).length}
          </p>
        </div>
      </div>

      {flash && (
        <div className="flex flex-wrap items-start justify-between gap-3 bg-[#10b981]/5 border border-[#10b981]/30 rounded-xl p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#10b981] mt-0.5" />
            <div>
              <p className="font-medium text-[#f7f8f8]">
                {flash.kind === 'collected' ? 'Custody registered' : 'Inspection signed'}
              </p>
              <p className="text-sm text-[#8a8f98]">
                {flash.kind === 'collected'
                  ? `${flash.batch.batchId} is now in APMC custody and ready for inspection.`
                  : `${flash.batch.batchId} is APMC-certified. The same QR label now resolves to the signed grade.`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {flash.kind === 'collected' && (
              <button
                onClick={() => {
                  setTab('inspect');
                  setSelectedId(flash.batch.batchId);
                  setFlash(null);
                }}
                className="text-xs text-[#f7f8f8] px-3 py-1.5 rounded-lg bg-[#5e6ad2] hover:bg-[#4a56b8]"
              >
                Inspect now
              </button>
            )}
            <button
              onClick={() => setFlash(null)}
              className="text-xs text-[#8a8f98] hover:text-white px-3 py-1.5 rounded-lg border border-[#232529] hover:bg-[#161719]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button onClick={() => setTab('collect')} className={tabClass(tab === 'collect')}>
          1 · Collect
        </button>
        <button onClick={() => setTab('inspect')} className={tabClass(tab === 'inspect')}>
          2 · Inspect &amp; Certify
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-80 flex-shrink-0">
          <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">
            {tab === 'collect' ? 'Lots awaiting collection' : 'Lots in custody'}
          </h3>
          <div className="space-y-2 max-h-[520px] overflow-y-auto">
            {(tab === 'collect' ? awaitingCollection : awaitingInspection).map((b) => {
              const activeId = tab === 'collect' ? collectId : selectedId;
              return (
                <button
                  key={b.batchId}
                  onClick={() => (tab === 'collect' ? setCollectId(b.batchId) : setSelectedId(b.batchId))}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    activeId === b.batchId
                      ? 'bg-[#161719] border-[#5e6ad2]'
                      : 'bg-[#0f1011] border-[#232529] hover:border-[#3a3d44]'
                  }`}
                >
                  <p className="text-sm font-mono text-[#f7f8f8]">{b.batchId}</p>
                  <p className="text-xs text-[#62666d]">
                    {b.crop} · {b.weightKg} kg
                  </p>
                  <p className="text-xs text-[#8a8f98] mt-1">
                    {b.farmerName} · {b.blocks[0].location.name}
                  </p>
                </button>
              );
            })}
            {(tab === 'collect' ? awaitingCollection : awaitingInspection).length === 0 && (
              <div className="p-4 rounded-lg bg-[#0f1011] border border-[#232529] text-sm text-[#62666d]">
                {tab === 'collect'
                  ? 'No lots waiting for collection.'
                  : 'Queue is clear. Nothing waiting for inspection.'}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          {tab === 'collect' ? (
            collectBatch ? (
              <CollectionForm
                key={collectBatch.batchId}
                batch={collectBatch}
                inspector={inspector}
                onCollected={(updated) => {
                  onUpdated(updated);
                  setFlash({ kind: 'collected', batch: updated });
                  setCollectId(null);
                }}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-80 bg-[#0f1011] rounded-xl border border-[#232529] text-center px-6">
                <ScanLine className="w-12 h-12 text-[#232529] mb-3" />
                <p className="text-[#62666d]">
                  Select a lot the farmer handed over. Registering it records the custody transfer on the chain.
                </p>
              </div>
            )
          ) : inspectBatch ? (
            <InspectionPanel
              key={inspectBatch.batchId}
              batch={inspectBatch}
              inspector={inspector}
              onCertified={(updated) => {
                onUpdated(updated);
                setFlash({ kind: 'certified', batch: updated });
                setSelectedId(null);
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-80 bg-[#0f1011] rounded-xl border border-[#232529] text-center px-6">
              <ClipboardCheck className="w-12 h-12 text-[#232529] mb-3" />
              <p className="text-[#62666d]">
                Select a lot in custody to inspect it. You will sign the certification with your APMC ID.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
        <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-4">Certified Lots</h3>
        {certified.length === 0 ? (
          <p className="text-sm text-[#62666d]">No lots certified yet.</p>
        ) : (
          <div className="space-y-2">
            {certified.map((b) => (
              <div
                key={b.batchId}
                className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#08090a] rounded border border-[#161719]/60"
              >
                <div>
                  <p className="text-sm font-mono text-[#f7f8f8]">{b.batchId}</p>
                  <p className="text-xs text-[#62666d]">
                    {b.crop} · {b.apmcVerification?.finalGrade} · {b.apmcVerification?.market}
                  </p>
                </div>
                <div className="text-right">
                  <BatchStatusPill status={getBatchStatus(b)} />
                  <p className="text-[10px] text-[#62666d] mt-1">
                    {b.apmcVerification ? formatDate(b.apmcVerification.verifiedAt) : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Page: Driver Portal ----------
function DriverSignIn({ onSignIn }: { onSignIn: (session: DriverSession) => void }) {
  const [form, setForm] = useState({ name: '', vehicleNumber: '', transporter: '' });
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    'w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.vehicleNumber.trim() || !form.transporter.trim()) {
      setError('Driver name, vehicle number and transporter are required.');
      return;
    }
    onSignIn({
      name: form.name.trim(),
      vehicleNumber: form.vehicleNumber.trim(),
      transporter: form.transporter.trim(),
    });
  };

  return (
    <div className="max-w-md mx-auto">
      <div className="flex items-center gap-2 mb-1">
        <Truck className="w-4 h-4 text-[#3b82f6]" />
        <span className="text-xs font-medium text-[#3b82f6] uppercase tracking-wider">Driver Portal</span>
      </div>
      <h1 className="text-2xl font-bold text-[#f7f8f8]">Sign in to move a lot</h1>
      <p className="text-[#8a8f98] mb-6">Your identity is written into every transport block you sign.</p>

      <form onSubmit={handleSubmit} className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-4">
        {error && (
          <div className="p-3 rounded bg-[#f43f5e]/10 border border-[#f43f5e]/20 text-sm text-[#f43f5e]">{error}</div>
        )}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Driver Name</label>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Imran Shaikh"
            className={inputClass}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Vehicle Number</label>
          <input
            value={form.vehicleNumber}
            onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
            placeholder="e.g. MH-15-GQ-4471"
            className={inputClass}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Transporter</label>
          <input
            value={form.transporter}
            onChange={(e) => setForm({ ...form, transporter: e.target.value })}
            placeholder="e.g. Sahyadri Cold Logistics"
            className={inputClass}
          />
        </div>
        <button
          type="submit"
          className="w-full bg-[#5e6ad2] hover:bg-[#4a56b8] text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <Truck className="w-4 h-4" />
          Sign in
        </button>
      </form>
    </div>
  );
}

// ---------- Error boundary for map (Leaflet crashes in jsdom/test) ----------
class MapErrorBoundary extends React.Component<any, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError(_: Error) {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="h-64 bg-[#08090a] border border-[#232529] rounded-lg flex items-center justify-center p-4">
          <p className="text-[#62666d] text-sm">Live map unavailable in test environment</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function DriverPortal({
  batches,
  onUpdated,
}: {
  batches: BatchPassport[];
  onUpdated: (passport: BatchPassport) => void;
}) {
  const [session, setSession] = useState<DriverSession | null>(() => loadSession<DriverSession>(DRIVER_KEY));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [route, setRoute] = useState('');
  const [destination, setDestination] = useState('');
  const [checkpoint, setCheckpoint] = useState('');
  const [temperature, setTemperature] = useState('4');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [simulationInterval, setSimulationInterval] = useState<ReturnType<typeof setInterval> | null>(null);
  const [breachAlert, setBreachAlert] = useState<{
    temperature: number;
    location: string;
    hub: ReturnType<typeof findNearestRescueHub>['hub'];
    distanceKm: number;
    estimatedMinutes: number;
  } | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [tripRoute, setTripRoute] = useState<Array<{ lat: number; lng: number }>>([]);

  const ready = batches.filter((b) => getBatchStatus(b) === 'CERTIFIED');
  const onRoad = batches.filter((b) => getBatchStatus(b) === 'IN_TRANSIT');
  const selected = [...ready, ...onRoad].find((b) => b.batchId === selectedId) ?? null;
  const selectedStatus = selected ? getBatchStatus(selected) : null;
  const readings = selected ? selected.blocks.filter((b) => b.stage === 'TRANSIT_TELEMETRY') : [];

  if (!session) {
    return (
      <DriverSignIn
        onSignIn={(s) => {
          setSession(s);
          saveSession(DRIVER_KEY, s);
        }}
      />
    );
  }

  const inputClass =
    'w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]';

  const signOut = () => {
    setSession(null);
    saveSession(DRIVER_KEY, null);
    setSelectedId(null);
  };

  const handlePickup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setBusy(true);
    try {
      const updated = await recordDriverHandoff(selected, {
        driverName: session.name,
        vehicleNumber: session.vehicleNumber,
        transporter: session.transporter,
        route,
        destination,
      });
      onUpdated(updated);
      setFlash(`${selected.batchId} picked up. Temperature readings can now be logged.`);

      // Set farm as origin
      setMapCenter({ lat: selected.farmCoordinates[0], lng: selected.farmCoordinates[1] });
      setTripRoute([
        { lat: selected.farmCoordinates[0], lng: selected.farmCoordinates[1] },
        { lat: selected.farmCoordinates[0] + 0.5, lng: selected.farmCoordinates[1] + 0.5 },
      ]);

      // Geocode destination for accurate map position (skip in test/jsdom env)
      if (typeof fetch !== 'undefined' && typeof navigator !== 'undefined' && !/jsdom/i.test(navigator.userAgent)) {
        try {
          const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(destination)}&limit=1`,
            { headers: { 'Accept-Language': 'en', 'User-Agent': 'AgriTrace/1.0' } }
          );
          const geoData = await geoRes.json();
          if (geoData && geoData.length > 0) {
            const geoLat = parseFloat(geoData[0].lat);
            const geoLon = parseFloat(geoData[0].lon);
            setMapCenter({ lat: geoLat, lng: geoLon });
            setTripRoute([
              { lat: selected.farmCoordinates[0], lng: selected.farmCoordinates[1] },
              { lat: geoLat, lng: geoLon },
            ]);
          }
        } catch {
          /* geocoding failed - map uses offset fallback */
        }
      }

      setRoute('');
      setDestination('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record the pickup.');
    } finally {
      setBusy(false);
    }
  };
  const handleReading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setBusy(true);
    try {
      const updated = await recordTransitTelemetry(selected, {
        temperatureC: Number(temperature),
        locationName: checkpoint,
      });
      onUpdated(updated);
      setCheckpoint('');

      // Check for temperature breach and auto-reroute to nearest cold storage hub
      const tempC = Number(temperature);
      if (tempC > COLD_CHAIN_MAX_C && !breachAlert) {
        const weight = selected.weightKg;
        const rescue = findNearestRescueHub(selected.farmCoordinates[0], selected.farmCoordinates[1], weight);
        setBreachAlert({
          temperature: tempC,
          location: checkpoint,
          hub: rescue.hub,
          distanceKm: rescue.distanceKm,
          estimatedMinutes: rescue.estimatedMinutes,
        });

        // Auto-reroute: append EMERGENCY_RESCUE block immediately
        try {
          const rescued = await recordEmergencyRescue(selected, {
            breachTemperatureC: tempC,
            breachLocationName: checkpoint,
            hubId: rescue.hub.id,
            hubName: rescue.hub.name,
            hubCity: rescue.hub.city,
            distanceKm: rescue.distanceKm,
            estimatedMinutes: rescue.estimatedMinutes,
            reason: `Temperature breach at ${tempC}°C. Cold-chain ceiling is ${COLD_CHAIN_MAX_C}°C. Auto-rerouted to ${rescue.hub.name}.`,
          });
          onUpdated(rescued);
          setMapCenter({ lat: rescue.hub.latitude, lng: rescue.hub.longitude });
          setTripRoute([
            { lat: selected.farmCoordinates[0], lng: selected.farmCoordinates[1] },
            { lat: rescue.hub.latitude, lng: rescue.hub.longitude },
          ]);
          setFlash(`🚨 Cold-chain breach at ${checkpoint}: ${tempC}°C. Auto-rerouted to ${rescue.hub.name}, ${rescue.hub.city} (${rescue.distanceKm} km, ~${rescue.estimatedMinutes} min).`);
          setBreachAlert(null);
        } catch (err) {
          setFlash(`⚠️ Cold-chain breach at ${checkpoint}: ${tempC}°C. Rerouting to ${rescue.hub.name}.`);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log the reading.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartSimulation = async () => {
    if (!selected) return;
    setError(null);
    setBreachAlert(null);
    setSimulating(true);

    let currentTemp = Number(temperature) || 4;
    let checkpointIndex = 0;
    const checkpoints = ['Sinnar toll plaza', 'Igatpuri ghat section', 'Nashik bypass', 'Thane toll', 'Bhiwandi entry'];

    const interval = setInterval(async () => {
      if (!simulating) return;

      currentTemp += Math.random() * 0.8 + 0.2;
      const lat = selected.farmCoordinates[0] + (Math.random() - 0.5) * 0.1;
      const lon = selected.farmCoordinates[1] + (Math.random() - 0.5) * 0.1;
      const location = checkpoints[checkpointIndex % checkpoints.length];
      checkpointIndex++;

      try {
        const updated = await recordTransitTelemetry(selected, {
          temperatureC: Math.round(currentTemp * 10) / 10,
          locationName: location,
        });
        onUpdated(updated);

        if (Math.round(currentTemp * 10) / 10 > COLD_CHAIN_MAX_C && !breachAlert) {
          setSimulating(false);
          if (interval) clearInterval(interval);
          setSimulationInterval(null);

          const weight = selected.weightKg;
          const rescue = findNearestRescueHub(lat, lon, weight);
          setBreachAlert({
            temperature: Math.round(currentTemp * 10) / 10,
            location,
            hub: rescue.hub,
            distanceKm: rescue.distanceKm,
            estimatedMinutes: rescue.estimatedMinutes,
          });

          // Auto-reroute: append EMERGENCY_RESCUE block immediately
          try {
            const updated = await recordEmergencyRescue(selected, {
              breachTemperatureC: Math.round(currentTemp * 10) / 10,
              breachLocationName: location,
              hubId: rescue.hub.id,
              hubName: rescue.hub.name,
              hubCity: rescue.hub.city,
              distanceKm: rescue.distanceKm,
              estimatedMinutes: rescue.estimatedMinutes,
              reason: `Temperature breach at ${Math.round(currentTemp * 10) / 10}°C. Cold-chain ceiling is ${COLD_CHAIN_MAX_C}°C. Auto-rerouted to ${rescue.hub.name}.`,
            });
            onUpdated(updated);
            setFlash(`🚨 Cold-chain breach at ${location}: ${currentTemp.toFixed(1)}°C. Auto-rerouted to ${rescue.hub.name}, ${rescue.hub.city} (${rescue.distanceKm} km, ~${rescue.estimatedMinutes} min).`);
            setBreachAlert(null);
          } catch (err) {
            setFlash(`⚠️ Cold-chain breach at ${location}: ${currentTemp.toFixed(1)}°C. Rerouting to ${rescue.hub.name}.`);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Simulation failed.');
        setSimulating(false);
        if (interval) clearInterval(interval);
        setSimulationInterval(null);
      }
    }, 3000);

    setSimulationInterval(interval);
    setFlash('IoT simulation started. Temperature sensor streaming…');
  };

  const handleStopSimulation = () => {
    setSimulating(false);
    if (simulationInterval) clearInterval(simulationInterval);
    setSimulationInterval(null);
    setFlash('IoT simulation stopped.');
  };

  const handleEmergencyRescue = async () => {
    if (!selected || !breachAlert) return;
    setError(null);
    setBusy(true);
    try {
      const updated = await recordEmergencyRescue(selected, {
        breachTemperatureC: breachAlert.temperature,
        breachLocationName: breachAlert.location,
        hubId: breachAlert.hub.id,
        hubName: breachAlert.hub.name,
        hubCity: breachAlert.hub.city,
        distanceKm: breachAlert.distanceKm,
        estimatedMinutes: breachAlert.estimatedMinutes,
        reason: `Temperature breach at ${breachAlert.temperature}°C. Cold-chain ceiling is ${COLD_CHAIN_MAX_C}°C.`,
      });
      onUpdated(updated);
      // Center map on rescue hub
      setMapCenter({ lat: breachAlert.hub.latitude, lng: breachAlert.hub.longitude });
      setTripRoute([
        { lat: selected.farmCoordinates[0], lng: selected.farmCoordinates[1] },
        { lat: breachAlert.hub.latitude, lng: breachAlert.hub.longitude },
      ]);
      setFlash(`🚨 Rerouted to ${breachAlert.hub.name}, ${breachAlert.hub.city}. Distance: ${breachAlert.distanceKm} km (~${breachAlert.estimatedMinutes} min).`);
      setBreachAlert(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rescue failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Truck className="w-4 h-4 text-[#3b82f6]" />
            <span className="text-xs font-medium text-[#3b82f6] uppercase tracking-wider">Driver Portal</span>
          </div>
          <h1 className="text-2xl font-bold text-[#f7f8f8]">Transport</h1>
          <p className="text-[#8a8f98]">Scan the lot label, then log the cold-chain leg.</p>
        </div>
        <div className="flex items-center gap-3 bg-[#0f1011] border border-[#232529] rounded-xl px-4 py-3">
          <div className="w-9 h-9 rounded-full bg-[#3b82f6]/10 border border-[#3b82f6]/30 flex items-center justify-center text-[#3b82f6] text-sm font-bold">
            {session.name.charAt(0).toUpperCase()}
          </div>
          <div className="text-sm">
            <p className="text-[#f7f8f8] font-medium">{session.name}</p>
            <p className="text-xs text-[#62666d]">
              {session.vehicleNumber} · {session.transporter}
            </p>
          </div>
          <button
            onClick={signOut}
            title="Sign out"
            className="ml-2 p-2 rounded-lg text-[#8a8f98] hover:bg-[#161719] hover:text-white"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {flash && (
        <div className="flex items-start justify-between gap-3 bg-[#10b981]/5 border border-[#10b981]/30 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#10b981] mt-0.5" />
            <p className="text-sm text-[#f7f8f8]">{flash}</p>
          </div>
          <button onClick={() => setFlash(null)} className="text-xs text-[#8a8f98] hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-80 flex-shrink-0 space-y-6">
          <div>
            <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">Ready for pickup</h3>
            <div className="space-y-2">
              {ready.map((b) => (
                <button
                  key={b.batchId}
                  onClick={() => setSelectedId(b.batchId)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selectedId === b.batchId
                      ? 'bg-[#161719] border-[#5e6ad2]'
                      : 'bg-[#0f1011] border-[#232529] hover:border-[#3a3d44]'
                  }`}
                >
                  <p className="text-sm font-mono text-[#f7f8f8]">{b.batchId}</p>
                  <p className="text-xs text-[#62666d]">
                    {b.crop} · {b.weightKg} kg · {b.apmcVerification?.finalGrade}
                  </p>
                </button>
              ))}
              {ready.length === 0 && (
                <div className="p-4 rounded-lg bg-[#0f1011] border border-[#232529] text-sm text-[#62666d]">
                  No certified lots waiting.
                </div>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">On the road</h3>
            <div className="space-y-2">
              {onRoad.map((b) => (
                <button
                  key={b.batchId}
                  onClick={() => setSelectedId(b.batchId)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selectedId === b.batchId
                      ? 'bg-[#161719] border-[#5e6ad2]'
                      : 'bg-[#0f1011] border-[#232529] hover:border-[#3a3d44]'
                  }`}
                >
                  <p className="text-sm font-mono text-[#f7f8f8]">{b.batchId}</p>
                  <p className="text-xs text-[#62666d]">
                    {b.blocks.filter((x) => x.stage === 'TRANSIT_TELEMETRY').length} readings
                  </p>
                </button>
              ))}
              {onRoad.length === 0 && (
                <div className="p-4 rounded-lg bg-[#0f1011] border border-[#232529] text-sm text-[#62666d]">
                  Nothing in transit.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          {!selected ? (
            <div className="flex flex-col items-center justify-center h-96 bg-[#0f1011] rounded-xl border border-[#232529] text-center px-6">
              <Truck className="w-12 h-12 text-[#232529] mb-3" />
              <p className="text-[#62666d]">Select a lot to start or continue its trip.</p>
            </div>
          ) : selectedStatus === 'CERTIFIED' ? (
            <form onSubmit={handlePickup} className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#f7f8f8]">{selected.batchId}</h2>
                <p className="text-sm text-[#8a8f98]">
                  {selected.crop} · {selected.weightKg} kg · {selected.apmcVerification?.finalGrade}
                </p>
              </div>
              {error && (
                <div className="p-3 rounded bg-[#f43f5e]/10 border border-[#f43f5e]/20 text-sm text-[#f43f5e]">
                  {error}
                </div>
              )}
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#8a8f98] uppercase">Route</label>
                <input
                  value={route}
                  onChange={(e) => setRoute(e.target.value)}
                  placeholder="e.g. Nashik → Mumbai via NH-60"
                  className={inputClass}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#8a8f98] uppercase">Destination</label>
                <input
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="e.g. FreshMart DC, Bhiwandi"
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full bg-[#3b82f6] hover:bg-[#2f6fd0] disabled:bg-[#2e3035] text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                Start Trip
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#f7f8f8]">{selected.batchId}</h2>
                    <p className="text-sm text-[#8a8f98]">
                      {selected.crop} · {selected.weightKg} kg
                    </p>
                  </div>
                  <BatchStatusPill status={selectedStatus ?? 'IN_TRANSIT'} />
                </div>
                {(() => {
                  const pickup = findStageBlock(selected, 'DRIVER_HANDOFF');
                  return pickup ? (
                    <p className="text-xs text-[#62666d] mt-3">
                      Picked up by {String(pickup.payload.driverName)} · {String(pickup.payload.vehicleNumber)} ·{' '}
                      {String(pickup.payload.route)}
                    </p>
                  ) : null;
                })()}
              </div>

              {/* Live Route Map */}
              {selected && selectedStatus === 'IN_TRANSIT' && (
                <MapErrorBoundary>
                  <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-medium text-[#8a8f98] uppercase">Live Route Map</h3>
                      <span className="text-xs text-[#62666d]">
                        OpenStreetMap · {tripRoute.length > 1 ? tripRoute.length + ' waypoints' : '1 waypoint'}
                      </span>
                    </div>
                    <div className="w-full h-64 rounded-lg border border-[#232529] overflow-hidden relative">
                      <MapContainer
                        center={[
                          mapCenter?.lat ?? selected.farmCoordinates[0],
                          mapCenter?.lng ?? selected.farmCoordinates[1],
                        ]}
                        zoom={9}
                        style={{ height: '100%', width: '100%' }}
                      >
                        <TileLayer
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        />
                        {/* Origin marker (farm) */}
                        <Marker position={[selected.farmCoordinates[0], selected.farmCoordinates[1]]}>
                          <Popup>
                            <div className="text-sm">
                              <p className="font-bold">Farm / Origin</p>
                              <p>{selected.blocks[0].location.name}</p>
                            </div>
                          </Popup>
                        </Marker>
                        {/* Destination marker */}
                        <Marker position={tripRoute[1]}>
                          <Popup>
                            <div className="text-sm">
                              <p className="font-bold">Destination</p>
                              <p>{destination}</p>
                            </div>
                          </Popup>
                        </Marker>
                        {/* Route line */}
                        {tripRoute.length > 1 && (
                          <Polyline
                            positions={tripRoute.map((p) => [p.lat, p.lng])}
                            color="#5e6ad2"
                            weight={3}
                            opacity={0.8}
                            dashArray="10, 10"
                          />
                        )}
                      </MapContainer>
                    </div>
                    <p className="text-xs text-[#62666d] mt-2">
                      {destination
                        ? `Route: ${destination} · OpenStreetMap (free, open source)`
                        : 'Map centered on farm · OpenStreetMap (free, open source)'}
                    </p>
                  </div>
                </MapErrorBoundary>
              )}

              <form onSubmit={handleReading} className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Thermometer className="w-4 h-4 text-[#f59e0b]" />
                  <h3 className="text-sm font-medium text-[#f7f8f8]">Log a temperature reading</h3>
                </div>
                {error && (
                  <div className="p-3 rounded bg-[#f43f5e]/10 border border-[#f43f5e]/20 text-sm text-[#f43f5e]">
                    {error}
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[#8a8f98] uppercase">Checkpoint</label>
                    <input
                      value={checkpoint}
                      onChange={(e) => setCheckpoint(e.target.value)}
                      placeholder="e.g. Sinnar toll plaza"
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[#8a8f98] uppercase">Temperature (°C)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={temperature}
                      onChange={(e) => setTemperature(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
                <p className="text-xs text-[#62666d]">Cold-chain ceiling is {COLD_CHAIN_MAX_C}°C. Readings above it are flagged.</p>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full bg-[#f59e0b] hover:bg-[#d98b09] disabled:bg-[#2e3035] text-[#1a1206] font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Thermometer className="w-4 h-4" />}
                  Log Reading
                </button>
              </form>

              {breachAlert && (
                <div className="bg-[#f43f5e]/10 border border-[#f43f5e]/30 rounded-xl p-5">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-[#f43f5e] mt-0.5" />
                    <div className="flex-1">
                      <h3 className="text-sm font-bold text-[#f7f8f8]">⚠️ Cold-Chain Breach Detected</h3>
                      <p className="text-sm text-[#8a8f98] mt-1">
                        {breachAlert.location}: {breachAlert.temperature}°C (ceiling {COLD_CHAIN_MAX_C}°C)
                      </p>
                      <p className="text-sm text-[#8a8f98] mt-1">
                        Auto-rerouted to <span className="text-[#f7f8f8] font-medium">{breachAlert.hub.name}</span>, {breachAlert.hub.city}
                      </p>
                      <p className="text-sm text-[#8a8f98] mt-1">
                        Distance: {breachAlert.distanceKm} km · ~{breachAlert.estimatedMinutes} min drive
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
                <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">Readings on this trip</h3>
                {readings.length === 0 ? (
                  <p className="text-sm text-[#62666d]">No readings yet.</p>
                ) : (
                  <div className="space-y-2">
                    {readings.map((r) => {
                      const ok = r.payload.coldChainOk as boolean;
                      return (
                        <div
                          key={r.hash}
                          className="flex items-center justify-between gap-3 p-3 bg-[#08090a] rounded border border-[#161719]/60"
                        >
                          <div>
                            <p className="text-sm text-[#f7f8f8]">{r.location.name}</p>
                            <p className="text-xs text-[#62666d]">{formatDate(r.timestamp)}</p>
                          </div>
                          <span className={`text-sm font-mono ${ok ? 'text-[#10b981]' : 'text-[#f43f5e]'}`}>
                            {String(r.payload.temperatureC)}°C
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-medium text-[#8a8f98] uppercase">IoT Sensor Simulation</h3>
                  <button
                    onClick={simulating ? handleStopSimulation : handleStartSimulation}
                    disabled={!selected || selectedStatus !== 'IN_TRANSIT'}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      simulating
                        ? 'bg-[#f59e0b]/10 text-[#f59e0b] border border-[#f59e0b]/30'
                        : 'bg-[#5e6ad2]/10 text-[#5e6ad2] border border-[#5e6ad2]/30'
                    }`}
                  >
                    {simulating ? 'Stop Simulation' : 'Start IoT Simulation'}
                  </button>
                </div>
                <p className="text-xs text-[#62666d] mb-3">
                  Simulates a refrigerated truck&apos;s temperature &amp; GPS sensor streaming live readings. Temperature drifts upward to demonstrate breach detection and automatic rerouting.
                </p>
                {simulating && (
                  <p className="text-xs text-[#10b981] mb-3">📡 Sensor streaming… readings every 3 seconds.</p>
                )}
                {!simulating && !breachAlert && (
                  <p className="text-xs text-[#62666d] mb-3">
                    Start the simulation to generate IoT temperature readings. If temperature exceeds {COLD_CHAIN_MAX_C}°C, the system detects a cold-chain breach and auto-reroutes to the nearest cold storage hub.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Page: Retail Portal ----------
function RetailSignIn({ onSignIn }: { onSignIn: (session: RetailSession) => void }) {
  const [form, setForm] = useState({ storeName: '', storeId: '', receivedBy: '' });
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    'w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.storeName.trim() || !form.storeId.trim() || !form.receivedBy.trim()) {
      setError('Store name, store ID and receiving person are required.');
      return;
    }
    onSignIn({
      storeName: form.storeName.trim(),
      storeId: form.storeId.trim(),
      receivedBy: form.receivedBy.trim(),
    });
  };

  return (
    <div className="max-w-md mx-auto">
      <div className="flex items-center gap-2 mb-1">
        <Store className="w-4 h-4 text-[#22d3ee]" />
        <span className="text-xs font-medium text-[#22d3ee] uppercase tracking-wider">Retail Portal</span>
      </div>
      <h1 className="text-2xl font-bold text-[#f7f8f8]">Receive a lot</h1>
      <p className="text-[#8a8f98] mb-6">Confirming receipt closes the journey and publishes the consumer QR.</p>

      <form onSubmit={handleSubmit} className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-4">
        {error && (
          <div className="p-3 rounded bg-[#f43f5e]/10 border border-[#f43f5e]/20 text-sm text-[#f43f5e]">{error}</div>
        )}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Store Name</label>
          <input
            value={form.storeName}
            onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            placeholder="e.g. FreshMart Andheri"
            className={inputClass}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Store ID</label>
          <input
            value={form.storeId}
            onChange={(e) => setForm({ ...form, storeId: e.target.value })}
            placeholder="e.g. FM-MUM-018"
            className={inputClass}
          />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#8a8f98] uppercase">Receiving Person</label>
          <input
            value={form.receivedBy}
            onChange={(e) => setForm({ ...form, receivedBy: e.target.value })}
            placeholder="e.g. Priya Nair"
            className={inputClass}
          />
        </div>
        <button
          type="submit"
          className="w-full bg-[#5e6ad2] hover:bg-[#4a56b8] text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <Store className="w-4 h-4" />
          Sign in
        </button>
      </form>
    </div>
  );
}

function RetailPortal({
  batches,
  onUpdated,
}: {
  batches: BatchPassport[];
  onUpdated: (passport: BatchPassport) => void;
}) {
  const [session, setSession] = useState<RetailSession | null>(() => loadSession<RetailSession>(RETAIL_KEY));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [temperature, setTemperature] = useState('5');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<BatchPassport | null>(null);

  if (!session) {
    return (
      <RetailSignIn
        onSignIn={(s) => {
          setSession(s);
          saveSession(RETAIL_KEY, s);
        }}
      />
    );
  }

  const incoming = batches.filter((b) => getBatchStatus(b) === 'IN_TRANSIT');
  const delivered = batches.filter((b) => getBatchStatus(b) === 'DELIVERED');
  const selected = incoming.find((b) => b.batchId === selectedId) ?? null;

  const inputClass =
    'w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]';

  const signOut = () => {
    setSession(null);
    saveSession(RETAIL_KEY, null);
    setSelectedId(null);
  };

  const handleReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setBusy(true);
    try {
      const updated = await recordRetailReceipt(selected, {
        storeName: session.storeName,
        storeId: session.storeId,
        receivedBy: session.receivedBy,
        temperatureC: temperature === '' ? undefined : Number(temperature),
      });
      onUpdated(updated);
      setFlash(updated);
      setSelectedId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm the receipt.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Store className="w-4 h-4 text-[#22d3ee]" />
            <span className="text-xs font-medium text-[#22d3ee] uppercase tracking-wider">Retail Portal</span>
          </div>
          <h1 className="text-2xl font-bold text-[#f7f8f8]">Goods In</h1>
          <p className="text-[#8a8f98]">Confirm arrival, then publish the consumer-facing QR label.</p>
        </div>
        <div className="flex items-center gap-3 bg-[#0f1011] border border-[#232529] rounded-xl px-4 py-3">
          <div className="w-9 h-9 rounded-full bg-[#22d3ee]/10 border border-[#22d3ee]/30 flex items-center justify-center text-[#22d3ee] text-sm font-bold">
            {session.storeName.charAt(0).toUpperCase()}
          </div>
          <div className="text-sm">
            <p className="text-[#f7f8f8] font-medium">{session.storeName}</p>
            <p className="text-xs text-[#62666d]">
              {session.storeId} · {session.receivedBy}
            </p>
          </div>
          <button
            onClick={signOut}
            title="Sign out"
            className="ml-2 p-2 rounded-lg text-[#8a8f98] hover:bg-[#161719] hover:text-white"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {flash && (
        <div className="flex flex-wrap items-start justify-between gap-3 bg-[#06b6d4]/5 border border-[#06b6d4]/30 rounded-xl p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#22d3ee] mt-0.5" />
            <div>
              <p className="font-medium text-[#f7f8f8]">Receipt confirmed — journey closed</p>
              <p className="text-sm text-[#8a8f98]">
                {flash.batchId} now has {flash.blocks.length} blocks. The consumer QR resolves to the full record.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="#qr-codes"
              className="text-xs text-[#04120c] px-3 py-1.5 rounded-lg bg-[#22d3ee] hover:bg-[#0fb6cf] font-medium"
            >
              Publish consumer QR
            </a>
            <button onClick={() => setFlash(null)} className="text-xs text-[#8a8f98] hover:text-white">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-80 flex-shrink-0 space-y-6">
          <div>
            <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">Incoming</h3>
            <div className="space-y-2">
              {incoming.map((b) => (
                <button
                  key={b.batchId}
                  onClick={() => setSelectedId(b.batchId)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selectedId === b.batchId
                      ? 'bg-[#161719] border-[#5e6ad2]'
                      : 'bg-[#0f1011] border-[#232529] hover:border-[#3a3d44]'
                  }`}
                >
                  <p className="text-sm font-mono text-[#f7f8f8]">{b.batchId}</p>
                  <p className="text-xs text-[#62666d]">
                    {b.crop} · {b.weightKg} kg
                  </p>
                </button>
              ))}
              {incoming.length === 0 && (
                <div className="p-4 rounded-lg bg-[#0f1011] border border-[#232529] text-sm text-[#62666d]">
                  No trucks inbound.
                </div>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">On the shelf</h3>
            <div className="space-y-2">
              {delivered.map((b) => (
                <a
                  key={b.batchId}
                  href={`#passport/${encodeURIComponent(b.batchId)}`}
                  className="block p-3 rounded-lg bg-[#0f1011] border border-[#232529] hover:border-[#3a3d44]"
                >
                  <p className="text-sm font-mono text-[#f7f8f8]">{b.batchId}</p>
                  <p className="text-xs text-[#62666d]">{b.blocks.length} blocks · scan-ready</p>
                </a>
              ))}
              {delivered.length === 0 && (
                <div className="p-4 rounded-lg bg-[#0f1011] border border-[#232529] text-sm text-[#62666d]">
                  Nothing on the shelf yet.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          {!selected ? (
            <div className="flex flex-col items-center justify-center h-96 bg-[#0f1011] rounded-xl border border-[#232529] text-center px-6">
              <Store className="w-12 h-12 text-[#232529] mb-3" />
              <p className="text-[#62666d]">Select an inbound lot to confirm its receipt.</p>
            </div>
          ) : (
            <form onSubmit={handleReceipt} className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#f7f8f8]">{selected.batchId}</h2>
                <p className="text-sm text-[#8a8f98]">
                  {selected.crop} · {selected.weightKg} kg · {selected.apmcVerification?.finalGrade}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                {(() => {
                  const pickup = findStageBlock(selected, 'DRIVER_HANDOFF');
                  const readings = selected.blocks.filter((b) => b.stage === 'TRANSIT_TELEMETRY');
                  const breaches = readings.filter((b) => b.payload.coldChainOk === false).length;
                  return (
                    <>
                      <div className="p-3 rounded bg-[#08090a] border border-[#161719]">
                        <p className="text-xs text-[#62666d] uppercase">Driver</p>
                        <p className="text-[#f7f8f8]">
                          {pickup ? String(pickup.payload.driverName) : '—'}
                        </p>
                      </div>
                      <div className="p-3 rounded bg-[#08090a] border border-[#161719]">
                        <p className="text-xs text-[#62666d] uppercase">Temperature Readings</p>
                        <p className={breaches > 0 ? 'text-[#f43f5e]' : 'text-[#10b981]'}>
                          {readings.length} logged · {breaches} breach{breaches === 1 ? '' : 'es'}
                        </p>
                      </div>
                    </>
                  );
                })()}
              </div>

              {error && (
                <div className="p-3 rounded bg-[#f43f5e]/10 border border-[#f43f5e]/20 text-sm text-[#f43f5e]">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-medium text-[#8a8f98] uppercase">Arrival Temperature (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full bg-[#22d3ee] hover:bg-[#0fb6cf] disabled:bg-[#2e3035] text-[#04120c] font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Store className="w-4 h-4" />}
                Confirm Receipt
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Page: Passport (public QR landing) ----------
function PassportView({ batchId, batches }: { batchId: string; batches: BatchPassport[] }) {
  const batch = batches.find((b) => b.batchId === batchId);
  const [integrity, setIntegrity] = useState<{ isValid: boolean; reason: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!batch) {
      setIntegrity(null);
      return;
    }
    verifyHashChainIntegrity(batch).then((result) => {
      if (!cancelled) setIntegrity(result);
    });
    return () => {
      cancelled = true;
    };
  }, [batch]);

  if (!batch) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-[#0f1011] border border-[#f43f5e]/30 rounded-xl p-8 text-center">
          <AlertCircle className="w-10 h-10 text-[#f43f5e] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-[#f7f8f8]">Batch not found</h1>
          <p className="text-sm text-[#8a8f98] mt-2">
            No passport exists for <span className="font-mono text-[#f7f8f8]">{batchId}</span> on this node.
          </p>
          <p className="text-xs text-[#62666d] mt-4">
            The demo chain is stored per browser. Connect the shared chain API for cross-device QR scans.
          </p>
        </div>
      </div>
    );
  }

  const verified = isApmcVerified(batch);
  const v = batch.apmcVerification;
  const status = getBatchStatus(batch);

  const statusCopy: Record<BatchStatus, string> = {
    CREATED: 'The farmer has registered this lot. It has not left the farm yet — the grade below is only the farmer’s declaration.',
    COLLECTED: 'An APMC collection agent has taken custody of this lot. It is waiting for inspection.',
    CERTIFIED: 'A licensed APMC inspector physically inspected this lot and signed the grade into the hash chain.',
    IN_TRANSIT: 'The certified lot is on the road. Each temperature reading is appended as the truck moves.',
    DELIVERED: 'The retailer has confirmed receipt. The journey is closed and every handoff is on the chain.',
  };

  const heroClass: Record<BatchStatus, string> = {
    CREATED: 'bg-[#62666d]/5 border-[#62666d]/30',
    COLLECTED: 'bg-[#5e6ad2]/5 border-[#5e6ad2]/30',
    CERTIFIED: 'bg-[#10b981]/5 border-[#10b981]/30',
    IN_TRANSIT: 'bg-[#f59e0b]/5 border-[#f59e0b]/30',
    DELIVERED: 'bg-[#06b6d4]/5 border-[#06b6d4]/30',
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Lot Passport</h1>
        <p className="font-mono text-sm text-[#8a8f98]">{batch.batchId}</p>
      </div>

      <div className={`rounded-xl border p-6 ${heroClass[status]}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-3">
            {status === 'DELIVERED' ? (
              <CheckCircle2 className="w-6 h-6 text-[#22d3ee]" />
            ) : status === 'CREATED' ? (
              <AlertCircle className="w-6 h-6 text-[#8a8f98]" />
            ) : (
              <ShieldCheck className="w-6 h-6 text-[#10b981]" />
            )}
            <h2 className="text-lg font-bold text-[#f7f8f8]">Lot Status</h2>
            <BatchStatusPill status={status} />
          </div>
          <span className="text-xs text-[#62666d]">{batch.blocks.length} blocks on chain</span>
        </div>
        <p className="text-sm text-[#8a8f98]">{statusCopy[status]}</p>
      </div>

      {(() => {
        const steps: { label: string; done: boolean; active: boolean }[] = [
          { label: 'Farm', done: true, active: status === 'CREATED' },
          { label: 'Collected', done: status !== 'CREATED', active: status === 'COLLECTED' },
          {
            label: 'Certified',
            done: status === 'CERTIFIED' || status === 'IN_TRANSIT' || status === 'DELIVERED',
            active: status === 'CERTIFIED',
          },
          { label: 'In Transit', done: status === 'DELIVERED', active: status === 'IN_TRANSIT' },
          { label: 'Delivered', done: status === 'DELIVERED', active: status === 'DELIVERED' },
        ];
        return (
          <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
            <div className="flex items-center">
              {steps.map((step, i) => (
                <div key={step.label} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center gap-1.5">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${
                        step.done
                          ? 'bg-[#10b981]/15 border-[#10b981] text-[#10b981]'
                          : step.active
                            ? 'bg-[#5e6ad2]/15 border-[#5e6ad2] text-[#8b95e8]'
                            : 'bg-[#08090a] border-[#232529] text-[#4a4f57]'
                      }`}
                    >
                      {step.done ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                    </div>
                    <span
                      className={`text-[10px] uppercase tracking-wide ${
                        step.done || step.active ? 'text-[#f7f8f8]' : 'text-[#4a4f57]'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                  {i < steps.length - 1 && (
                    <div className={`h-0.5 flex-1 mx-1 mb-4 ${step.done ? 'bg-[#10b981]/50' : 'bg-[#232529]'}`} />
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
          <h3 className="text-xs font-medium text-[#62666d] uppercase mb-3">Produce</h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Crop</dt>
              <dd className="text-[#f7f8f8]">{batch.crop}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Variety</dt>
              <dd className="text-[#f7f8f8]">{batch.variety || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Weight</dt>
              <dd className="text-[#f7f8f8]">{batch.weightKg} kg</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Farmer-declared grade</dt>
              <dd className="text-[#f7f8f8]">{batch.initialGrade}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Certified grade</dt>
              <dd className={verified ? 'text-[#10b981] font-medium' : 'text-[#62666d]'}>
                {v?.finalGrade ?? 'Pending'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
          <h3 className="text-xs font-medium text-[#62666d] uppercase mb-3">Origin</h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Farmer</dt>
              <dd className="text-[#f7f8f8]">{batch.farmerName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Farm ID</dt>
              <dd className="font-mono text-[#f7f8f8]">{batch.farmId}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Location</dt>
              <dd className="text-[#f7f8f8] text-right">{batch.blocks[0].location.name}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Created</dt>
              <dd className="text-[#f7f8f8]">{formatDate(batch.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#8a8f98]">Chain integrity</dt>
              <dd className={integrity?.isValid ? 'text-[#10b981]' : 'text-[#f59e0b]'}>
                {integrity ? (integrity.isValid ? 'Valid' : 'Compromised') : 'Checking…'}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {verified && v && (
        <div className="bg-[#0f1011] border border-[#10b981]/30 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-[#f7f8f8] mb-4 flex items-center gap-2">
            <BadgeCheck className="w-4 h-4 text-[#10b981]" />
            APMC Certification
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#62666d] uppercase">Inspector</p>
              <p className="text-[#f7f8f8]">{v.inspectorName}</p>
            </div>
            <div>
              <p className="text-xs text-[#62666d] uppercase">Certification ID</p>
              <p className="font-mono text-[#f7f8f8]">{v.certificationId}</p>
            </div>
            <div>
              <p className="text-xs text-[#62666d] uppercase">APMC Market</p>
              <p className="text-[#f7f8f8]">{v.market}</p>
            </div>
            <div>
              <p className="text-xs text-[#62666d] uppercase">Verified At</p>
              <p className="text-[#f7f8f8]">{formatDate(v.verifiedAt)}</p>
            </div>
            {v.notes && (
              <div className="md:col-span-2">
                <p className="text-xs text-[#62666d] uppercase">Inspection Notes</p>
                <p className="text-[#f7f8f8]">{v.notes}</p>
              </div>
            )}
            <div className="md:col-span-2">
              <p className="text-xs text-[#62666d] uppercase">Certification Block</p>
              <p className="font-mono text-xs text-[#5e6ad2] break-all">
                #{v.blockIndex} · {v.blockHash}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
        <h3 className="text-sm font-semibold text-[#f7f8f8] mb-4">Provenance Chain</h3>
        <div className="space-y-3">
          {batch.blocks.map((block) => {
            const details = describeBlock(block);
            return (
              <div key={block.index} className="p-3 rounded bg-[#08090a] border border-[#161719]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-[#f7f8f8]">
                    {block.index} · {block.stage.replace(/_/g, ' ')}
                  </span>
                  <span className="text-xs text-[#62666d]">{formatDate(block.timestamp)}</span>
                </div>
                <p className="text-sm text-[#8a8f98] mt-1">
                  Actor: <span className="text-[#f7f8f8]">{block.actor}</span>
                </p>
                {details.length > 0 && (
                  <ul className="mt-1 space-y-0.5">
                    {details.map((line) => (
                      <li key={line} className="text-xs text-[#8a8f98]">
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="font-mono text-[10px] text-[#4a56b8] truncate mt-1">{block.hash}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function describeBlock(block: ProvenanceBlock): string[] {
  const p = block.payload as Record<string, any>;
  switch (block.stage) {
    case 'FARM_HARVEST':
      return [
        `${p.crop}${p.variety ? ` · ${p.variety}` : ''} · ${p.weightKg} kg`,
        `Farmer-declared grade: ${p.farmerDeclaredGrade}`,
      ];
    case 'APMC_COLLECTION':
      return [
        `Custody accepted: ${p.weightAcceptedKg} kg`,
        `Collector ID: ${p.collectorId}`,
      ];
    case 'APMC_INSPECTION':
      return [`Certified grade: ${p.finalGrade}`, `Certification ID: ${p.certificationId}`];
    case 'DRIVER_HANDOFF':
      return [
        `Driver: ${p.driverName} · ${p.vehicleNumber}`,
        `Route: ${p.route} → ${p.destination}`,
      ];
    case 'TRANSIT_TELEMETRY':
      return [
        `${p.temperatureC}°C · ${p.coldChainOk ? 'within cold chain' : 'COLD-CHAIN BREACH'}`,
      ];
    case 'RETAIL_SHELF':
      return [`${p.storeName} · received by ${p.receivedBy}`];
    default:
      return [];
  }
}

// ---------- Page: VerifyPassport ----------
function VerifyPassport({ batches }: { batches: BatchPassport[] }) {
  const [batchId, setBatchId] = useState('');
  const [verification, setVerification] = useState<{ isValid: boolean; failedIndex: number | null; reason: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    const batch = batches.find((b) => b.batchId === batchId);
    if (!batch) {
      setVerification({ isValid: false, failedIndex: null, reason: 'Batch not found' });
      return;
    }
    setLoading(true);
    const result = await verifyHashChainIntegrity(batch);
    setVerification(result);
    setLoading(false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Verify Passport</h1>
        <p className="text-[#8a8f98]">Validate the tamper-proof hash chain integrity of any batch.</p>
      </div>

      <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
        <div className="flex gap-2 mb-6">
          <input
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            placeholder="Enter Batch ID..."
            className="flex-1 bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
          />
          <button
            onClick={handleVerify}
            disabled={loading}
            aria-label="Verify batch"
            className="bg-[#5e6ad2] hover:bg-[#4a56b8] disabled:bg-[#2e3035] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          </button>
        </div>

        {verification && (
          <div className="p-4 rounded-lg border border-[#232529]">
            <div className="flex items-center gap-3 mb-3">
              {verification.isValid ? (
                <CheckCircle2 className="w-5 h-5 text-[#10b981]" />
              ) : (
                <AlertCircle className="w-5 h-5 text-[#f43f5e]" />
              )}
              <span className="font-medium">{verification.isValid ? 'INTEGRITY VERIFIED' : 'INTEGRITY COMPROMISED'}</span>
            </div>
            <p className="text-sm text-[#f7f8f8]">{verification.reason}</p>
            {verification.failedIndex !== null && (
              <p className="text-xs text-[#62666d] mt-2">Failure at block index: {verification.failedIndex}</p>
            )}
          </div>
        )}

        <div className="mt-6">
          <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">Available Batches</h3>
          <div className="space-y-2">
            {batches.map((b) => (
              <a
                key={b.batchId}
                href={`#passport/${b.batchId}`}
                className="flex items-center justify-between p-3 bg-[#08090a] rounded border border-[#161719]/50 hover:border-[#5e6ad2]/50 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-[#f7f8f8]">{b.batchId}</p>
                  <p className="text-xs text-[#62666d]">
                    {b.crop} · {b.farmerName}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <BatchStatusPill status={getBatchStatus(b)} />
                  <span className="text-xs font-mono text-[#8a8f98]">{b.blocks.length} blocks</span>
                  <ArrowRight className="w-4 h-4 text-[#62666d]" />
                </div>
              </a>
            ))}
            {batches.length === 0 && <p className="text-xs text-[#62666d]">No batches created yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Page: SupplyChain ----------
function SupplyChain({ batches }: { batches: BatchPassport[] }) {
  const [selectedBatch, setSelectedBatch] = useState<BatchPassport | null>(null);

  const stageColors: Record<string, string> = {
    FARM_HARVEST: '#10b981',
    APMC_COLLECTION: '#5e6ad2',
    APMC_INSPECTION: '#8b5cf6',
    DRIVER_HANDOFF: '#3b82f6',
    TRANSIT_TELEMETRY: '#f59e0b',
    EMERGENCY_RESCUE: '#ef4444',
    MANDI_DELIVERY: '#06b6d4',
    RETAIL_SHELF: '#06b6d4',
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Supply Chain Timeline</h1>
        <p className="text-[#8a8f98]">Trace every handoff in the cold-chain journey.</p>
      </div>

      <div className="flex gap-4">
        <div className="w-80 flex-shrink-0">
          <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">Select Lot</h3>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {batches.map((b) => (
              <div
                key={b.batchId}
                onClick={() => setSelectedBatch(b)}
                className={`cursor-pointer p-3 rounded-lg border transition-colors ${
                  selectedBatch?.batchId === b.batchId
                    ? 'bg-[#161719] border-[#5e6ad2]'
                    : 'bg-[#0f1011] border-[#232529] hover:border-[#3a3d44]'
                }`}
              >
                <p className="text-sm font-medium">{b.batchId}</p>
                <p className="text-xs text-[#62666d]">
                  {b.blocks.length} blocks · {b.crop}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1">
          {!selectedBatch ? (
            <div className="flex flex-col items-center justify-center h-96 bg-[#0f1011] rounded-xl border border-[#232529]">
              <Package className="w-12 h-12 text-[#232529] mb-3" />
              <p className="text-[#62666d]">Select a lot to view its supply chain timeline</p>
            </div>
          ) : (
            <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
              <div className="flex flex-wrap items-center gap-3 mb-6">
                <span className="px-2 py-1 rounded bg-[#161719] text-xs font-medium text-[#f7f8f8]">
                  {selectedBatch.batchId}
                </span>
                <span className="text-xs text-[#62666d]">
                  · {selectedBatch.crop} · {selectedBatch.initialGrade}
                </span>
                <BatchStatusPill status={getBatchStatus(selectedBatch)} />
              </div>

              <div className="relative">
                <div className="absolute left-3 top-3 bottom-3 w-0.5 bg-[#232529]" />

                {selectedBatch.blocks.map((block, index) => {
                  const isLast = index === selectedBatch.blocks.length - 1;
                  const color = stageColors[block.stage] ?? '#62666d';
                  return (
                    <div key={block.index} className="relative pl-10 mb-8 last:mb-0">
                      <div
                        className="absolute left-0 top-1 w-3 h-3 rounded-full border-2 border-white bg-[#08090a]"
                        style={{ borderColor: color }}
                      />
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-[#f7f8f8] uppercase">{block.stage.replace(/_/g, ' ')}</span>
                        <span className="text-xs text-[#62666d]">{formatDate(block.timestamp)}</span>
                      </div>
                      <div className="space-y-1 text-sm">
                        <p className="text-[#8a8f98]">
                          Actor: <span className="text-[#f7f8f8]">{block.actor}</span>
                        </p>
                        <p className="text-[#8a8f98]">
                          Location: <span className="text-[#f7f8f8]">{block.location.name}</span>
                        </p>
                        {describeBlock(block).map((line) => (
                          <p key={line} className="text-[#8a8f98]">
                            {line}
                          </p>
                        ))}
                        <p className="text-[#8a8f98]">
                          Hash:{' '}
                          <span className="font-mono text-xs text-[#4a56b8] truncate max-w-xs inline-block align-bottom">
                            {block.hash}
                          </span>
                        </p>
                      </div>
                      {!isLast && <div className="h-3 w-0.5 bg-[#232529] ml-0.5 mt-1" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Page: SpoilageMonitor ----------
function SpoilageMonitor() {
  const [crop, setCrop] = useState('Tomatoes');
  const [hours, setHours] = useState('24');
  const [temp, setTemp] = useState('8');
  const [result, setResult] = useState<ReturnType<typeof calculateRemainingShelfLife> | null>(null);

  const handleCalculate = () => {
    const r = calculateRemainingShelfLife(crop, parseFloat(hours), parseFloat(temp));
    setResult(r);
  };

  const profile = CROP_PROFILES[crop];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Spoilage Monitor</h1>
        <p className="text-[#8a8f98]">Real-time shelf-life decay using Arrhenius kinetics.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
          <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-4">Inputs</h3>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#8a8f98]">Crop</label>
              <select
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
              >
                {Object.keys(CROP_PROFILES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#8a8f98]">Hours Elapsed</label>
              <input
                type="number"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#8a8f98]">Current Temp (°C)</label>
              <input
                type="number"
                step="0.1"
                value={temp}
                onChange={(e) => setTemp(e.target.value)}
                className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
              />
            </div>
            <button
              onClick={handleCalculate}
              className="w-full bg-[#5e6ad2] hover:bg-[#4a56b8] text-white font-medium py-2 rounded-lg transition-colors"
            >
              Calculate
            </button>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
            <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-4">Results</h3>
            {!result ? (
              <p className="text-[#62666d] text-center py-8">Enter values and calculate to see spoilage analysis.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="p-4 rounded bg-[#08090a] border border-[#161719]">
                    <p className="text-xs text-[#62666d] uppercase">Remaining</p>
                    <p className="text-2xl font-bold text-[#f7f8f8]">{result.remainingHours} hrs</p>
                  </div>
                  <div className="p-4 rounded bg-[#08090a] border border-[#161719]">
                    <p className="text-xs text-[#62666d] uppercase">Health</p>
                    <p className="text-2xl font-bold text-[#f7f8f8]">{result.healthPercent}%</p>
                  </div>
                  <div className="p-4 rounded bg-[#08090a] border border-[#161719]">
                    <p className="text-xs text-[#62666d] uppercase">Decay Multiplier</p>
                    <p className="text-2xl font-bold text-[#f7f8f8]">{result.decayMultiplier}x</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 mb-4">
                  <div className="flex-1 h-2 bg-[#232529] rounded-full overflow-hidden">
                    <div
                      className="h-full transition-all duration-700"
                      style={{ width: `${Math.max(0, 100 - result.healthPercent)}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium w-20 text-right">{result.healthPercent}% health</span>
                </div>

                <div className="p-4 rounded-lg border border-[#232529]">
                  <p className="text-sm font-medium">{result.urgencyStatus.replace('_', ' ')}</p>
                  <p className="text-xs text-[#62666d] mt-1">
                    Optimal range: {profile.optimalTempMin}°C to {profile.optimalTempMax}°C · Critical: {profile.criticalTemp}°C
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Page: ColdHubs ----------
function ColdHubs() {
  const [lat, setLat] = useState('28.7041');
  const [lon, setLon] = useState('77.1025');
  const [tonnes, setTonnes] = useState('1');
  const [rescue, setRescue] = useState<{ hub: any; distanceKm: number; estimatedDrivingMinutes: number } | null>(null);

  const handleFind = () => {
    const r = findNearestRescueHub(parseFloat(lat), parseFloat(lon), parseFloat(tonnes));
    setRescue(r);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Cold Chain Hubs</h1>
        <p className="text-[#8a8f98]">Verified cold-storage facilities along NH-48 corridor.</p>
      </div>

      <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98]">Latitude</label>
            <input
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98]">Longitude</label>
            <input
              value={lon}
              onChange={(e) => setLon(e.target.value)}
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98]">Cargo (tonnes)</label>
            <input
              value={tonnes}
              onChange={(e) => setTonnes(e.target.value)}
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={handleFind}
              className="w-full bg-[#5e6ad2] hover:bg-[#4a56b8] text-white font-medium py-2 rounded-lg transition-colors"
            >
              Find Nearest Hub
            </button>
          </div>
        </div>

        {rescue && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="col-span-2 p-4 rounded bg-[#08090a] border border-[#161719]">
              <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-2">Rescue Hub</h3>
              <p className="text-lg font-bold text-[#f7f8f8]">{rescue.hub.name}</p>
              <p className="text-sm text-[#8a8f98]">
                {rescue.hub.city}, {rescue.hub.state}
              </p>
              <p className="text-sm text-[#8a8f98]">
                {rescue.hub.contactPerson} · {rescue.hub.phone}
              </p>
            </div>
            <div className="p-4 rounded bg-[#08090a] border border-[#161719]">
              <p className="text-xs text-[#62666d] uppercase">Distance</p>
              <p className="text-lg font-bold text-[#f7f8f8]">{rescue.distanceKm} km</p>
            </div>
            <div className="p-4 rounded bg-[#08090a] border border-[#161719]">
              <p className="text-xs text-[#62666d] uppercase">Drive Time</p>
              <p className="text-lg font-bold text-[#f7f8f8]">{rescue.estimatedDrivingMinutes} min</p>
            </div>
          </div>
        )}
      </div>

      <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
        <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-4">All Verified Hubs</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#161719] text-[#62666d]">
                <th className="pb-3 font-medium">Hub</th>
                <th className="pb-3 font-medium">City</th>
                <th className="pb-3 font-medium">Capacity</th>
                <th className="pb-3 font-medium">Available</th>
                <th className="pb-3 font-medium">Temp Range</th>
                <th className="pb-3 font-medium">FSSAI</th>
              </tr>
            </thead>
            <tbody>
              {VERIFIED_COLD_HUBS.map((hub) => (
                <tr key={hub.id} className="border-b border-[#161719]/50 hover:bg-[#161719]/30 transition-colors">
                  <td className="py-3 text-[#f7f8f8]">{hub.name}</td>
                  <td className="py-3 text-[#8a8f98]">
                    {hub.city}, {hub.state}
                  </td>
                  <td className="py-3 text-[#8a8f98]">{hub.capacityTonnes} t</td>
                  <td className="py-3 text-[#8a8f98]">{hub.availableCapacityTonnes} t</td>
                  <td className="py-3 text-[#8a8f98]">{hub.temperatureRange}</td>
                  <td className="py-3 font-mono text-xs text-[#62666d]">{hub.fssaiLicense}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------- Page: QRCodes ----------
function QRCodes({ batches }: { batches: BatchPassport[] }) {
  const [selectedBatch, setSelectedBatch] = useState<BatchPassport | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [encodedUrl, setEncodedUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const passportUrl = (batchId: string) => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://agritrace-cold-chain.vercel.app/';
    return `${base}#passport/${encodeURIComponent(batchId)}`;
  };

  const generateQR = async (batch: BatchPassport) => {
    try {
      const qr = await import('qrcode');
      const url = passportUrl(batch.batchId);
      const dataUrl = await qr.toDataURL(url, { width: 512, margin: 2 });
      setQrDataUrl(dataUrl);
      setEncodedUrl(url);
      setSelectedBatch(batch);
      setCopied(false);
    } catch (err) {
      console.error('Error generating QR:', err);
    }
  };

  const downloadQR = () => {
    if (qrDataUrl && selectedBatch) {
      const link = document.createElement('a');
      link.href = qrDataUrl;
      link.download = `agritrace-${selectedBatch.batchId}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const copyLink = async () => {
    if (!encodedUrl) return;
    try {
      await navigator.clipboard.writeText(encodedUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  // Keep the displayed status live if the batch is certified while this page is open.
  const liveBatch = selectedBatch ? batches.find((b) => b.batchId === selectedBatch.batchId) ?? selectedBatch : null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Lot QR Labels</h1>
        <p className="text-[#8a8f98]">
          One label per lot, printed at the farm. It points at the live passport, so every later handoff shows up behind
          the same code.
        </p>
      </div>

      <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-6">
        {liveBatch && qrDataUrl && (
          <div className="bg-[#08090a] border border-[#161719] rounded-xl p-6 flex flex-col md:flex-row items-center gap-6">
            <div className="flex-shrink-0">
              <img src={qrDataUrl} alt={`QR code for ${liveBatch.batchId}`} className="w-48 h-48 bg-white p-2 rounded" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="mb-3">
                <BatchStatusPill status={getBatchStatus(liveBatch)} />
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-[#62666d]">Lot ID:</span>
                <span className="font-mono text-[#f7f8f8]">{liveBatch.batchId}</span>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-[#62666d]">Crop:</span>
                <span className="text-[#f7f8f8]">{liveBatch.crop}</span>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-[#62666d]">Certified grade:</span>
                <span className={liveBatch.apmcVerification ? 'text-[#10b981] font-medium' : 'text-[#62666d]'}>
                  {liveBatch.apmcVerification?.finalGrade ?? `Pending (farmer claims ${liveBatch.initialGrade})`}
                </span>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-[#62666d]">APMC cert:</span>
                <span className="font-mono text-[#f7f8f8]">
                  {liveBatch.apmcVerification?.certificationId ?? 'Not issued yet'}
                </span>
              </div>
              <div className="flex items-center gap-2 mb-4 text-xs">
                <span className="text-[#62666d]">Encodes:</span>
                <span className="font-mono text-[#8a8f98] truncate">{encodedUrl}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={downloadQR}
                  className="bg-[#5e6ad2] hover:bg-[#4a56b8] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                  Download QR Code
                </button>
                <button
                  onClick={copyLink}
                  className="inline-flex items-center gap-2 border border-[#232529] hover:bg-[#161719] text-[#f7f8f8] px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-[#10b981]" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy passport link'}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="bg-[#08090a] border border-[#161719] rounded-xl p-6">
          <h3 className="text-lg font-semibold text-[#f7f8f8] mb-4">Select a Batch</h3>
          {batches.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-[#62666d]">
              <Package className="w-12 h-12 mb-3 opacity-50" />
              <p>No batches available. Create a batch first.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {batches.map((b) => (
                <button
                  key={b.batchId}
                  onClick={() => generateQR(b)}
                  className="p-4 rounded-lg bg-[#0f1011] border border-[#232529] hover:border-[#5e6ad2] hover:bg-[#161719] transition-colors text-left"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-sm text-[#f7f8f8] truncate">{b.batchId}</span>
                    <BatchStatusPill status={getBatchStatus(b)} />
                  </div>
                  <p className="text-xs text-[#62666d]">{b.crop}</p>
                  <p className="text-xs text-[#8a8f98]">
                    {b.apmcVerification ? `Certified ${b.apmcVerification.finalGrade}` : `Farmer claims ${b.initialGrade}`}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#08090a] border border-[#161719] rounded-xl p-6">
          <h3 className="text-lg font-semibold text-[#f7f8f8] mb-3">Who fills what</h3>
          <ol className="space-y-2 text-sm text-[#8a8f98]">
            <li>
              <strong className="text-[#f7f8f8]">1. Farmer</strong> registers the lot and prints the QR label. The label
              carries only the lot ID and the passport URL — no inspector details, no status claim.
            </li>
            <li>
              <strong className="text-[#f7f8f8]">2. APMC agent</strong> scans the same label, registers custody, and the
              inspector signs the certification block.
            </li>
            <li>
              <strong className="text-[#f7f8f8]">3. Driver</strong> scans the same label, starts the trip, and logs
              temperature readings at each checkpoint.
            </li>
            <li>
              <strong className="text-[#f7f8f8]">4. Retailer</strong> scans it again and confirms receipt, closing the
              journey.
            </li>
            <li>
              <strong className="text-[#f7f8f8]">5. Consumer</strong> scans the same printed label and reads the whole
              chain: farmer, inspector, driver, temperatures, receipt.
            </li>
          </ol>
          <p className="mt-4 text-xs text-[#62666d]">
            The QR encodes only the lot passport URL, never a frozen snapshot. The sticker is printed once; everything
            else is appended behind that link.
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------- Main App ----------
export default function App() {
  const [collapsed, setCollapsed] = useState(false);
  const [batches, setBatches] = useState<BatchPassport[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [inspector, setInspector] = useState<InspectorSession | null>(loadInspector);
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== 'undefined' ? window.location.hash : '#dashboard'
  );

  useEffect(() => {
    const handleHashChange = () => setCurrentPath(window.location.hash);
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Load lots from Supabase (shared across devices) with localStorage fallback.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all = await loadBatches();
      if (!cancelled) {
        setBatches(all);
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist every lot change to Supabase (shared) and localStorage (fallback).
  useEffect(() => {
    if (!loaded) return;
    (async () => {
      await saveBatches(batches);
    })();
  }, [batches, loaded]);

  const handleBatchCreated = async (passport: BatchPassport) => {
    setBatches((prev) => [passport, ...prev]);
    await saveBatch(passport);
  };

  const handleCertified = async (passport: BatchPassport) => {
    setBatches((prev) => prev.map((b) => (b.batchId === passport.batchId ? passport : b)));
    await saveBatch(passport);
  };

  const handleLotUpdated = handleCertified;

  const handleInspectorSignIn = (session: InspectorSession) => {
    setInspector(session);
    try {
      window.localStorage.setItem(INSPECTOR_KEY, JSON.stringify(session));
    } catch {
      /* ignore */
    }
  };

  const handleInspectorSignOut = () => {
    setInspector(null);
    try {
      window.localStorage.removeItem(INSPECTOR_KEY);
    } catch {
      /* ignore */
    }
  };

  const passportMatch = currentPath.match(/^#passport\/(.+)$/);
  const passportBatchId = passportMatch ? decodeURIComponent(passportMatch[1]) : null;

  return (
    <div className="min-h-screen bg-[#08090a] text-[#f7f8f8]">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} currentPath={currentPath} />
      <TopBar onMenuClick={() => setCollapsed(!collapsed)} />
      <main className="ml-16 transition-all duration-300 p-8">
        {currentPath === '#dashboard' || currentPath === '' ? <Dashboard batches={batches} /> : null}
        {currentPath === '#create-batch' ? <CreateBatch onBatchCreated={handleBatchCreated} /> : null}
        {currentPath === '#apmc-inspector' ? (
          <ApmcInspector
            batches={batches}
            inspector={inspector}
            onSignIn={handleInspectorSignIn}
            onSignOut={handleInspectorSignOut}
            onUpdated={handleLotUpdated}
          />
        ) : null}
        {currentPath === '#driver' ? <DriverPortal batches={batches} onUpdated={handleLotUpdated} /> : null}
        {currentPath === '#retail' ? <RetailPortal batches={batches} onUpdated={handleLotUpdated} /> : null}
        {currentPath === '#verify-passport' ? <VerifyPassport batches={batches} /> : null}
        {passportBatchId ? <PassportView batchId={passportBatchId} batches={batches} /> : null}
        {currentPath === '#supply-chain' ? <SupplyChain batches={batches} /> : null}
        {currentPath === '#spoilage-monitor' ? <SpoilageMonitor /> : null}
        {currentPath === '#cold-hubs' ? <ColdHubs /> : null}
        {currentPath === '#qr-codes' ? <QRCodes batches={batches} /> : null}
        {currentPath === '#settings' ? (
          <div className="max-w-lg mx-auto">
            <h1 className="text-2xl font-bold text-[#f7f8f8]">Settings</h1>
            <p className="text-[#8a8f98]">Configure your AgriTrace workspace.</p>
          </div>
        ) : null}
      </main>
    </div>
  );
}
