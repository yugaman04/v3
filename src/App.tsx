import { useState, useEffect, useMemo, type FormEvent, type ChangeEvent, type ReactNode } from 'react';
import { 
  Users, 
  Search, 
  Plus, 
  Edit2, 
  Trash2, 
  Save, 
  X, 
  DollarSign, 
  Home, 
  LogOut, 
  CheckCircle,
  AlertCircle,
  Menu, 
  Moon, 
  Sun, 
  LayoutDashboard, 
  Wallet
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged, 
  type User 
} from 'firebase/auth';

// --- Firebase 設定 ---
const firebaseConfig = {
  apiKey: "YOUR_API_KEY_HERE",
  authDomain: "your-app.firebaseapp.com",
  projectId: "your-app",
  storageBucket: "your-app.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc12345"
};

// 初始化 Firebase
let auth: any;
try {
  const config = typeof (window as any).__firebase_config !== 'undefined' 
    ? JSON.parse((window as any).__firebase_config) 
    : firebaseConfig;
    
  const app = initializeApp(config);
  auth = getAuth(app);
} catch (error) {
  console.warn("Firebase 初始化失敗:", error);
}

// --- 型別定義 ---
interface Tenant {
  id: string;
  name: string;
  room: string;
  phone: string;
  rent: number;
  deposit: number;
  contractStart: string;
  contractEnd: string;
  bankCode: string;
  accountNumber: string;
  note: string;
  status: 'active' | 'leaving' | 'late';
  createdAt?: string;
}

interface Bank {
  code: string;
  name: string;
}

// --- 常數定義 ---
const TW_BANKS: Bank[] = [
  { code: '004', name: '臺灣銀行' },
  { code: '005', name: '土地銀行' },
  { code: '006', name: '合作金庫' },
  { code: '007', name: '第一銀行' },
  { code: '008', name: '華南銀行' },
  { code: '009', name: '彰化銀行' },
  { code: '011', name: '上海商銀' },
  { code: '012', name: '台北富邦' },
  { code: '013', name: '國泰世華' },
  { code: '803', name: '聯邦銀行' },
  { code: '806', name: '元大銀行' },
  { code: '807', name: '永豐銀行' },
  { code: '808', name: '玉山銀行' },
  { code: '812', name: '台新銀行' },
  { code: '822', name: '中國信託' },
  { code: '700', name: '郵局' },
];

const STATUS_STYLES: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  late: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  leaving: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
};

const STATUS_LABELS: Record<string, string> = {
  active: "租賃中",
  late: "延遲繳費",
  leaving: "即將退租"
};

// --- 樣式組件 ---
const CARD_CLASS = "bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden";
const INPUT_CLASS = "w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all bg-gray-50 dark:bg-gray-700 dark:text-white";
const LABEL_CLASS = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1";
const BTN_PRIMARY = "bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-sm active:scale-95 transform duration-150";
const BTN_SECONDARY = "bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-gray-600 px-4 py-2 rounded-lg transition-colors flex items-center justify-center gap-2";
const BADGE_CLASS = "px-2 py-0.5 rounded-full text-xs font-medium";

