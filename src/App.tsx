import { useState, useEffect } from 'react';
import { 
  Play, Square, RefreshCw, Coffee, Shield, 
  Wifi, User, DollarSign, Clock, Layers, 
  CheckCircle, Plus, Minus, Trash2, Zap,
  Bell, FileText, Send, HelpCircle
} from 'lucide-react';

// Interfaces
interface FBItem {
  id: string;
  name: string;
  category: 'food' | 'beverage' | 'snack';
  price: number;
}

interface OrderItem {
  item: FBItem;
  quantity: number;
  notes?: string;
}

interface Table {
  id: number;
  number: string;
  type: 'STANDARD' | 'VIP' | 'VVIP';
  ratePerHour: number;
  status: 'AVAILABLE' | 'OCCUPIED' | 'WARNING' | 'CLEANING' | 'MAINTENANCE';
  iotRelayChannel: number;
  session?: {
    customerName: string;
    startTime: Date;
    billingMode: 'OPEN_TIME' | 'LIMIT_TIME';
    limitMinutes?: number;
    elapsedSeconds: number;
    fbOrders: OrderItem[];
  };
}

// Initial Static Data
const FB_MENU: FBItem[] = [
  { id: 'fb1', name: 'Nasi Goreng Gila', category: 'food', price: 45000 },
  { id: 'fb2', name: 'Mie Goreng Special', category: 'food', price: 38000 },
  { id: 'fb3', name: 'Chicken Cordon Bleu', category: 'food', price: 65000 },
  { id: 'fb4', name: 'Ice Lychee Tea', category: 'beverage', price: 25000 },
  { id: 'fb5', name: 'Es Kopi Susu Aren', category: 'beverage', price: 22000 },
  { id: 'fb6', name: 'Lemonade Punch', category: 'beverage', price: 28000 },
  { id: 'fb7', name: 'French Fries Extra Cheese', category: 'snack', price: 30000 },
  { id: 'fb8', name: 'Crispy Onion Rings', category: 'snack', price: 24000 },
  { id: 'fb9', name: 'Singkong Goreng Keju', category: 'snack', price: 26000 },
];

const INITIAL_TABLES: Table[] = [
  { id: 1, number: 'Meja 01', type: 'STANDARD', ratePerHour: 80000, status: 'AVAILABLE', iotRelayChannel: 1 },
  { id: 2, number: 'Meja 02', type: 'STANDARD', ratePerHour: 80000, status: 'AVAILABLE', iotRelayChannel: 2 },
  { id: 3, number: 'Meja 03', type: 'STANDARD', ratePerHour: 80000, status: 'AVAILABLE', iotRelayChannel: 3 },
  { id: 4, number: 'Meja 04', type: 'STANDARD', ratePerHour: 80000, status: 'AVAILABLE', iotRelayChannel: 4 },
  { id: 5, number: 'Meja 05 (VIP)', type: 'VIP', ratePerHour: 110000, status: 'AVAILABLE', iotRelayChannel: 5 },
  { id: 6, number: 'Meja 06 (VIP)', type: 'VIP', ratePerHour: 110000, status: 'AVAILABLE', iotRelayChannel: 6 },
  { id: 7, number: 'Meja 07 (VVIP)', type: 'VVIP', ratePerHour: 150000, status: 'AVAILABLE', iotRelayChannel: 7 },
  { id: 8, number: 'Meja 08 (VVIP)', type: 'VVIP', ratePerHour: 150000, status: 'AVAILABLE', iotRelayChannel: 8 },
];

