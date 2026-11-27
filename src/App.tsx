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
} from 'lucide-react';
import { BatchPassport, createGenesisBatch, appendBlock, verifyHashChainIntegrity } from './lib/cryptoChain';
import { CROP_PROFILES, calculateRemainingShelfLife } from './lib/spoilageKinetics';
import { calculateCarbonAudit } from './lib/carbonAudit';
import { VERIFIED_COLD_HUBS, findNearestRescueHub } from './lib/coldChainNetwork';

// ---------- Component: Sidebar ----------
function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard', href: '#dashboard' },
    { icon: Package, label: 'Create Batch', href: '#create-batch' },
    { icon: ShieldCheck, label: 'Verify Passport', href: '#verify-passport' },
    { icon: Activity, label: 'Supply Chain', href: '#supply-chain' },
    { icon: BarChart3, label: 'Spoilage Monitor', href: '#spoilage-monitor' },
    { icon: MapPin, label: 'Cold Hubs', href: '#cold-hubs' },
    { icon: QrCode, label: 'QR Codes', href: '#qr-codes' },
    { icon: Settings, label: 'Settings', href: '#settings' },
  ];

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
        <button onClick={onToggle} className="p-2 hover:bg-[#161719] rounded-lg">
          {collapsed ? <ChevronRight size={20} /> : <X size={20} />}
        </button>
      </div>

      <nav className="flex-1 py-4 overflow-y-auto">
        {navItems.map((item) => (
          <a
            key={item.label}
            href={item.href}
            className={`flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors ${
              item.href === '#dashboard'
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
function StatCard({ title, value, delta, icon }: { title: string; value: string; delta?: string; icon: any }) {
  return (
    <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="w-8 h-8 rounded bg-[#161719] flex items-center justify-center text-[#5e6ad2]">
          <icon className="w-5 h-5" />
        </div>
        <div className="w-8 h-8 rounded-full bg-[#232529] flex items-center justify-center text-[10px] text-[#62666d]">
          LIVE
        </div>
      </div>
      <p className="text-xs font-medium text-[#62666d] uppercase tracking-wider mb-1">{title}</p>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-bold text-[#f7f8f8]">{value}</span>
        {delta && (
          <span className="text-xs font-medium text-[#10b981]">{delta}</span>
        )}
      </div>
    </div>
  );
}

// ---------- Page: Dashboard ----------
function Dashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Dashboard</h1>
        <p className="text-[#8a8f98]">Cold-chain provenance at a glance.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Batches" value="24" delta="+3 today" icon={Package} />
        <StatCard title="Carbon Saved" value="1.2t" delta="-12% vs baseline" icon={BarChart3} />
        <StatCard title="Avg Spoilage Risk" value="Low" delta="2 batches critical" icon={AlertCircle} />
        <StatCard title="Chain Integrity" value="100%" delta="All verified" icon={ShieldCheck} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
          <h2 className="text-lg font-bold text-[#f7f8f8] mb-4">Recent Activity</h2>
          <div className="space-y-3">
            {[
              { actor: 'Rajesh Patil', stage: 'FARM_HARVEST', time: '2h ago', status: 'verified' },
              { actor: 'Dhaval Patel', stage: 'DRIVER_HANDOFF', time: '5h ago', status: 'verified' },
              { actor: 'Bhaven Joshi', stage: 'TRANSIT_TELEMETRY', time: '1d ago', status: 'elevated' },
            ].map((item) => (
              <div key={item.stage} className="flex items-center gap-3 py-2 border-b border-[#161719]/50 last:border-0">
                <div className="w-2 h-2 rounded-full bg-[#10b981]" />
                <div className="flex-1">
                  <p className="text-sm text-[#f7f8f8]">{item.actor}</p>
                  <p className="text-xs text-[#62666d]">{item.stage.replace('_', ' ')}</p>
                </div>
                <span className={`text-xs font-medium ${item.status === 'verified' ? 'text-[#10b981]' : 'text-[#f59e0b]'}`}>
                  {item.status}
                </span>
                <span className="text-xs text-[#62666d]">{item.time}</span>
              </div>
            ))}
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
          </div>
        </div>
      </div>
    </div>
  );
}// ---------- Page: CreateBatch ----------
function CreateBatch({ onBatchCreated }: { onBatchCreated: (passport: BatchPassport) => void }) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    crop: '',
    variety: '',
    weightKg: '',
    initialGrade: 'Grade A' as const,
    farmerName: '',
    farmLocationName: '',
    farmerPhone: '',
    apmcInspectorName: '',
    apmcCertificationId: '',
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
        farmLocationName: form.farmLocationName,
        farmCoords,
        apmcCertificationId: form.apmcCertificationId || undefined,
      });
      setCreatedPassport(passport);
      onBatchCreated(passport);
    } catch (err) {
      setError('Failed to create batch passport. Please check your inputs.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">Create Batch Passport</h1>
        <p className="text-[#8a8f98]">Register a new farm batch into the tamper-proof hash chain.</p>
      </div>

      {createdPassport && (
        <div className="bg-[#0f1011] border border-[#10b981]/30 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <CheckCircle2 className="w-5 h-5 text-[#10b981]" />
            <span className="font-medium text-[#f7f8f8]">Batch passport created successfully</span>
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
              <p className="text-xs text-[#62666d] uppercase">Crop</p>
              <p className="text-[#f7f8f8]">{createdPassport.crop}</p>
            </div>
            <div>
              <p className="text-xs text-[#62666d] uppercase">APMC Cert ID</p>
              <p className="font-mono text-[#f7f8f8]">{createdPassport.apmcCertificationId || 'Not provided'}</p>
            </div>
            <div className="md:col-span-2">
              <p className="text-xs text-[#62666d] uppercase">Genesis Block Hash</p>
              <p className="font-mono text-xs text-[#f7f8f8] truncate">{createdPassport.blocks[0].hash}</p>
            </div>
          </div>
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
            <label className="text-xs font-medium text-[#8a8f98] uppercase">Initial Grade</label>
            <select
              name="initialGrade"
              value={form.initialGrade}
              onChange={(e) => setForm({ ...form, initialGrade: e.target.value as any })}
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            >
              <option value="Grade A">Grade A</option>
              <option value="Grade B">Grade B</option>
              <option value="Grade C">Grade C</option>
            </select>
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98] uppercase">APMC Inspector Name</label>
            <input
              name="apmcInspectorName"
              value={form.apmcInspectorName}
              onChange={(e) => setForm({ ...form, apmcInspectorName: e.target.value })}
              placeholder="Enter APMC inspector name"
              required
              className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98] uppercase">APMC Certification ID</label>
            <input
              name="apmcCertificationId"
              value={form.apmcCertificationId}
              onChange={(e) => setForm({ ...form, apmcCertificationId: e.target.value })}
              placeholder="e.g., APMC-MH-2024-12345"
              required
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
          <button onClick={handleVerify} disabled={loading} className="bg-[#5e6ad2] hover:bg-[#4a56b8] disabled:bg-[#2e3035] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          </button>
        </div>

        {verification && (
          <div className={`p-4 rounded-lg border`}>
            <div className="flex items-center gap-3 mb-3">
              {verification.isValid ? (
                <CheckCircle2 className="w-5 h-5 text-[#10b981]" />
              ) : (
                <AlertCircle className="w-5 h-5 text-[#f43f5e]" />
              )}
              <span className={`font-medium`}>
                {verification.isValid ? 'INTEGRITY VERIFIED' : 'INTEGRITY COMPROMISED'}
              </span>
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
              <div key={b.batchId} className="flex items-center justify-between p-3 bg-[#08090a] rounded border border-[#161719]/50">
                <div>
                  <p className="text-sm font-medium text-[#f7f8f8]">{b.batchId}</p>
                  <p className="text-xs text-[#62666d]">{b.crop} - {b.farmerName}</p>
                </div>
                <span className="text-xs font-mono text-[#8a8f98]">{b.blocks.length} blocks</span>
              </div>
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
    DRIVER_HANDOFF: '#3b82f6',
    TRANSIT_TELEMETRY: '#f59e0b',
    EMERGENCY_RESCUE: '#ef4444',
    MANDI_DELIVERY: '#8b5cf6',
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
                className={`cursor-pointer p-3 rounded-lg border transition-colors`}
              >
                <p className="text-sm font-medium">{b.batchId}</p>
                <p className="text-xs text-[#62666d]">{b.blocks.length} blocks · {b.crop}</p>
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
              <div className="flex items-center gap-3 mb-6">
                <span className="px-2 py-1 rounded bg-[#161719] text-xs font-medium text-[#f7f8f8]">
                  {selectedBatch.batchId}
                </span>
                <span className="text-xs text-[#62666d]">· {selectedBatch.crop} · {selectedBatch.initialGrade}</span>
              </div>

              <div className="relative">
                <div className="absolute left-3 top-3 bottom-3 w-0.5 bg-[#232529]" />

                {selectedBatch.blocks.map((block, index) => {
                  const isLast = index === selectedBatch.blocks.length - 1;
                  const color = stageColors[block.stage] ?? '#62666d';
                  return (
                    <div key={block.index} className="relative pl-10 mb-8 last:mb-0">
                      <div className="absolute left-0 top-1 w-3 h-3 rounded-full border-2 border-white bg-[#08090a]" style={{ borderColor: color }} />
                      <div className="absolute left-0 top-1 w-1 h-1.5 rounded-full bg-current" style={{ backgroundColor: color }} />
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-[#f7f8f8] uppercase">{block.stage.replace('_', ' ')}</span>
                        <span className="text-xs text-[#62666d]">{new Date(block.timestamp).toLocaleString()}</span>
                      </div>
                      <div className="space-y-1 text-sm">
                        <p className="text-[#8a8f98]">Actor: <span className="text-[#f7f8f8]">{block.actor}</span></p>
                        <p className="text-[#8a8f98]">Location: <span className="text-[#f7f8f8]">{block.location.name}</span></p>
                        <p className="text-[#8a8f98]">Hash: <span className="font-mono text-xs text-[#4a56b8] truncate max-w-xs">{block.hash}</span></p>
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
            <button onClick={handleCalculate} className="w-full bg-[#5e6ad2] hover:bg-[#4a56b8] text-white font-medium py-2 rounded-lg transition-colors">
              Calculate
            </button>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6">
            <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-4">Results</h3>
            {!result ? (
              <p className="text-[#62666d] text-center py-8">Enter values and calculate to see spoilage analysis.</p>
            ) : (<>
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
                    className={`h-full transition-all duration-700`}
                    style={{ width: `${Math.max(0, 100 - result.healthPercent)}%` }}
                  />
                </div>
                <span className="text-xs font-medium w-20 text-right">
                  {result.healthPercent}% health
                </span>
              </div>

              <div className={`p-4 rounded-lg border`}>
                <p className={`text-sm font-medium`}>
                  {result.urgencyStatus.replace('_', ' ')}
                </p>
                <p className="text-xs text-[#62666d] mt-1">
                  Optimal range: {profile.optimalTempMin}°C to {profile.optimalTempMax}°C · Critical: {profile.criticalTemp}°C
                </p>
              </div>
            </>)}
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
            <input value={lat} onChange={(e) => setLat(e.target.value)} className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98]">Longitude</label>
            <input value={lon} onChange={(e) => setLon(e.target.value)} className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-[#8a8f98]">Cargo (tonnes)</label>
            <input value={tonnes} onChange={(e) => setTonnes(e.target.value)} className="w-full bg-[#08090a] border border-[#232529] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#5e6ad2]" />
          </div>
          <div className="flex items-end">
            <button onClick={handleFind} className="w-full bg-[#5e6ad2] hover:bg-[#4a56b8] text-white font-medium py-2 rounded-lg transition-colors">
              Find Nearest Hub
            </button>
          </div>
        </div>

        {rescue && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="col-span-2 p-4 rounded bg-[#08090a] border border-[#161719]">
              <h3 className="text-sm font-medium text-[#8a8f98] uppercase mb-2">Rescue Hub</h3>
              <p className="text-lg font-bold text-[#f7f8f8]">{rescue.hub.name}</p>
              <p className="text-sm text-[#8a8f98]">{rescue.hub.city}, {rescue.hub.state}</p>
              <p className="text-sm text-[#8a8f98]">{rescue.hub.contactPerson} · {rescue.hub.phone}</p>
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
                  <td className="py-3 text-[#8a8f98]">{hub.city}, {hub.state}</td>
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

  const generateQR = async (batch: BatchPassport) => {
    try {
      const qr = await import('qrcode');
      const data = JSON.stringify({
        batchId: batch.batchId,
        crop: batch.crop,
        grade: batch.initialGrade,
        apmcCertId: batch.apmcCertificationId,
        verified: !!batch.apmcCertificationId,
        timestamp: batch.createdAt
      });
      const url = await qr.toDataURL(data);
      setQrDataUrl(url);
      setSelectedBatch(batch);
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#f7f8f8]">QR Code Provenance</h1>
        <p className="text-[#8a8f98]">Generate and scan QR codes for batch verification.</p>
      </div>

      <div className="bg-[#0f1011] border border-[#232529] rounded-xl p-6 space-y-6">
        {/* QR Display */}
        {selectedBatch && qrDataUrl && (
          <div className="bg-[#08090a] border border-[#161719] rounded-xl p-6 flex flex-col md:flex-row items-center gap-6">
            <div className="flex-shrink-0">
              <img src={qrDataUrl} alt="QR Code" className="w-48 h-48 bg-white p-2 rounded" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-[#62666d]">Batch ID:</span>
                <span className="font-mono text-[#f7f8f8]">{selectedBatch.batchId}</span>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-[#62666d]">Crop:</span>
                <span className="text-[#f7f8f8]">{selectedBatch.crop}</span>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-[#62666d]">Grade:</span>
                <span className="text-[#f7f8f8]">{selectedBatch.initialGrade}</span>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-[#62666d]">APMC Cert:</span>
                <span className="font-mono text-[#f7f8f8]">{selectedBatch.apmcCertificationId || 'Not verified'}</span>
              </div>
              <div className="flex items-center gap-2 mb-4">
                <span className="text-sm text-[#62666d]">Status:</span>
                <span className={`text-sm font-medium ${selectedBatch.apmcCertificationId ? 'text-[#10b981]' : 'text-[#f59e0b]'}`}>
                  {selectedBatch.apmcCertificationId ? 'VERIFIED' : 'PENDING VERIFICATION'}
                </span>
              </div>
              <button
                onClick={downloadQR}
                className="bg-[#5e6ad2] hover:bg-[#4a56b8] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                Download QR Code
              </button>
            </div>
          </div>
        )}

        {/* Batch List */}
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
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-sm text-[#f7f8f8]">{b.batchId}</span>
                    <span className={`text-xs font-medium ${b.apmcCertificationId ? 'text-[#10b981]' : 'text-[#f59e0b]'}`}>
                      {b.apmcCertificationId ? '✓ Verified' : '⏳ Pending'}
                    </span>
                  </div>
                  <p className="text-xs text-[#62666d]">{b.crop}</p>
                  <p className="text-xs text-[#8a8f98]">Grade: {b.initialGrade}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* How to Use */}
        <div className="bg-[#08090a] border border-[#161719] rounded-xl p-6">
          <h3 className="text-lg font-semibold text-[#f7f8f8] mb-3">How It Works</h3>
          <ol className="space-y-2 text-sm text-[#8a8f98]">
            <li><strong className="text-[#f7f8f8]">1. Farmer creates batch</strong> → QR generated with PENDING status</li>
            <li><strong className="text-[#f7f8f8]">2. APMC Inspector verifies</strong> → Same QR now shows VERIFIED with Certification ID</li>
            <li><strong className="text-[#f7f8f8]">3. Driver receives batch</strong> → Scans QR to confirm verification</li>
            <li><strong className="text-[#f7f8f8]">4. Anyone can scan</strong> → See full provenance and certification details</li>
          </ol>
          <p className="mt-4 text-xs text-[#62666d]">
            The QR code contains all batch data. Scanning it before APMC verification shows "PENDING". 
            After verification, scanning the same QR shows "VERIFIED" with full certification details.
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
  const [currentPath, setCurrentPath] = useState(() => 
    typeof window !== 'undefined' ? window.location.hash : '#dashboard'
  );

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentPath(window.location.hash);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleBatchCreated = (passport: BatchPassport) => {
    setBatches((prev) => [passport, ...prev]);
    window.location.hash = '#verify-passport';
  };

  return (
    <div className="min-h-screen bg-[#08090a] text-[#f7f8f8]">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      <TopBar onMenuClick={() => setCollapsed(!collapsed)} />
      <main className="ml-16 transition-all duration-300 p-8">
        {currentPath === '#dashboard' || currentPath === '' ? <Dashboard /> : null}
        {currentPath === '#create-batch' ? <CreateBatch onBatchCreated={handleBatchCreated} /> : null}
        {currentPath === '#verify-passport' ? <VerifyPassport batches={batches} /> : null}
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
