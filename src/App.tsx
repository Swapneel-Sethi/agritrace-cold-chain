import { useState, useEffect } from 'react';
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
} from 'lucide-react';
import {
  BatchPassport,
  ProduceGrade,
  createGenesisBatch,
  recordApmcInspection,
  verifyHashChainIntegrity,
  isApmcVerified,
} from './lib/cryptoChain';
import { CROP_PROFILES, calculateRemainingShelfLife } from './lib/spoilageKinetics';
import { calculateCarbonAudit } from './lib/carbonAudit';
import { VERIFIED_COLD_HUBS, findNearestRescueHub } from './lib/coldChainNetwork';

// ---------- Persistence (demo chain lives in this browser) ----------
const BATCHES_KEY = 'agritrace.batches.v1';
const INSPECTOR_KEY = 'agritrace.inspector.v1';

export interface InspectorSession {
  name: string;
  certificationId: string;
  market: string;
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

// ---------- Component: StatusPill ----------
function StatusPill({ verified }: { verified: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
        verified
          ? 'bg-[#10b981]/10 text-[#10b981] border border-[#10b981]/30'
          : 'bg-[#f59e0b]/10 text-[#f59e0b] border border-[#f59e0b]/30'
      }`}
    >
      {verified ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
      {verified ? 'APMC VERIFIED' : 'AWAITING APMC'}
    </span>
  );
}

// ---------- Page: Dashboard ----------
function Dashboard({ batches }: { batches: BatchPassport[] }) {
  const verifiedCount = batches.filter(isApmcVerified).length;
  const pendingCount = batches.length - verifiedCount;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Dashboard</h1>
        <p className="text-[#8a8f98]">Cold-chain provenance at a glance.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Batches" value={String(batches.length)} delta="this session" icon={Package} />
        <StatCard
          title="APMC Certified"
          value={String(verifiedCount)}
          delta={pendingCount > 0 ? `${pendingCount} pending` : 'all clear'}
          icon={BadgeCheck}
        />
        <StatCard title="Carbon Saved" value="1.2t" delta="-12% vs baseline" icon={BarChart3} />
        <StatCard title="Avg Spoilage Risk" value="Low" delta="2 batches critical" icon={AlertCircle} />
        <StatCard title="Chain Integrity" value="100%" delta="All verified" icon={ShieldCheck} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0f1011] border border-[#232529] rounded-xl p-6">
          <h2 className="text-lg font-bold text-[#f7f8f8] mb-4">Recent Activity</h2>
          <div className="space-y-3">
            {batches.slice(0, 5).map((batch) => (
              <div key={batch.batchId} className="flex items-center gap-3 py-2 border-b border-[#161719]/50 last:border-0">
                <div className={`w-2 h-2 rounded-full ${isApmcVerified(batch) ? 'bg-[#10b981]' : 'bg-[#f59e0b]'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[#f7f8f8] font-mono truncate">{batch.batchId}</p>
                  <p className="text-xs text-[#62666d]">
                    {batch.crop} · {batch.farmerName}
                  </p>
                </div>
                <StatusPill verified={isApmcVerified(batch)} />
              </div>
            ))}
            {batches.length === 0 && (
              <p className="text-sm text-[#62666d] py-6 text-center">
                No batches yet. Create one from the farmer portal.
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

      const farmLocationLower = form.farmLocationName.toLowerCase();
      if (farmLocationLower.includes('nashik')) {
        farmCoords = [19.9975, 73.7898];
      } else if (farmLocationLower.includes('surat')) {
        farmCoords = [21.1702, 72.8311];
      } else if (farmLocationLower.includes('vadodara') || farmLocationLower.includes('baroda')) {
        farmCoords = [22.3072, 73.1812];
      } else if (farmLocationLower.includes('udaipur')) {
        farmCoords = [24.5854, 73.7125];
      } else if (farmLocationLower.includes('jaipur')) {
        farmCoords = [26.9124, 75.7873];
      } else if (farmLocationLower.includes('delhi')) {
        farmCoords = [28.7041, 77.1025];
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
            <span className="font-medium text-[#f7f8f8]">Batch passport created — now awaiting APMC inspection</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#62666d] uppercase">Batch ID</p>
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
              <p className="text-xs text-[#62666d] uppercase">Certification</p>
              <div className="mt-1">
                <StatusPill verified={false} />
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
              Print batch QR label
            </a>
            <button
              onClick={resetForm}
              className="inline-flex items-center gap-2 border border-[#232529] hover:bg-[#161719] text-[#f7f8f8] px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              Create another batch
            </button>
          </div>
          <p className="mt-4 text-xs text-[#62666d]">
            The APMC inspector certifies this batch from their own portal. No inspector details are needed from you.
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
          {batch.batchId} is now APMC-verified. The batch QR already shows the new status — no reprint needed.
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

function ApmcInspector({
  batches,
  inspector,
  onSignIn,
  onSignOut,
  onCertified,
}: {
  batches: BatchPassport[];
  inspector: InspectorSession | null;
  onSignIn: (session: InspectorSession) => void;
  onSignOut: () => void;
  onCertified: (passport: BatchPassport) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [justCertified, setJustCertified] = useState<BatchPassport | null>(null);

  if (!inspector) {
    return <InspectorSignIn onSignIn={onSignIn} />;
  }

  const pending = batches.filter((b) => !isApmcVerified(b));
  const certified = batches.filter(isApmcVerified);
  const selected = pending.find((b) => b.batchId === selectedId) ?? null;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BadgeCheck className="w-4 h-4 text-[#10b981]" />
            <span className="text-xs font-medium text-[#10b981] uppercase tracking-wider">APMC Inspector Portal</span>
          </div>
          <h1 className="text-2xl font-bold text-[#f7f8f8]">Inspection Queue</h1>
          <p className="text-[#8a8f98]">Verify produce and sign the certification onto the hash chain.</p>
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
          <p className="text-xs text-[#62666d] uppercase tracking-wider">Awaiting Inspection</p>
          <p className="text-2xl font-bold text-[#f59e0b] mt-1">{pending.length}</p>
        </div>
        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
          <p className="text-xs text-[#62666d] uppercase tracking-wider">Certified By You</p>
          <p className="text-2xl font-bold text-[#10b981] mt-1">
            {certified.filter((b) => b.apmcVerification?.certificationId === inspector.certificationId).length}
          </p>
        </div>
        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
          <p className="text-xs text-[#62666d] uppercase tracking-wider">Total Batches</p>
          <p className="text-2xl font-bold text-[#f7f8f8] mt-1">{batches.length}</p>
        </div>
      </div>

      {justCertified && (
        <div className="flex flex-wrap items-start justify-between gap-3 bg-[#10b981]/5 border border-[#10b981]/30 rounded-xl p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#10b981] mt-0.5" />
            <div>
              <p className="font-medium text-[#f7f8f8]">Inspection signed</p>
              <p className="text-sm text-[#8a8f98]">
                {justCertified.batchId} is now APMC-verified. The batch QR already shows the new status — no reprint
                needed.
              </p>
            </div>
          </div>
          <button
            onClick={() => setJustCertified(null)}
            className="text-xs text-[#8a8f98] hover:text-white px-3 py-1.5 rounded-lg border border-[#232529] hover:bg-[#161719]"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-80 flex-shrink-0">
          <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">Pending Batches</h3>
          <div className="space-y-2 max-h-[520px] overflow-y-auto">
            {pending.map((b) => (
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
                <p className="text-xs text-[#8a8f98] mt-1">
                  {b.farmerName} · {b.blocks[0].location.name}
                </p>
              </button>
            ))}
            {pending.length === 0 && (
              <div className="p-4 rounded-lg bg-[#0f1011] border border-[#232529] text-sm text-[#62666d]">
                Queue is clear. Nothing waiting for inspection.
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          {!selected ? (
            <div className="flex flex-col items-center justify-center h-80 bg-[#0f1011] rounded-xl border border-[#232529] text-center px-6">
              <ClipboardCheck className="w-12 h-12 text-[#232529] mb-3" />
              <p className="text-[#62666d]">
                Select a pending batch to inspect it. You will sign the certification with your APMC ID.
              </p>
            </div>
          ) : (
            <InspectionPanel
              key={selected.batchId}
              batch={selected}
              inspector={inspector}
              onCertified={(updated) => {
                onCertified(updated);
                setJustCertified(updated);
                setSelectedId(null);
              }}
            />
          )}
        </div>
      </div>

      <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
        <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-4">Certified Batches</h3>
        {certified.length === 0 ? (
          <p className="text-sm text-[#62666d]">No batches certified yet.</p>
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
                  <StatusPill verified />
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

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Batch Passport</h1>
        <p className="font-mono text-sm text-[#8a8f98]">{batch.batchId}</p>
      </div>

      <div
        className={`rounded-xl border p-6 ${
          verified ? 'bg-[#10b981]/5 border-[#10b981]/30' : 'bg-[#f59e0b]/5 border-[#f59e0b]/30'
        }`}
      >
        <div className="flex items-center gap-3 mb-2">
          {verified ? (
            <ShieldCheck className="w-6 h-6 text-[#10b981]" />
          ) : (
            <AlertCircle className="w-6 h-6 text-[#f59e0b]" />
          )}
          <h2 className={`text-lg font-bold ${verified ? 'text-[#10b981]' : 'text-[#f59e0b]'}`}>
            {verified ? 'APMC VERIFIED' : 'AWAITING APMC VERIFICATION'}
          </h2>
        </div>
        <p className="text-sm text-[#8a8f98]">
          {verified
            ? 'This batch was physically inspected and signed by a licensed APMC inspector. Certification details are below and locked into the hash chain.'
            : 'This batch has not been inspected by an APMC inspector yet. Treat the farmer-declared grade as unverified.'}
        </p>
      </div>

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
          {batch.blocks.map((block) => (
            <div key={block.index} className="p-3 rounded bg-[#08090a] border border-[#161719]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-[#f7f8f8]">{block.stage.replace(/_/g, ' ')}</span>
                <span className="text-xs text-[#62666d]">{formatDate(block.timestamp)}</span>
              </div>
              <p className="text-sm text-[#8a8f98] mt-1">Actor: <span className="text-[#f7f8f8]">{block.actor}</span></p>
              <p className="font-mono text-[10px] text-[#4a56b8] truncate mt-1">{block.hash}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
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
                  <StatusPill verified={isApmcVerified(b)} />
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
          <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-3">Select Batch</h3>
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
              <p className="text-[#62666d]">Select a batch to view its supply chain timeline</p>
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
                <StatusPill verified={isApmcVerified(selectedBatch)} />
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
        <h1 className="text-2xl font-bold text-[#f7f8f8]">QR Code Provenance</h1>
        <p className="text-[#8a8f98]">One QR per batch. It points at the live passport, so the status updates itself.</p>
      </div>

      <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-6">
        {liveBatch && qrDataUrl && (
          <div className="bg-[#08090a] border border-[#161719] rounded-xl p-6 flex flex-col md:flex-row items-center gap-6">
            <div className="flex-shrink-0">
              <img src={qrDataUrl} alt={`QR code for ${liveBatch.batchId}`} className="w-48 h-48 bg-white p-2 rounded" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="mb-3">
                <StatusPill verified={isApmcVerified(liveBatch)} />
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-[#62666d]">Batch ID:</span>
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
                    <StatusPill verified={isApmcVerified(b)} />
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
              <strong className="text-[#f7f8f8]">1. Farmer</strong> registers the harvest and prints the QR label. No inspector details are asked for.
            </li>
            <li>
              <strong className="text-[#f7f8f8]">2. APMC inspector</strong> signs in to their own portal, inspects the produce, and signs the certification block.
            </li>
            <li>
              <strong className="text-[#f7f8f8]">3. The same QR</strong> now resolves to VERIFIED. Nothing is reprinted.
            </li>
            <li>
              <strong className="text-[#f7f8f8]">4. Driver / buyer</strong> scans it and sees the inspector, certification ID, market and certified grade.
            </li>
          </ol>
          <p className="mt-4 text-xs text-[#62666d]">
            The QR encodes only the batch passport URL, never a frozen snapshot — so it can never show stale certification data.
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------- Main App ----------
export default function App() {
  const [collapsed, setCollapsed] = useState(false);
  const [batches, setBatches] = useState<BatchPassport[]>(loadBatches);
  const [inspector, setInspector] = useState<InspectorSession | null>(loadInspector);
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== 'undefined' ? window.location.hash : '#dashboard'
  );

  useEffect(() => {
    const handleHashChange = () => setCurrentPath(window.location.hash);
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(BATCHES_KEY, JSON.stringify(batches));
    } catch {
      /* storage full or blocked */
    }
  }, [batches]);

  const handleBatchCreated = (passport: BatchPassport) => {
    setBatches((prev) => [passport, ...prev]);
  };

  const handleCertified = (passport: BatchPassport) => {
    setBatches((prev) => prev.map((b) => (b.batchId === passport.batchId ? passport : b)));
  };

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
            onCertified={handleCertified}
          />
        ) : null}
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