export default function App() {
  const [tables, setTables] = useState<Table[]>(() => {
    // Populate Meja 05 as active initially for demonstrative aesthetics
    const data = [...INITIAL_TABLES];
    data[4] = {
      ...data[4],
      status: 'OCCUPIED',
      session: {
        customerName: 'Ahmad Faisal',
        startTime: new Date(Date.now() - 42 * 60 * 1000), // played 42 minutes ago
        billingMode: 'OPEN_TIME',
        elapsedSeconds: 42 * 60,
        fbOrders: [
          { item: FB_MENU[3], quantity: 2 }, // 2 Lychee Tea
          { item: FB_MENU[6], quantity: 1 }  // 1 French fries
        ]
      }
    };
    data[5] = {
      ...data[5],
      status: 'WARNING',
      session: {
        customerName: 'Grup Rian (Limit)',
        startTime: new Date(Date.now() - 56 * 60 * 1000), // played 56 minutes ago
        billingMode: 'LIMIT_TIME',
        limitMinutes: 60, // 60 minutes limit
        elapsedSeconds: 56 * 60,
        fbOrders: [
          { item: FB_MENU[0], quantity: 1 }, // 1 Nasi goreng
          { item: FB_MENU[4], quantity: 1 }  // 1 Kopi susu
        ]
      }
    };
    return data;
  });

  const [selectedTableId, setSelectedTableId] = useState<number>(5); // Meja 5 selected default
  const [currentTime, setCurrentTime] = useState(new Date());
  const [activeTab, setActiveTab] = useState<'session' | 'fb' | 'iot'>('session');

  // Start Session Modal States
  const [isStartModalOpen, setIsStartModalOpen] = useState(false);
  const [startTableId, setStartTableId] = useState<number | null>(null);
  const [custNameInput, setCustNameInput] = useState('');
  const [billingModeInput, setBillingModeInput] = useState<'OPEN_TIME' | 'LIMIT_TIME'>('OPEN_TIME');
  const [limitHoursInput, setLimitHoursInput] = useState('1');

  // Transfer Table Modal States
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState<number | null>(null);

  // QR Draft Orders State (Simulated)
  const [draftOrders, setDraftOrders] = useState<Array<{
    id: string;
    tableNumber: string;
    tableId: number;
    items: Array<{ item: FBItem; quantity: number }>;
  }>>([
    {
      id: 'dr1',
      tableNumber: 'Meja 05 (VIP)',
      tableId: 5,
      items: [{ item: FB_MENU[1], quantity: 1 }, { item: FB_MENU[5], quantity: 1 }] // 1 Mie Goreng, 1 Lemonade
    }
  ]);

  // IoT Logs
  const [iotLogs, setIotLogs] = useState<string[]>([
    '[SYSTEM] ESP32 controller connected at local IP 192.168.1.200',
    '[SYSTEM] Meja 05 LED Light Relay 5 turned ON automatically',
    '[SYSTEM] Meja 06 LED Light Relay 6 turned ON automatically'
  ]);

  // Real-time ticking for sessions & digital clock
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());

      setTables(prevTables => 
        prevTables.map(t => {
          if (!t.session || t.status === 'CLEANING' || t.status === 'MAINTENANCE') return t;

          const nextElapsed = t.session.elapsedSeconds + 1;
          let nextStatus = t.status;

          // Handle countdown alert for limit mode
          if (t.session.billingMode === 'LIMIT_TIME' && t.session.limitMinutes) {
            const remainingSeconds = (t.session.limitMinutes * 60) - nextElapsed;
            if (remainingSeconds <= 0) {
              // Auto turn off light simulator and change state
              nextStatus = 'WARNING';
              // Trigger auto log once
              if (remainingSeconds === 0) {
                logIoT(`[AUTO] Meja ${t.number.substring(5)} limit-time expired. Sending relay OFF command.`);
              }
            } else if (remainingSeconds <= 300) {
              // less than 5 minutes
              nextStatus = 'WARNING';
            }
          }

          return {
            ...t,
            status: nextStatus,
            session: {
              ...t.session,
              elapsedSeconds: nextElapsed
            }
          };
        })
      );
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const logIoT = (msg: string) => {
    setIotLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 15)]);
  };

  const selectedTable = tables.find(t => t.id === selectedTableId)!;

  // Formatting helpers
  const formatTime = (totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
  };

  // Billing Actions
  const handleOpenStartModal = (tableId: number) => {
    setStartTableId(tableId);
    setCustNameInput('');
    setBillingModeInput('OPEN_TIME');
    setLimitHoursInput('1');
    setIsStartModalOpen(true);
  };

  const handleStartSession = () => {
    if (!startTableId) return;

    setTables(prev => prev.map(t => {
      if (t.id !== startTableId) return t;

      logIoT(`[API-COMMAND] Starting billing session on Table ${t.number.substring(5)}. Sending relay ON command.`);
      logIoT(`[ESP32] Relay Channel ${t.iotRelayChannel} state changed to HIGH (Meja ${t.number.substring(5)} LED Active)`);

      return {
        ...t,
        status: 'OCCUPIED',
        session: {
          customerName: custNameInput || 'Pelanggan Walk-In',
          startTime: new Date(),
          billingMode: billingModeInput,
          limitMinutes: billingModeInput === 'LIMIT_TIME' ? parseInt(limitHoursInput) * 60 : undefined,
          elapsedSeconds: 0,
          fbOrders: []
        }
      };
    }));

    setIsStartModalOpen(false);
  };

  const handleStopSession = (tableId: number) => {
    setTables(prev => prev.map(t => {
      if (t.id !== tableId) return t;

      logIoT(`[API-COMMAND] Stopping session on Table ${t.number.substring(5)}. Sending relay OFF command.`);
      logIoT(`[ESP32] Relay Channel ${t.iotRelayChannel} state changed to LOW (Meja ${t.number.substring(5)} LED Red)`);

      return {
        ...t,
        status: 'CLEANING',
        session: undefined
      };
    }));
  };

  const handleSetAvailable = (tableId: number) => {
    setTables(prev => prev.map(t => {
      if (t.id !== tableId) return t;
      return {
        ...t,
        status: 'AVAILABLE'
      };
    }));
  };

  // Transfer Table Action
  const handleOpenTransferModal = () => {
    if (!selectedTable.session) return;
    setIsTransferModalOpen(true);
  };

  const handleTransferTable = () => {
    if (!transferTargetId || !selectedTable.session) return;

    const sessionData = { ...selectedTable.session };
    const oldTableNum = selectedTable.number;
    const targetTable = tables.find(t => t.id === transferTargetId)!;

    setTables(prev => prev.map(t => {
      // Deactivate old table
      if (t.id === selectedTableId) {
        logIoT(`[TRANSFER] Moving active session from Table ${t.number.substring(5)} to Table ${targetTable.number.substring(5)}.`);
        logIoT(`[ESP32] Relay Channel ${t.iotRelayChannel} state changed to LOW (Lampu Off)`);
        return {
          ...t,
          status: 'CLEANING',
          session: undefined
        };
      }
      // Activate target table
      if (t.id === transferTargetId) {
        logIoT(`[ESP32] Relay Channel ${t.iotRelayChannel} state changed to HIGH (Lampu On)`);
        return {
          ...t,
          status: 'OCCUPIED',
          session: sessionData
        };
      }
      return t;
    }));

    setSelectedTableId(transferTargetId);
    setIsTransferModalOpen(false);
    setTransferTargetId(null);
  };

  // F&B Actions
  const handleAddFBItem = (item: FBItem) => {
    if (!selectedTable.session) return;

    setTables(prev => prev.map(t => {
      if (t.id !== selectedTableId || !t.session) return t;

      const existingIndex = t.session.fbOrders.findIndex(order => order.item.id === item.id);
      let updatedOrders = [...t.session.fbOrders];

      if (existingIndex >= 0) {
        updatedOrders[existingIndex] = {
          ...updatedOrders[existingIndex],
          quantity: updatedOrders[existingIndex].quantity + 1
        };
      } else {
        updatedOrders.push({ item, quantity: 1 });
      }

      return {
        ...t,
        session: {
          ...t.session,
          fbOrders: updatedOrders
        }
      };
    }));
  };

  const handleUpdateFBQty = (itemId: string, increment: boolean) => {
    if (!selectedTable.session) return;

    setTables(prev => prev.map(t => {
      if (t.id !== selectedTableId || !t.session) return t;

      const updatedOrders = t.session.fbOrders.map(order => {
        if (order.item.id === itemId) {
          const nextQty = increment ? order.quantity + 1 : order.quantity - 1;
          return { ...order, quantity: Math.max(1, nextQty) };
        }
        return order;
      });

      return {
        ...t,
        session: {
          ...t.session,
          fbOrders: updatedOrders
        }
      };
    }));
  };

  const handleRemoveFBItem = (itemId: string) => {
    if (!selectedTable.session) return;

    setTables(prev => prev.map(t => {
      if (t.id !== selectedTableId || !t.session) return t;
      return {
        ...t,
        session: {
          ...t.session,
          fbOrders: t.session.fbOrders.filter(order => order.item.id !== itemId)
        }
      };
    }));
  };

  // QR Draft Verification
  const handleApproveDraft = (draftId: string, tableId: number, items: Array<{ item: FBItem; quantity: number }>) => {
    setTables(prev => prev.map(t => {
      if (t.id !== tableId || !t.session) return t;

      let updatedOrders = [...t.session.fbOrders];
      items.forEach(dItem => {
        const existingIndex = updatedOrders.findIndex(order => order.item.id === dItem.item.id);
        if (existingIndex >= 0) {
          updatedOrders[existingIndex].quantity += dItem.quantity;
        } else {
          updatedOrders.push({ item: dItem.item, quantity: dItem.quantity });
        }
      });

      return {
        ...t,
        session: {
          ...t.session,
          fbOrders: updatedOrders
        }
      };
    }));

    setDraftOrders(prev => prev.filter(d => d.id !== draftId));
    logIoT(`[QR-ORDER] Waitstaff verified & approved F&B items for Table ${tables.find(t => t.id === tableId)!.number.substring(5)}. Sent to KDS.`);
  };

  const handleRejectDraft = (draftId: string) => {
    setDraftOrders(prev => prev.filter(d => d.id !== draftId));
  };

  // Bill Calculations
  const calculateTableCost = (table: Table) => {
    if (!table.session) return 0;
    const elapsedHrs = table.session.elapsedSeconds / 3600;
    // Calculate per-minute base cost
    const ratePerMin = table.ratePerHour / 60;
    const elapsedMins = Math.ceil(table.session.elapsedSeconds / 60);
    return elapsedMins * ratePerMin;
  };

  const calculateFBCost = (table: Table) => {
    if (!table.session) return 0;
    return table.session.fbOrders.reduce((sum, order) => sum + (order.item.price * order.quantity), 0);
  };

  const tableCost = calculateTableCost(selectedTable);
  const fbCost = calculateFBCost(selectedTable);
  const subtotal = tableCost + fbCost;
  const tax = subtotal * 0.1; // 10% PB1 tax
  const service = subtotal * 0.05; // 5% service charge
  const grandTotal = subtotal + tax + service;

  // Active Statistics
  const activeTablesCount = tables.filter(t => t.status === 'OCCUPIED' || t.status === 'WARNING').length;
  const occupancyRate = (activeTablesCount / tables.length) * 100;

  return (
    <div className="flex flex-col min-h-screen bg-[#0B0F19] text-[#E2E8F0]">
      
      {/* Top Navbar */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#1E293B] bg-[#111827] sticky top-0 z-10 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-[#10B981] to-[#059669] shadow-md shadow-[#10B981]/20">
            <span className="font-bold text-xl text-[#0B0F19] font-display">C</span>
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight font-display bg-gradient-to-r from-white via-slate-100 to-[#10B981] bg-clip-text text-transparent">
              CueMaster <span className="font-serif italic font-semibold text-[#10B981]">POS</span>
            </h1>
            <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Billiard Billing & Lounge Systems</p>
          </div>
        </div>

        {/* Real-time Indicators */}
        <div className="hidden md:flex items-center gap-6">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1F2937] border border-slate-700/50">
            <Wifi className="w-4 h-4 text-[#10B981]" />
            <span className="text-xs text-slate-300 font-medium">IoT: Connected (ESP32)</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1F2937] border border-slate-700/50">
            <RefreshCw className="w-4 h-4 text-[#10B981] animate-spin" style={{ animationDuration: '6s' }} />
            <span className="text-xs text-slate-300 font-medium">Cloud Sync: Active</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1F2937] border border-slate-700/50">
            <User className="w-4 h-4 text-emerald-400" />
            <span className="text-xs text-slate-300 font-medium">Kasir: Budi Utomo</span>
          </div>
          <div className="text-right">
            <span className="block text-xs font-semibold text-slate-400 font-display">{currentTime.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}</span>
            <span className="block text-sm font-bold text-[#10B981] font-mono leading-none mt-1">{currentTime.toLocaleTimeString('id-ID')}</span>
          </div>
        </div>
      </header>

      {/* Main KPI Stats Dashboard */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4 px-6 py-4 bg-[#0F172A]/50 border-b border-[#1E293B]">
        <div className="p-4 rounded-xl border border-slate-800 bg-[#151C2C]/50 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Keterisian Meja</span>
            <h3 className="text-2xl font-bold font-display text-white mt-1">{activeTablesCount} / {tables.length} <span className="text-xs text-[#10B981] font-normal">({occupancyRate.toFixed(0)}%)</span></h3>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-[#10B981]">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-800 bg-[#151C2C]/50 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Durasi Aktif</span>
            <h3 className="text-2xl font-bold font-display text-white mt-1">
              {tables.reduce((sum, t) => sum + (t.session ? Math.floor(t.session.elapsedSeconds / 60) : 0), 0)} Min
            </h3>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-500">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-800 bg-[#151C2C]/50 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Pendapatan F&B</span>
            <h3 className="text-2xl font-bold font-display text-[#10B981] mt-1">
              {formatCurrency(tables.reduce((sum, t) => sum + calculateFBCost(t), 0) + 1250000)}
            </h3>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-[#10B981]">
            <Coffee className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-800 bg-[#151C2C]/50 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Transaksi Hari Ini</span>
            <h3 className="text-2xl font-bold font-display text-white mt-1">{formatCurrency(3450000)}</h3>
          </div>
          <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-400">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Main Workspace Layout */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        
        {/* Left Column: Billiard Tables Peta Grid (Col 7) */}
        <div className="lg:col-span-7 p-6 border-r border-[#1E293B] overflow-y-auto max-h-[calc(100vh-210px)]">
          
          {/* QR Code Draft Alert Banner */}
          {draftOrders.length > 0 && (
            <div className="mb-6 p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 animate-pulse-slow flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
                  <Bell className="w-5 h-5 animate-bounce" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-400">Pemesanan F&B dari QR Meja Pelanggan</h4>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {draftOrders[0].tableNumber} memesan {draftOrders[0].items.map(i => `${i.quantity}x ${i.item.name}`).join(', ')}.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end md:self-auto">
                <button 
                  onClick={() => handleRejectDraft(draftOrders[0].id)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition"
                >
                  Tolak
                </button>
                <button 
                  onClick={() => handleApproveDraft(draftOrders[0].id, draftOrders[0].tableId, draftOrders[0].items)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition flex items-center gap-1.5"
                >
                  <CheckCircle className="w-3.5 h-3.5" /> Konfirmasi Pelayan
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold font-display text-white">Denah Arena Meja Billiard</h2>
            <div className="flex gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-700"></span> Kosong
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]"></span> Bermain
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Limit Hampir Habis
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-600"></span> Pembersihan
              </div>
            </div>
          </div>

          {/* Grid Layout */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 gap-5">
            {tables.map(table => {
              const isSelected = table.id === selectedTableId;
              const isActive = table.status === 'OCCUPIED' || table.status === 'WARNING';
              const isLimit = table.session?.billingMode === 'LIMIT_TIME';
              const remaining = isLimit && table.session?.limitMinutes 
                ? (table.session.limitMinutes * 60) - table.session.elapsedSeconds
                : null;

              // Styling states
              let cardStyle = 'glass-panel hover:border-slate-600/50 hover:bg-[#151C2C]/30';
              let neonBorder = '';
              let glowAnimation = '';

              if (table.status === 'OCCUPIED') {
                cardStyle = 'glass-panel-active';
                neonBorder = 'neon-border-green border-[#10B981]/40';
                glowAnimation = 'table-glow-active';
              } else if (table.status === 'WARNING') {
                cardStyle = 'border-amber-500/40 bg-amber-500/[0.02]';
                neonBorder = 'neon-border-yellow border-amber-500/50';
                glowAnimation = 'table-glow-warning';
              } else if (table.status === 'CLEANING') {
                cardStyle = 'border-yellow-600/30 bg-yellow-600/[0.02] opacity-80';
              } else if (table.status === 'MAINTENANCE') {
                cardStyle = 'border-red-600/30 bg-red-600/[0.02] opacity-50';
              }

              if (isSelected) {
                cardStyle += ' ring-2 ring-[#10B981] scale-[1.01]';
              }

              return (
                <div 
                  key={table.id}
                  onClick={() => setSelectedTableId(table.id)}
                  className={`p-5 rounded-2xl cursor-pointer transition-all duration-300 flex flex-col justify-between min-h-[170px] ${cardStyle} ${neonBorder} ${glowAnimation}`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          table.type === 'VVIP' ? 'bg-red-500/20 text-red-400' :
                          table.type === 'VIP' ? 'bg-purple-500/20 text-purple-400' : 'bg-slate-800 text-slate-400'
                        }`}>
                          {table.type}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">IoT Ch: {table.iotRelayChannel}</span>
                      </div>
                      <h3 className="text-xl font-bold font-display text-white mt-1.5">{table.number}</h3>
                    </div>

                    {/* Lamp indicator status */}
                    <div className="flex items-center gap-1.5">
                      <Zap className={`w-4 h-4 ${isActive ? 'text-[#10B981] fill-[#10B981]' : 'text-slate-600'}`} />
                      <span className={`text-[10px] font-bold ${isActive ? 'text-[#10B981]' : 'text-slate-500'}`}>
                        {isActive ? 'LED ON' : 'LED OFF'}
                      </span>
                    </div>
                  </div>

                  {/* Middle Area: Timer Display */}
                  <div className="my-4">
                    {table.session ? (
                      <div className="flex items-baseline justify-between">
                        <div>
                          <p className="text-[10px] text-slate-400 uppercase tracking-wide">Pemain</p>
                          <p className="text-sm font-bold text-slate-200 line-clamp-1">{table.session.customerName}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-slate-400 uppercase tracking-wide">Durasi</p>
                          <p className="text-lg font-bold font-mono text-white leading-none">
                            {formatTime(table.session.elapsedSeconds)}
                          </p>
                          {isLimit && remaining !== null && (
                            <p className={`text-[10px] font-semibold mt-0.5 ${remaining <= 300 ? 'text-amber-500 animate-pulse' : 'text-slate-400'}`}>
                              Sisa: {remaining <= 0 ? 'Waktu Habis!' : `${Math.ceil(remaining / 60)} M`}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : table.status === 'CLEANING' ? (
                      <p className="text-sm font-semibold text-yellow-500 flex items-center gap-1.5">
                        🧼 Sedang dibersihkan...
                      </p>
                    ) : table.status === 'MAINTENANCE' ? (
                      <p className="text-sm font-semibold text-red-500 flex items-center gap-1.5">
                        🛠️ Meja sedang diservis
                      </p>
                    ) : (
                      <p className="text-sm text-slate-500 italic font-medium">Meja Kosong (Tersedia)</p>
                    )}
                  </div>

                  {/* Card Footer: Quick Actions */}
                  <div className="border-t border-slate-800/40 pt-3 flex justify-between items-center">
                    <p className="text-xs font-semibold text-[#10B981]">{formatCurrency(table.ratePerHour)}<span className="text-[9px] text-slate-500 font-normal">/jam</span></p>
                    
                    {table.session ? (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStopSession(table.id);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white font-bold text-xs transition flex items-center gap-1"
                      >
                        <Square className="w-3 h-3 fill-current" /> Stop Billing
                      </button>
                    ) : table.status === 'CLEANING' ? (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSetAvailable(table.id);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-yellow-500/10 hover:bg-yellow-500 hover:text-slate-950 font-bold text-xs text-yellow-400 transition"
                      >
                        Set Tersedia
                      </button>
                    ) : table.status === 'AVAILABLE' ? (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenStartModal(table.id);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#10B981]/10 hover:bg-[#10B981] text-[#10B981] hover:text-[#0B0F19] font-bold text-xs transition flex items-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current" /> Mulai Meja
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-500 font-semibold">Tidak Aktif</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Interactive Detail & Checkout Pane (Col 5) */}
        <div className="lg:col-span-5 border-l border-[#1E293B] bg-[#111827]/80 flex flex-col justify-between max-h-[calc(100vh-210px)]">
          
          {/* Detail Tabs Header */}
          <div className="flex border-b border-[#1E293B] bg-[#0F172A]">
            <button 
              onClick={() => setActiveTab('session')}
              className={`flex-1 py-3 text-xs font-bold font-display uppercase tracking-wider transition ${
                activeTab === 'session' ? 'text-[#10B981] border-b-2 border-[#10B981]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Billing {selectedTable.session && `(${selectedTable.number.substring(5)})`}
            </button>
            <button 
              onClick={() => setActiveTab('fb')}
              disabled={!selectedTable.session}
              className={`flex-1 py-3 text-xs font-bold font-display uppercase tracking-wider transition ${
                !selectedTable.session ? 'opacity-40 cursor-not-allowed' : ''
              } ${
                activeTab === 'fb' ? 'text-[#10B981] border-b-2 border-[#10B981]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Order F&B POS
            </button>
            <button 
              onClick={() => setActiveTab('iot')}
              className={`flex-1 py-3 text-xs font-bold font-display uppercase tracking-wider transition ${
                activeTab === 'iot' ? 'text-[#10B981] border-b-2 border-[#10B981]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              IoT Control
            </button>
          </div>

          {/* Dynamic Pane Content */}
          <div className="flex-1 p-6 overflow-y-auto max-h-[calc(100vh-500px)]">
            
            {/* TAB 1: Billing Detail */}
            {activeTab === 'session' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">Status Billing: {selectedTable.number}</h3>
                  <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                    selectedTable.session ? 'bg-[#10B981]/15 text-[#10B981]' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {selectedTable.session ? 'AKTIF' : 'KOSONG / STANDBY'}
                  </span>
                </div>

                {selectedTable.session ? (
                  <div className="space-y-4">
                    
                    {/* Customer Info Card */}
                    <div className="p-4 rounded-xl border border-slate-800 bg-[#151C2C]/50 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Nama Pelanggan:</span>
                        <span className="font-bold text-white">{selectedTable.session.customerName}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Mode Sewa Meja:</span>
                        <span className="font-bold text-emerald-400 uppercase">{selectedTable.session.billingMode.replace('_', ' ')}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Waktu Mulai:</span>
                        <span className="font-mono text-slate-300">{selectedTable.session.startTime.toLocaleTimeString('id-ID')}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Laju Tarif Sewa:</span>
                        <span className="font-bold text-slate-300">{formatCurrency(selectedTable.ratePerHour)} / jam</span>
                      </div>
                    </div>

                    {/* Quick Session Actions */}
                    <div className="flex gap-2">
                      <button 
                        onClick={handleOpenTransferModal}
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-700 hover:border-slate-600 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Pindah Meja
                      </button>
                      <button 
                        onClick={() => {
                          logIoT(`[PAUSE] Sesi Meja ${selectedTable.number.substring(5)} dijeda sementara oleh Kasir.`);
                        }}
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-700 hover:border-slate-600 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition flex items-center justify-center gap-1.5"
                      >
                        ⏸️ Jeda Waktu
                      </button>
                    </div>

                    {/* Active F&B Items Ordered List */}
                    <div className="space-y-3">
                      <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider">F&B yang Dipesan</h4>
                      {selectedTable.session.fbOrders.length > 0 ? (
                        <div className="space-y-2">
                          {selectedTable.session.fbOrders.map(order => (
                            <div key={order.item.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-800/60 bg-[#151C2C]/30 text-xs">
                              <div>
                                <p className="font-bold text-white">{order.item.name}</p>
                                <p className="text-[10px] text-slate-400">{formatCurrency(order.item.price)} x {order.quantity}</p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="font-bold text-slate-200">{formatCurrency(order.item.price * order.quantity)}</span>
                                <div className="flex items-center gap-1">
                                  <button 
                                    onClick={() => handleUpdateFBQty(order.item.id, false)}
                                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <button 
                                    onClick={() => handleUpdateFBQty(order.item.id, true)}
                                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                  <button 
                                    onClick={() => handleRemoveFBItem(order.item.id)}
                                    className="p-1 rounded bg-red-950 text-red-400 hover:bg-red-900 ml-1"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">Belum ada pesanan F&B di meja ini. Klik Tab 'Order F&B POS' di atas untuk menambah menu.</p>
                      )}
                    </div>

                  </div>
                ) : (
                  <div className="h-48 rounded-xl border border-dashed border-slate-800 flex flex-col items-center justify-center text-center p-6 bg-[#151C2C]/10">
                    <Clock className="w-8 h-8 text-slate-600 mb-2" />
                    <p className="text-sm font-semibold text-slate-400">Meja Ini Sedang Kosong</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-[240px]">Nyalakan sewa meja ini untuk mulai memesankan F&B atau melacak durasi sewa.</p>
                    <button 
                      onClick={() => handleOpenStartModal(selectedTable.id)}
                      className="px-4 py-2 mt-4 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-[#0B0F19] font-extrabold text-xs transition flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" /> Mulai Meja Baru
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: F&B Menu Catalog (POS Panel) */}
            {activeTab === 'fb' && selectedTable.session && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">Katalog Menu Food & Beverage</h3>
                  <span className="text-xs font-semibold text-[#10B981]">Ditempatkan ke {selectedTable.number}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {FB_MENU.map(item => (
                    <div 
                      key={item.id} 
                      onClick={() => handleAddFBItem(item)}
                      className="p-3 rounded-xl border border-slate-800 hover:border-slate-700 bg-[#151C2C]/40 hover:bg-[#151C2C]/80 cursor-pointer transition flex flex-col justify-between min-h-[100px]"
                    >
                      <div className="flex items-start justify-between">
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                          item.category === 'food' ? 'bg-red-500/10 text-red-400' :
                          item.category === 'beverage' ? 'bg-blue-500/10 text-blue-400' : 'bg-yellow-500/10 text-yellow-500'
                        }`}>
                          {item.category.toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white line-clamp-1">{item.name}</h4>
                        <p className="text-xs font-extrabold text-[#10B981] mt-1">{formatCurrency(item.price)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: IoT ESP32 Connection and Control Panel */}
            {activeTab === 'iot' && (
              <div className="space-y-5">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Modul Pengujian Hardware IoT</h3>
                
                {/* Simulated hardware state card */}
                <div className="p-4 rounded-xl border border-slate-800 bg-[#151C2C]/60 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300 font-semibold">Tujuan Panel Relai:</span>
                    <span className="text-xs font-mono bg-slate-800 px-2 py-1 rounded text-emerald-400 font-semibold">ESP32_CUE_HUB (192.168.1.200)</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-800/60 pt-3">
                    <span className="text-xs text-slate-300 font-semibold">Saluran Relay Lampu:</span>
                    <span className="text-xs font-bold text-white">Channel {selectedTable.iotRelayChannel} ({selectedTable.number})</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-800/60 pt-3">
                    <span className="text-xs text-slate-300 font-semibold">Status Relai Saat Ini:</span>
                    <span className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                      selectedTable.status === 'OCCUPIED' || selectedTable.status === 'WARNING'
                        ? 'bg-[#10B981]/15 text-[#10B981]' 
                        : 'bg-red-500/10 text-red-500'
                    }`}>
                      {selectedTable.status === 'OCCUPIED' || selectedTable.status === 'WARNING' ? 'ACTIVE (HIGH)' : 'INACTIVE (LOW)'}
                    </span>
                  </div>
                  
                  {/* Local manual override */}
                  <div className="flex gap-3 border-t border-slate-800/60 pt-4">
                    <button 
                      onClick={() => {
                        logIoT(`[MANUAL-OVERRIDE] Sent FORCE ON signal to relay channel ${selectedTable.iotRelayChannel}.`);
                      }}
                      className="flex-1 py-2 rounded-lg bg-emerald-500 text-slate-950 font-extrabold text-xs transition"
                    >
                      Bypass ON
                    </button>
                    <button 
                      onClick={() => {
                        logIoT(`[MANUAL-OVERRIDE] Sent FORCE OFF signal to relay channel ${selectedTable.iotRelayChannel}.`);
                      }}
                      className="flex-1 py-2 rounded-lg bg-red-600 text-white font-extrabold text-xs transition"
                    >
                      Bypass OFF
                    </button>
                  </div>
                </div>

                {/* Simulated Log Output Screen */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Log Komunikasi Jaringan IoT (ESP32)</h4>
                    <button 
                      onClick={() => setIotLogs([])}
                      className="text-[10px] text-slate-500 hover:text-slate-400 font-bold underline"
                    >
                      Clear Logs
                    </button>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-850 bg-black/60 font-mono text-[10px] text-slate-300 h-40 overflow-y-auto space-y-1">
                    {iotLogs.length > 0 ? (
                      iotLogs.map((log, index) => (
                        <div 
                          key={index}
                          className={`${
                            log.includes('ESP32') ? 'text-blue-400' :
                            log.includes('HIGH') || log.includes('ON') ? 'text-emerald-400' :
                            log.includes('LOW') || log.includes('OFF') ? 'text-red-400 font-semibold' : 'text-slate-400'
                          }`}
                        >
                          {log}
                        </div>
                      ))
                    ) : (
                      <div className="text-slate-600 italic">No logs yet. Try starting/stopping sessions.</div>
                    )}
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Consolidated Receipt & Checkout Footer Panel */}
          <div className="p-6 border-t border-[#1E293B] bg-[#0F172A] space-y-4">
            
            {/* Calculation list */}
            {selectedTable.session ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Durasi Sewa Meja:</span>
                  <span className="font-bold text-slate-200">{formatCurrency(tableCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Pembelian F&B Lounge:</span>
                  <span className="font-bold text-slate-200">{formatCurrency(fbCost)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-800/60 pt-2 text-[10px] text-slate-400">
                  <span>Subtotal Transaksi:</span>
                  <span className="font-semibold">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Pajak Restoran PB1 (10%):</span>
                  <span>{formatCurrency(tax)}</span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Service Charge (5%):</span>
                  <span>{formatCurrency(service)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-800/80 pt-2 text-base">
                  <span className="font-extrabold text-white">Grand Total Tagihan:</span>
                  <span className="font-black text-[#10B981] font-mono">{formatCurrency(grandTotal)}</span>
                </div>

                <div className="pt-3">
                  <button 
                    onClick={() => handleStopSession(selectedTableId)}
                    className="w-full py-3 rounded-xl bg-gradient-to-tr from-[#10B981] to-[#059669] text-[#0B0F19] font-black text-sm transition hover:scale-[1.01] hover:brightness-110 shadow-lg shadow-[#10B981]/25 flex items-center justify-center gap-2"
                  >
                    <FileText className="w-4 h-4 fill-current" /> CHECKOUT & CETAK STRUK PEMBAYARAN
                  </button>
                </div>
              </div>
            ) : selectedTable.status === 'CLEANING' ? (
              <div className="text-center py-4 space-y-3">
                <p className="text-xs text-yellow-500 font-semibold">Meja sedang dalam pembersihan staf setelah checkout.</p>
                <button 
                  onClick={() => handleSetAvailable(selectedTableId)}
                  className="px-4 py-2 rounded-lg bg-yellow-500 hover:bg-yellow-600 text-[#0B0F19] font-extrabold text-xs transition"
                >
                  Set Meja Selesai Dibersihkan & Siap Digunakan
                </button>
              </div>
            ) : (
              <div className="text-center py-6 text-slate-500 text-xs italic">
                Pilih meja aktif dari denah di samping untuk melihat rincian kalkulasi struk tagihan konsolidasinya.
              </div>
            )}
          </div>

        </div>
      </main>

      {/* MODAL 1: START BILLING SESSION MODAL */}
      {isStartModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#111827] p-6 shadow-2xl relative">
            <h3 className="text-lg font-bold font-display text-white mb-4">Mulai Sesi Meja: {tables.find(t => t.id === startTableId)?.number}</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">Nama Pelanggan</label>
                <input 
                  type="text" 
                  value={custNameInput}
                  onChange={(e) => setCustNameInput(e.target.value)}
                  placeholder="Contoh: Budi Cahyono / Grup Rian"
                  className="w-full px-4 py-2 rounded-lg border border-slate-700 bg-slate-800 text-white text-sm focus:outline-none focus:border-[#10B981]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">Mode Billing Sewa Meja</label>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    type="button"
                    onClick={() => setBillingModeInput('OPEN_TIME')}
                    className={`py-2.5 rounded-lg font-bold text-xs border transition ${
                      billingModeInput === 'OPEN_TIME' 
                        ? 'border-[#10B981] bg-[#10B981]/10 text-[#10B981]' 
                        : 'border-slate-700 bg-slate-800 text-slate-300'
                    }`}
                  >
                    Open Time (Main & Bayar Selesainya)
                  </button>
                  <button 
                    type="button"
                    onClick={() => setBillingModeInput('LIMIT_TIME')}
                    className={`py-2.5 rounded-lg font-bold text-xs border transition ${
                      billingModeInput === 'LIMIT_TIME' 
                        ? 'border-[#10B981] bg-[#10B981]/10 text-[#10B981]' 
                        : 'border-slate-700 bg-slate-800 text-slate-300'
                    }`}
                  >
                    Limit Time (Pre-paid / Paket Waktu)
                  </button>
                </div>
              </div>

              {billingModeInput === 'LIMIT_TIME' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">Durasi Waktu Bermain</label>
                  <select 
                    value={limitHoursInput}
                    onChange={(e) => setLimitHoursInput(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-slate-700 bg-slate-800 text-white text-sm focus:outline-none focus:border-[#10B981]"
                  >
                    <option value="1">1 Jam Bermain</option>
                    <option value="2">2 Jam Bermain (Rekomendasi)</option>
                    <option value="3">3 Jam Bermain</option>
                    <option value="4">4 Jam Bermain</option>
                  </select>
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button 
                onClick={() => setIsStartModalOpen(false)}
                className="flex-1 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition"
              >
                Batalkan
              </button>
              <button 
                onClick={handleStartSession}
                className="flex-1 py-2.5 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-[#0B0F19] font-extrabold text-xs transition"
              >
                Mulai Sesi & Nyalakan Lampu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: TRANSFER / MOVE TABLE MODAL */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#111827] p-6 shadow-2xl relative">
            <h3 className="text-lg font-bold font-display text-white mb-4">Pindahkan Sesi Bermain: {selectedTable.number}</h3>
            
            <div className="space-y-4">
              <p className="text-xs text-slate-400">
                Memindahkan sesi bermain atas nama **{selectedTable.session?.customerName}** ke meja cadangan lain yang tersedia. Lampu meja lama akan dimatikan otomatis dan lampu meja baru akan dinyalakan instan.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">Pilih Meja Tujuan Pemindahan</label>
                <select 
                  onChange={(e) => setTransferTargetId(parseInt(e.target.value))}
                  value={transferTargetId || ''}
                  className="w-full px-4 py-2 rounded-lg border border-slate-700 bg-slate-800 text-white text-sm focus:outline-none focus:border-[#10B981]"
                >
                  <option value="">-- Pilih Meja Tujuan --</option>
                  {tables.filter(t => t.status === 'AVAILABLE' && t.id !== selectedTableId).map(t => (
                    <option key={t.id} value={t.id}>{t.number} ({t.type} - {formatCurrency(t.ratePerHour)}/jam)</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button 
                onClick={() => setIsTransferModalOpen(false)}
                className="flex-1 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition"
              >
                Batalkan
              </button>
              <button 
                onClick={handleTransferTable}
                disabled={!transferTargetId}
                className={`flex-1 py-2.5 rounded-lg font-extrabold text-xs transition ${
                  transferTargetId 
                    ? 'bg-[#10B981] hover:bg-emerald-600 text-[#0B0F19]' 
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                Proses Pindah Meja
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