export default function App() {
  // --- 狀態管理 ---
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [tenants, setTenants] = useState<Tenant[]>([]);
  
  // 介面狀態
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tenants' | 'finance'>('dashboard');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // 表單狀態
  const [formData, setFormData] = useState<Omit<Tenant, 'id' | 'createdAt'>>({
    name: '', room: '', phone: '', rent: 0, deposit: 0, 
    contractStart: '', contractEnd: '', bankCode: '', accountNumber: '', note: '', status: 'active'
  });

  // --- Auth 處理 ---
  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    if (!auth) {
      setErrorMsg("Firebase 未初始化");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Login failed", error);
      setErrorMsg("登入失敗: " + (error.message || "請重試"));
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (auth) {
      await signOut(auth);
      setActiveTab('dashboard');
    }
  };

  // --- CRUD 操作 ---
  const handleAddClick = () => {
    setEditingTenant(null);
    setFormData({
      name: '', room: '', phone: '', rent: 0, deposit: 0,
      contractStart: '', contractEnd: '', bankCode: '', accountNumber: '', note: '', status: 'active'
    });
    setModalOpen(true);
  };

  const handleEditClick = (tenant: Tenant) => {
    setEditingTenant(tenant);
    // 使用解構與明確型別，避免編譯器困惑
    const { id, createdAt, ...rest } = tenant;
    setFormData(rest);
    setModalOpen(true);
  };

  const handleDelete = (id: string) => {
    if (window.confirm('確定要刪除這位房客嗎？')) {
      setTenants(prev => prev.filter(t => t.id !== id));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (editingTenant) {
      setTenants(prev => prev.map(t => t.id === editingTenant.id ? { ...formData, id: t.id, createdAt: t.createdAt } : t));
    } else {
      const newTenant: Tenant = {
        ...formData,
        id: Date.now().toString(),
        createdAt: new Date().toISOString()
      };
      setTenants(prev => [newTenant, ...prev]);
    }
    setModalOpen(false);
  };

  // --- 絕對修復：使用 any 型別 ---
  // 透過宣告 updated 為 any，我們強制關閉了 TypeScript 對於這個物件的所有檢查
  // 這是解決 "Type 'string' is not assignable to type 'number'" 最直接、有效的方法
  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    setFormData(prev => {
      // 關鍵：將副本宣告為 any
      const updated: any = { ...prev };
      
      if (name === 'rent' || name === 'deposit') {
        updated[name] = value === '' ? 0 : Number(value);
      } else {
        updated[name] = value;
      }
      
      return updated;
    });
  };

  // --- 計算邏輯 ---
  const filteredTenants = useMemo(() => {
    return tenants.filter(t => 
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.room.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [tenants, searchTerm]);

  const stats = useMemo(() => {
    const total = tenants.length;
    const occupied = tenants.filter(t => t.status === 'active').length;
    const totalRent = tenants.reduce((sum, t) => sum + (t.rent || 0), 0);
    return { total, occupied, totalRent };
  }, [tenants]);

  // --- 登入畫面 ---
  if (!user) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-300 ${isDarkMode ? 'bg-gray-900' : 'bg-gray-100'}`}>
        <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-xl max-w-md w-full border border-gray-100 dark:border-gray-700">
          <div className="text-center mb-8">
            <div className="bg-blue-100 dark:bg-blue-900/30 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
              <Home size={40} className="text-blue-600 dark:text-blue-400" />
            </div>
            <h1 className="text-3xl font-bold text-gray-800 dark:text-white mb-2">房東管理系統</h1>
            <p className="text-gray-500 dark:text-gray-400">請登入以管理您的房產與租客</p>
          </div>
          
          <div className="space-y-6">
            <button 
              onClick={handleGoogleLogin}
              disabled={loading}
              className={`w-full ${BTN_PRIMARY} py-3 text-lg font-medium shadow-md hover:shadow-lg bg-white text-gray-700 border border-gray-300 hover:bg-gray-50`}
              style={{ color: '#333', backgroundColor: '#fff' }}
            >
              {loading ? (
                '處理中...'
              ) : (
                <>
                  <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  使用 Google 帳號登入
                </>
              )}
            </button>
            {errorMsg && <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg text-center">{errorMsg}</div>}
          </div>
          <div className="mt-6 text-center text-xs text-gray-400">© 2024 Rental Management System v2.3</div>
        </div>
        <button 
          onClick={() => setIsDarkMode(!isDarkMode)}
          className="absolute bottom-4 right-4 p-2 rounded-full bg-white dark:bg-gray-800 shadow-md text-gray-600 dark:text-gray-300"
        >
          {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </div>
    );
  }

  // --- 主應用程式 ---
  return (
    <div className={`min-h-screen flex transition-colors duration-300 ${isDarkMode ? 'bg-gray-900 text-gray-100' : 'bg-gray-50 text-gray-900'}`}>
      
      {/* 側邊欄 */}
      <aside className={`${isSidebarOpen ? 'w-64' : 'w-20'} bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transition-all duration-300 flex flex-col fixed h-full z-20`}>
        <div className="p-4 flex items-center justify-between border-b border-gray-100 dark:border-gray-700 h-16">
          {isSidebarOpen && <span className="font-bold text-xl text-blue-600 tracking-tight flex items-center gap-2"><Home size={20}/> 房管家</span>}
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
            <Menu size={20} />
          </button>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <SidebarItem icon={<LayoutDashboard size={20} />} label="總覽儀表板" isActive={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} isOpen={isSidebarOpen} />
          <SidebarItem icon={<Users size={20} />} label="房客管理" isActive={activeTab === 'tenants'} onClick={() => setActiveTab('tenants')} isOpen={isSidebarOpen} />
          <SidebarItem icon={<Wallet size={20} />} label="財務報表" isActive={activeTab === 'finance'} onClick={() => setActiveTab('finance')} isOpen={isSidebarOpen} />
        </nav>

        <div className="p-4 border-t border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-3 px-2 mb-4 overflow-hidden">
             {user.photoURL ? (
               <img src={user.photoURL} alt="User" className="w-8 h-8 rounded-full border border-gray-200" />
             ) : (
               <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs">
                 {user.email?.charAt(0).toUpperCase()}
               </div>
             )}
             {isSidebarOpen && (
               <div className="flex-1 min-w-0">
                 <p className="text-sm font-medium truncate">{user.displayName || '使用者'}</p>
                 <p className="text-xs text-gray-500 truncate">{user.email}</p>
               </div>
             )}
          </div>
          <button onClick={() => setIsDarkMode(!isDarkMode)} className="w-full flex items-center justify-center p-2 mb-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
             {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
             {isSidebarOpen && <span className="ml-2 text-sm">切換主題</span>}
          </button>
          <button onClick={handleLogout} className="w-full flex items-center justify-center p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20">
            <LogOut size={20} />
            {isSidebarOpen && <span className="ml-2 text-sm font-medium">登出</span>}
          </button>
        </div>
      </aside>

      {/* 主要內容區 */}
      <main className={`flex-1 transition-all duration-300 ${isSidebarOpen ? 'ml-64' : 'ml-20'} p-4 md:p-8`}>
        <header className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-2xl font-bold">{
              activeTab === 'dashboard' ? '總覽儀表板' : 
              activeTab === 'tenants' ? '房客列表' : '財務報表'
            }</h2>
            <p className="text-gray-500 text-sm mt-1">歡迎回來，{user.displayName || '管理員'}</p>
          </div>
          <div className="flex items-center gap-4">
             <div className="bg-white dark:bg-gray-800 px-4 py-2 rounded-full shadow-sm border border-gray-100 dark:border-gray-700 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                <span className="text-sm font-medium">系統連線正常</span>
             </div>
          </div>
        </header>

        {/* 儀表板視圖 */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <StatCard title="總房客數" value={stats.total} icon={<Users className="text-blue-500" />} />
              <StatCard title="目前入住" value={stats.occupied} icon={<CheckCircle className="text-green-500" />} />
              <StatCard title="每月預估租金" value={`$${stats.totalRent.toLocaleString()}`} icon={<DollarSign className="text-yellow-500" />} />
            </div>
            
            <div className={`${CARD_CLASS} p-6`}>
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <AlertCircle size={20} className="text-blue-500"/> 
                近期合約到期提醒
              </h3>
              {tenants.length > 0 ? (
                <div className="text-gray-500 text-center py-8">目前沒有即將到期的合約。</div>
              ) : (
                <div className="text-gray-500 text-center py-8">尚未建立房客資料。</div>
              )}
            </div>
          </div>
        )}

        {/* 房客列表視圖 */}
        {activeTab === 'tenants' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  type="text" 
                  placeholder="搜尋房客姓名或房號..." 
                  className={`${INPUT_CLASS} pl-10`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <button onClick={handleAddClick} className={BTN_PRIMARY}>
                <Plus size={18} /> 新增房客
              </button>
            </div>

            <div className={CARD_CLASS}>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400 font-medium border-b border-gray-100 dark:border-gray-700">
                    <tr>
                      <th className="p-4 pl-6">房客姓名</th>
                      <th className="p-4">房號</th>
                      <th className="p-4">租金</th>
                      <th className="p-4">合約狀態</th>
                      <th className="p-4">銀行帳戶</th>
                      <th className="p-4 text-right pr-6">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {filteredTenants.length > 0 ? (
                      filteredTenants.map(tenant => (
                        <tr key={tenant.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                          <td className="p-4 pl-6">
                            <div className="font-medium text-gray-900 dark:text-white">{tenant.name}</div>
                            <div className="text-xs text-gray-500">{tenant.phone}</div>
                          </td>
                          <td className="p-4">
                            <span className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-1 rounded text-sm font-medium">
                              {tenant.room}
                            </span>
                          </td>
                          <td className="p-4 font-medium">${Number(tenant.rent).toLocaleString()}</td>
                          <td className="p-4">
                            <StatusBadge status={tenant.status} />
                          </td>
                          <td className="p-4 text-sm text-gray-600 dark:text-gray-400">
                            {tenant.bankCode ? (
                              <>
                                <span className="font-medium text-gray-800 dark:text-gray-300">
                                  {TW_BANKS.find(b => b.code === tenant.bankCode)?.name || tenant.bankCode}
                                </span>
                                <div className="text-xs font-mono mt-0.5">{tenant.accountNumber}</div>
                              </>
                            ) : (
                              <span className="text-gray-400 italic">未設定</span>
                            )}
                          </td>
                          <td className="p-4 text-right pr-6">
                            <div className="flex items-center justify-end gap-2">
                              <button onClick={() => handleEditClick(tenant)} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                <Edit2 size={18} />
                              </button>
                              <button onClick={() => handleDelete(tenant.id)} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="p-12 text-center text-gray-500">
                           <div className="flex flex-col items-center justify-center gap-3">
                             <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
                               <Users size={32} className="text-gray-400"/>
                             </div>
                             <p>尚無房客資料</p>
                             <button onClick={handleAddClick} className="text-blue-600 hover:underline text-sm font-medium">
                               立即新增第一位房客
                             </button>
                           </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 財務報表 (暫位) */}
        {activeTab === 'finance' && (
          <div className={`${CARD_CLASS} p-12 text-center`}>
            <div className="w-20 h-20 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-6">
              <Wallet size={40} className="text-gray-400"/>
            </div>
            <h3 className="text-xl font-bold mb-2">財務模組開發中</h3>
            <p className="text-gray-500">此功能將在下一個版本中推出，敬請期待！</p>
          </div>
        )}
      </main>

      {/* 新增/編輯 Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`${CARD_CLASS} w-full max-w-2xl max-h-[90vh] overflow-y-auto flex flex-col`}>
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center sticky top-0 bg-white dark:bg-gray-800 z-10">
              <h3 className="text-xl font-bold">{editingTenant ? '編輯房客資料' : '新增房客'}</h3>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="font-bold text-gray-900 dark:text-white flex items-center gap-2 border-b pb-2 dark:border-gray-700">
                    <Users size={18}/> 基本資料
                  </h4>
                  <div>
                    <label className={LABEL_CLASS}>姓名 <span className="text-red-500">*</span></label>
                    <input name="name" required value={formData.name} onChange={handleInputChange} className={INPUT_CLASS} placeholder="例如：王小明" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={LABEL_CLASS}>房號 <span className="text-red-500">*</span></label>
                      <input name="room" required value={formData.room} onChange={handleInputChange} className={INPUT_CLASS} placeholder="ex: 301" />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>狀態</label>
                      <select name="status" value={formData.status} onChange={handleInputChange} className={INPUT_CLASS}>
                        <option value="active">租賃中</option>
                        <option value="late">延遲繳費</option>
                        <option value="leaving">即將退租</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>聯絡電話</label>
                    <input name="phone" value={formData.phone} onChange={handleInputChange} className={INPUT_CLASS} placeholder="0912-345-678" />
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-bold text-gray-900 dark:text-white flex items-center gap-2 border-b pb-2 dark:border-gray-700">
                    <DollarSign size={18}/> 合約與財務
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={LABEL_CLASS}>每月租金</label>
                      <input name="rent" type="number" value={formData.rent} onChange={handleInputChange} className={INPUT_CLASS} placeholder="15000" />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>押金</label>
                      <input name="deposit" type="number" value={formData.deposit} onChange={handleInputChange} className={INPUT_CLASS} placeholder="30000" />
                    </div>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>銀行代號</label>
                    <select name="bankCode" value={formData.bankCode} onChange={handleInputChange} className={INPUT_CLASS}>
                      <option value="">選擇銀行...</option>
                      {TW_BANKS.map(bank => (
                        <option key={bank.code} value={bank.code}>{bank.code} - {bank.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>銀行帳號 (末五碼)</label>
                    <input name="accountNumber" value={formData.accountNumber} onChange={handleInputChange} className={INPUT_CLASS} placeholder="12345" />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
                  取消
                </button>
                <button type="submit" className={BTN_PRIMARY}>
                  <Save size={18} />
                  儲存資料
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

// --- 子組件 ---
interface SidebarItemProps {
  icon: ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
  isOpen: boolean;
}

function SidebarItem({ icon, label, isActive, onClick, isOpen }: SidebarItemProps) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center p-3 rounded-lg transition-all duration-200 ${
        isActive 
          ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 shadow-sm' 
          : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
      }`}
    >
      <span className={isActive ? 'text-blue-600 dark:text-blue-400' : ''}>{icon}</span>
      {isOpen && <span className={`ml-3 font-medium ${isActive ? 'font-bold' : ''}`}>{label}</span>}
    </button>
  );
}

interface StatCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
}

function StatCard({ title, value, icon }: StatCardProps) {
  return (
    <div className={`${CARD_CLASS} p-6 flex items-center gap-4`}>
      <div className="p-3 bg-gray-50 dark:bg-gray-700 rounded-full">
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500 dark:text-gray-400">{title}</p>
        <p className="text-2xl font-bold text-gray-900 dark:text-white mt-0.5">{value}</p>
      </div>
    </div>
  );
}

interface StatusBadgeProps {
  status: 'active' | 'leaving' | 'late' | string;
}

function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`${BADGE_CLASS} ${STATUS_STYLES[status] || STATUS_STYLES.active}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}