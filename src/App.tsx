import { useState, useEffect } from 'react';
import { 
  Play, Square, RefreshCw, Coffee, 
  Wifi, User, DollarSign, Clock, Layers, 
  CheckCircle, Plus, Minus, Trash2, Zap,
  Bell, FileText, Search, Package, Sparkles
} from 'lucide-react';

// Interfaces
interface FBItem {
  id: string;
  name: string;
  category: 'food' | 'beverage' | 'snack';
  price: number;
  stock: number; // Simulated Stock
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

// Initial Static Data (Expanded F&B with simulated stocks)
const INITIAL_FB_MENU: FBItem[] = [
  { id: 'fb1', name: 'Nasi Goreng Gila', category: 'food', price: 45000, stock: 25 },
  { id: 'fb2', name: 'Mie Goreng Special', category: 'food', price: 38000, stock: 30 },
  { id: 'fb3', name: 'Chicken Cordon Bleu', category: 'food', price: 65000, stock: 8 },
  { id: 'fb4', name: 'Ice Lychee Tea', category: 'beverage', price: 25000, stock: 50 },
  { id: 'fb5', name: 'Es Kopi Susu Aren', category: 'beverage', price: 22000, stock: 40 },
  { id: 'fb6', name: 'Lemonade Punch', category: 'beverage', price: 28000, stock: 15 },
  { id: 'fb7', name: 'French Fries Extra Cheese', category: 'snack', price: 30000, stock: 20 },
  { id: 'fb8', name: 'Crispy Onion Rings', category: 'snack', price: 24000, stock: 12 },
  { id: 'fb9', name: 'Singkong Goreng Keju', category: 'snack', price: 26000, stock: 0 }, // Out of stock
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

// Deteksi lingkungan Tauri runtime
const isTauri = typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__ !== undefined;

export default function App() {
  const [tables, setTables] = useState<Table[]>(INITIAL_TABLES);
  const [fbMenu, setFbMenu] = useState<FBItem[]>(INITIAL_FB_MENU);
  const [selectedTableId, setSelectedTableId] = useState<number>(5); 
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // UI Tabs & Filters
  const [activeTab, setActiveTab] = useState<'session' | 'fb' | 'iot'>('session');
  const [menuFilter, setMenuFilter] = useState<'all' | 'food' | 'beverage' | 'snack'>('all');
  const [searchQuery, setSearchQuery] = useState('');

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
      items: [{ item: INITIAL_FB_MENU[1], quantity: 1 }, { item: INITIAL_FB_MENU[5], quantity: 1 }] 
    }
  ]);

  // IoT & DB Sync Status logs
  const [iotLogs, setIotLogs] = useState<string[]>([
    '[STARTUP] Memeriksa konektivitas modul lokal...',
    '[SYSTEM] ESP32 controller terhubung pada port 8080 (MOCK MODE)'
  ]);
  const [dbStatus, setDbStatus] = useState('Offline (Fallback Memory)');

  const logIoT = (msg: string) => {
    setIotLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 15)]);
  };

  // 1. Memanggil Tauri IPC SQLite commands
  const syncFromSQLite = async () => {
    if (isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const dbTables = await invoke<any[]>('get_billiard_tables');
        
        // Parse SQLite return data into TypeScript Table structs
        const parsedTables: Table[] = dbTables.map((t: any) => {
          let sessionObj = undefined;
          if (t.session) {
            sessionObj = {
              customerName: t.session.customerName,
              startTime: new Date(t.session.startTime),
              billingMode: t.session.billingMode,
              limitMinutes: t.session.limitMinutes || undefined,
              elapsedSeconds: t.session.elapsedSeconds,
              fbOrders: t.session.fbOrders.map((o: any) => ({
                item: {
                  id: o.item.id,
                  name: o.item.name,
                  category: o.item.category,
                  price: o.item.price,
                  stock: 20 // Default stock helper
                },
                quantity: o.quantity
              }))
            };
          }

          return {
            id: t.id,
            number: t.number,
            type: t.type,
            ratePerHour: t.ratePerHour,
            status: t.status,
            iotRelayChannel: t.iotRelayChannel,
            session: sessionObj
          };
        });

        setTables(parsedTables);
        setDbStatus('Tauri SQLite Lokal (SINKRON)');
      } catch (err) {
        console.error("Tauri DB Fetch Error: ", err);
        setDbStatus('Error Koneksi SQLite');
      }
    } else {
      // Browser Mock Fallback init
      setDbStatus('Browser Fallback (In-Memory)');
    }
  };

  // Muat data dari database SQLite saat startup kasir
  useEffect(() => {
    syncFromSQLite();

    // Browser dummy active sessions for initial aesthetics
    if (!isTauri) {
      setTables(prev => {
        const data = [...prev];
        data[4] = {
          ...data[4],
          status: 'OCCUPIED',
          session: {
            customerName: 'Ahmad Faisal',
            startTime: new Date(Date.now() - 42 * 60 * 1000), 
            billingMode: 'OPEN_TIME',
            elapsedSeconds: 42 * 60,
            fbOrders: [
              { item: INITIAL_FB_MENU[3], quantity: 2 }, 
              { item: INITIAL_FB_MENU[6], quantity: 1 }  
            ]
          }
        };
        data[5] = {
          ...data[5],
          status: 'WARNING',
          session: {
            customerName: 'Grup Rian (Limit)',
            startTime: new Date(Date.now() - 56 * 60 * 1000), 
            billingMode: 'LIMIT_TIME',
            limitMinutes: 60, 
            elapsedSeconds: 56 * 60,
            fbOrders: [
              { item: INITIAL_FB_MENU[0], quantity: 1 }, 
              { item: INITIAL_FB_MENU[4], quantity: 1 }  
            ]
          }
        };
        return data;
      });
    }
  }, []);

  // Real-time ticking for active timers
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());

      setTables(prevTables => 
        prevTables.map(t => {
          if (!t.session || t.status === 'CLEANING' || t.status === 'MAINTENANCE') return t;

          const nextElapsed = t.session.elapsedSeconds + 1;
          let nextStatus = t.status;

          if (t.session.billingMode === 'LIMIT_TIME' && t.session.limitMinutes) {
            const remainingSeconds = (t.session.limitMinutes * 60) - nextElapsed;
            if (remainingSeconds <= 0) {
              nextStatus = 'WARNING';
              if (remainingSeconds === 0) {
                logIoT(`[AUTO-WARN] Meja ${t.number.substring(5)} limit waktu berakhir.`);
                triggerIoT(t.iotRelayChannel, 'OFF'); // Auto matikan lampu meja
              }
            } else if (remainingSeconds <= 300) {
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

  // Helper pemicu ESP32 relay (Tauri command / Browser fallback)
  const triggerIoT = async (channel: number, state: 'ON' | 'OFF') => {
    logIoT(`[API-COMMAND] Mengirim sinyal ${state} ke lampu Meja ${channel}...`);
    
    // Kirim request ke ESP32 local server (Simulator)
    try {
      if (isTauri) {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('toggle_iot_relay', { ip: '127.0.0.1:8080', channel, state });
        logIoT(`[ESP32] Sukses memicu sakelar relai Channel ${channel} -> ${state}`);
      } else {
        // Browser fetch fallback ke simulator lokal
        const res = await fetch('http://localhost:8080/api/relay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ channel, state })
        });
        if (res.ok) {
          logIoT(`[SIMULASI-HTTP] Berhasil mentransmisikan sakelar Channel ${channel} -> ${state}`);
        } else {
          throw new Error("HTTP Mock Offline");
        }
      }
    } catch (e) {
      logIoT(`[IOT-WARN] ESP32 Channel ${channel} tidak merespons (Offline). Bypass bypass untuk simulasi.`);
    }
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

  const handleStartSession = async () => {
    if (!startTableId) return;

    const targetTable = tables.find(t => t.id === startTableId)!;
    const limitMins = billingModeInput === 'LIMIT_TIME' ? parseInt(limitHoursInput) * 60 : null;

    if (isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('start_billiard_session', {
          tableId: startTableId,
          customerName: custNameInput || 'Pelanggan Walk-In',
          billingMode: billingModeInput,
          limitMinutes: limitMins
        });
        triggerIoT(targetTable.iotRelayChannel, 'ON');
        await syncFromSQLite();
      } catch (err) {
        console.error(err);
      }
    } else {
      // Browser Mock
      setTables(prev => prev.map(t => {
        if (t.id !== startTableId) return t;
        triggerIoT(t.iotRelayChannel, 'ON');
        return {
          ...t,
          status: 'OCCUPIED',
          session: {
            customerName: custNameInput || 'Pelanggan Walk-In',
            startTime: new Date(),
            billingMode: billingModeInput,
            limitMinutes: limitMins || undefined,
            elapsedSeconds: 0,
            fbOrders: []
          }
        };
      }));
    }

    setIsStartModalOpen(false);
  };

  const handleStopSession = async (tableId: number) => {
    const targetTable = tables.find(t => t.id === tableId)!;
    const cost = calculateTableCost(targetTable);

    if (isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('stop_billiard_session', {
          tableId,
          durationCost: cost
        });
        triggerIoT(targetTable.iotRelayChannel, 'OFF');
        await syncFromSQLite();
      } catch (err) {
        console.error(err);
      }
    } else {
      // Browser Mock
      setTables(prev => prev.map(t => {
        if (t.id !== tableId) return t;
        triggerIoT(t.iotRelayChannel, 'OFF');
        return {
          ...t,
          status: 'CLEANING',
          session: undefined
        };
      }));
    }
  };

  const handleSetAvailable = async (tableId: number) => {
    if (isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('clear_table_cleaning', { tableId });
        await syncFromSQLite();
      } catch (err) {
        console.error(err);
      }
    } else {
      setTables(prev => prev.map(t => {
        if (t.id !== tableId) return t;
        return { ...t, status: 'AVAILABLE' };
      }));
    }
  };

  // Transfer Table Action
  const handleOpenTransferModal = () => {
    if (!selectedTable.session) return;
    setIsTransferModalOpen(true);
  };

  const handleTransferTable = async () => {
    if (!transferTargetId || !selectedTable.session) return;

    const sessionData = { ...selectedTable.session };
    const targetTable = tables.find(t => t.id === transferTargetId)!;

    if (isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        // Tutup meja lama
        await invoke('stop_billiard_session', {
          tableId: selectedTableId,
          durationCost: calculateTableCost(selectedTable)
        });
        triggerIoT(selectedTable.iotRelayChannel, 'OFF');

        // Buka meja baru
        await invoke('start_billiard_session', {
          tableId: transferTargetId,
          customerName: sessionData.customerName,
          billingMode: sessionData.billingMode,
          limitMinutes: sessionData.limitMinutes || null
        });
        triggerIoT(targetTable.iotRelayChannel, 'ON');

        // Simpan F&B ke sesi baru
        if (sessionData.fbOrders.length > 0) {
          const mappedOrders = sessionData.fbOrders.map(o => ({
            item: {
              id: o.item.id,
              name: o.item.name,
              category: o.item.category,
              price: o.item.price
            },
            quantity: o.quantity
          }));
          await invoke('save_fb_orders', {
            tableId: transferTargetId,
            orders: mappedOrders,
            totalCost: calculateFBCost(selectedTable)
          });
        }

        await syncFromSQLite();
      } catch (err) {
        console.error(err);
      }
    } else {
      // Browser Mock
      setTables(prev => prev.map(t => {
        if (t.id === selectedTableId) {
          triggerIoT(t.iotRelayChannel, 'OFF');
          return { ...t, status: 'CLEANING', session: undefined };
        }
        if (t.id === transferTargetId) {
          triggerIoT(t.iotRelayChannel, 'ON');
          return { ...t, status: 'OCCUPIED', session: sessionData };
        }
        return t;
      }));
    }

    setSelectedTableId(transferTargetId);
    setIsTransferModalOpen(false);
    setTransferTargetId(null);
  };

  // Sync F&B changes to SQLite helper
  const syncFBOrdersToDb = async (tableId: number, orders: OrderItem[]) => {
    if (isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const mappedOrders = orders.map(o => ({
          item: {
            id: o.item.id,
            name: o.item.name,
            category: o.item.category,
            price: o.item.price
          },
          quantity: o.quantity
        }));
        const total = orders.reduce((sum, o) => sum + (o.item.price * o.quantity), 0);
        await invoke('save_fb_orders', { tableId, orders: mappedOrders, totalCost: total });
      } catch (err) {
        console.error("Failed to save F&B orders: ", err);
      }
    }
  };

  // F&B Actions
  const handleAddFBItem = (item: FBItem) => {
    if (!selectedTable.session || item.stock <= 0) return;

    // Kurangi stok simulasi di UI
    setFbMenu(prev => prev.map(m => {
      if (m.id === item.id) {
        return { ...m, stock: Math.max(0, m.stock - 1) };
      }
      return m;
    }));

    setTables(prev => {
      const updated = prev.map(t => {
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

        // Jalankan background sync ke SQLite
        syncFBOrdersToDb(selectedTableId, updatedOrders);

        return {
          ...t,
          session: {
            ...t.session,
            fbOrders: updatedOrders
          }
        };
      });
      return updated;
    });
  };

  const handleUpdateFBQty = (itemId: string, increment: boolean) => {
    if (!selectedTable.session) return;

    const targetItem = fbMenu.find(m => m.id === itemId)!;

    if (increment && targetItem.stock <= 0) {
      alert("Stok barang di inventaris dapur sudah habis!");
      return;
    }

    // Update simulated stock
    setFbMenu(prev => prev.map(m => {
      if (m.id === itemId) {
        return { ...m, stock: increment ? m.stock - 1 : m.stock + 1 };
      }
      return m;
    }));

    setTables(prev => prev.map(t => {
      if (t.id !== selectedTableId || !t.session) return t;

      const updatedOrders = t.session.fbOrders.map(order => {
        if (order.item.id === itemId) {
          const nextQty = increment ? order.quantity + 1 : order.quantity - 1;
          return { ...order, quantity: Math.max(1, nextQty) };
        }
        return order;
      });

      syncFBOrdersToDb(selectedTableId, updatedOrders);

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

    const activeOrder = selectedTable.session.fbOrders.find(o => o.item.id === itemId);
    if (activeOrder) {
      // Kembalikan stok
      setFbMenu(prev => prev.map(m => {
        if (m.id === itemId) {
          return { ...m, stock: m.stock + activeOrder.quantity };
        }
        return m;
      }));
    }

    setTables(prev => prev.map(t => {
      if (t.id !== selectedTableId || !t.session) return t;
      const updatedOrders = t.session.fbOrders.filter(order => order.item.id !== itemId);
      
      syncFBOrdersToDb(selectedTableId, updatedOrders);

      return {
        ...t,
        session: {
          ...t.session,
          fbOrders: updatedOrders
        }
      };
    }));
  };

  // QR Draft Verification
  const handleApproveDraft = (draftId: string, tableId: number, items: Array<{ item: FBItem; quantity: number }>) => {
    setTables(prev => {
      const updated = prev.map(t => {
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

        syncFBOrdersToDb(tableId, updatedOrders);

        return {
          ...t,
          session: {
            ...t.session,
            fbOrders: updatedOrders
          }
        };
      });
      return updated;
    });

    setDraftOrders(prev => prev.filter(d => d.id !== draftId));
    logIoT(`[QR-ORDER] Waitstaff menverifikasi pesanan F&B Meja ${tables.find(t => t.id === tableId)!.number.substring(5)}.`);
  };

  const handleRejectDraft = (draftId: string) => {
    setDraftOrders(prev => prev.filter(d => d.id !== draftId));
  };

  // Bill Calculations
  const calculateTableCost = (table: Table) => {
    if (!table.session) return 0;
    const ratePerMin = table.ratePerHour / 60;
    const elapsedMins = Math.ceil(table.session.elapsedSeconds / 60);
    return elapsedMins * ratePerMin;
  };

  const calculateFBCost = (table: Table) => {
    if (!table.session) return 0;
    return table.session.fbOrders.reduce((sum, order) => sum + (order.item.price * order.quantity), 0);
  };

  // Filter & Search Menu F&B
  const filteredFBMenu = fbMenu.filter(item => {
    const matchesCategory = menuFilter === 'all' || item.category === menuFilter;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const tableCost = calculateTableCost(selectedTable);
  const fbCost = calculateFBCost(selectedTable);
  const subtotal = tableCost + fbCost;
  const tax = subtotal * 0.1; 
  const service = subtotal * 0.05; 
  const grandTotal = subtotal + tax + service;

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
            <span className="text-xs text-slate-300 font-medium">IoT Hub: Active</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1F2937] border border-slate-700/50">
            <Layers className="w-4 h-4 text-emerald-400" />
            <span className="text-xs text-slate-300 font-medium font-mono">{dbStatus}</span>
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
        
        {/* Left Column: Billiard Tables Peta Grid */}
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

                    <div className="flex items-center gap-1.5">
                      <Zap className={`w-4 h-4 ${isActive ? 'text-[#10B981] fill-[#10B981]' : 'text-slate-600'}`} />
                      <span className={`text-[10px] font-bold ${isActive ? 'text-[#10B981]' : 'text-slate-500'}`}>
                        {isActive ? 'LED ON' : 'LED OFF'}
                      </span>
                    </div>
                  </div>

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
                    ) : (
                      <p className="text-sm text-slate-500 italic font-medium">Meja Kosong (Tersedia)</p>
                    )}
                  </div>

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
                    ) : (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenStartModal(table.id);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#10B981]/10 hover:bg-[#10B981] text-[#10B981] hover:text-[#0B0F19] font-bold text-xs transition flex items-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current" /> Mulai Meja
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Interactive Detail & Checkout Pane */}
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
                    {selectedTable.session ? 'AKTIF' : 'KOSONG'}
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
                        onClick={() => logIoT(`[PAUSE] Sesi Meja ${selectedTable.number.substring(5)} dijeda sementara.`)}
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
                                    className="p-1 rounded bg-red-955 text-red-400 hover:bg-red-900 ml-1"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">Belum ada pesanan F&B. Klik Tab 'Order F&B POS' di atas untuk menambah.</p>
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

            {/* TAB 2: F&B Menu Catalog (EXPANDED PREMIUM POS) */}
            {activeTab === 'fb' && selectedTable.session && (
              <div className="space-y-4">
                
                {/* Search & Filter Header */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-emerald-400" /> Katalog Menu F&B POS
                    </h3>
                    <span className="text-[10px] font-bold text-[#10B981] bg-[#10B981]/10 px-2.5 py-1 rounded-full">
                      Tujuan: {selectedTable.number}
                    </span>
                  </div>

                  {/* Search input field */}
                  <div className="relative">
                    <input 
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari makanan, minuman, cemilan..."
                      className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-800 bg-[#0B0F19] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#10B981] transition"
                    />
                    <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-2.5" />
                  </div>

                  {/* Category Visual Tabs Filter */}
                  <div className="flex gap-1 border-b border-slate-800/80 pb-2 overflow-x-auto">
                    <button 
                      onClick={() => setMenuFilter('all')}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
                        menuFilter === 'all' ? 'bg-[#10B981] text-[#0B0F19]' : 'bg-[#1E293B]/40 text-slate-400 hover:text-white'
                      }`}
                    >
                      Semua
                    </button>
                    <button 
                      onClick={() => setMenuFilter('food')}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
                        menuFilter === 'food' ? 'bg-[#10B981] text-[#0B0F19]' : 'bg-[#1E293B]/40 text-slate-400 hover:text-white'
                      }`}
                    >
                      🍔 Makanan
                    </button>
                    <button 
                      onClick={() => setMenuFilter('beverage')}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
                        menuFilter === 'beverage' ? 'bg-[#10B981] text-[#0B0F19]' : 'bg-[#1E293B]/40 text-slate-400 hover:text-white'
                      }`}
                    >
                      🍹 Minuman
                    </button>
                    <button 
                      onClick={() => setMenuFilter('snack')}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
                        menuFilter === 'snack' ? 'bg-[#10B981] text-[#0B0F19]' : 'bg-[#1E293B]/40 text-slate-400 hover:text-white'
                      }`}
                    >
                      🍟 Cemilan
                    </button>
                  </div>
                </div>

                {/* Expanded Card Grid Layout */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[400px] overflow-y-auto pr-1">
                  {filteredFBMenu.length > 0 ? (
                    filteredFBMenu.map(item => {
                      const isOutOfStock = item.stock <= 0;
                      return (
                        <div 
                          key={item.id} 
                          onClick={() => !isOutOfStock && handleAddFBItem(item)}
                          className={`p-3.5 rounded-xl border transition-all duration-300 flex flex-col justify-between min-h-[110px] ${
                            isOutOfStock 
                              ? 'border-slate-800/40 bg-slate-900/20 opacity-40 cursor-not-allowed' 
                              : 'glass-panel border-slate-800 hover:border-[#10B981]/50 hover:bg-[#151C2C]/80 hover:scale-[1.01] hover:shadow-md hover:shadow-[#10B981]/5 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <span className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded-full ${
                              item.category === 'food' ? 'bg-red-500/10 text-red-400' :
                              item.category === 'beverage' ? 'bg-blue-500/10 text-blue-400' : 'bg-yellow-500/10 text-yellow-500'
                            }`}>
                              {item.category.toUpperCase()}
                            </span>
                            
                            {/* Stock Indicator Counter */}
                            <div className="flex items-center gap-1 text-[9px] font-semibold">
                              <Package className="w-3 h-3 text-slate-500" />
                              <span className={isOutOfStock ? 'text-red-500 font-bold' : 'text-slate-400'}>
                                {isOutOfStock ? 'HABIS' : `Stok: ${item.stock}`}
                              </span>
                            </div>
                          </div>
                          <div className="mt-2">
                            <h4 className="text-xs font-bold text-white leading-tight line-clamp-1">{item.name}</h4>
                            <p className="text-xs font-black text-[#10B981] mt-1">{formatCurrency(item.price)}</p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="col-span-2 text-center py-10 text-slate-500 text-xs italic">
                      Menu yang Anda cari tidak ditemukan. Coba bersihkan pencarian.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: IoT ESP32 Connection and Control Panel */}
            {activeTab === 'iot' && (
              <div className="space-y-5">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">Modul Pengujian Hardware IoT</h3>
                
                <div className="p-4 rounded-xl border border-slate-800 bg-[#151C2C]/60 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300 font-semibold">Tujuan Panel Relai:</span>
                    <span className="text-xs font-mono bg-slate-800 px-2 py-1 rounded text-emerald-400 font-semibold">ESP32_CUE_HUB (127.0.0.1:8080)</span>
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
                  
                  <div className="flex gap-3 border-t border-slate-800/60 pt-4">
                    <button 
                      onClick={() => triggerIoT(selectedTable.iotRelayChannel, 'ON')}
                      className="flex-1 py-2 rounded-lg bg-emerald-500 text-slate-950 font-extrabold text-xs transition"
                    >
                      Bypass ON
                    </button>
                    <button 
                      onClick={() => triggerIoT(selectedTable.iotRelayChannel, 'OFF')}
                      className="flex-1 py-2 rounded-lg bg-red-600 text-white font-extrabold text-xs transition"
                    >
                      Bypass OFF
                    </button>
                  </div>
                </div>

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
                    {iotLogs.map((log, index) => (
                      <div 
                        key={index}
                        className={`${
                          log.includes('ESP32') ? 'text-blue-400' :
                          log.includes('HIGH') || log.includes('ON') || log.includes('SINKRON') ? 'text-emerald-400' :
                          log.includes('LOW') || log.includes('OFF') ? 'text-red-400 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {log}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Consolidated Receipt & Checkout Footer Panel */}
          <div className="p-6 border-t border-[#1E293B] bg-[#0F172A] space-y-4">
            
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
                  Set Meja Selesai Dibersihkan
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
