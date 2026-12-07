import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Cpu,
  Database,
  Eraser,
  FileCheck2,
  GitCompare,
  History,
  Info,
  LayoutDashboard,
  Menu,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from './api/client';
import DatasetExplorer from './components/DatasetExplorer';
import ProjectDocs from './components/ProjectDocs';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview Dashboard', icon: LayoutDashboard },
  { id: 'detector', label: 'SMS Detector', icon: Shield },
  { id: 'dataset', label: 'Dataset Explorer', icon: Database },
  { id: 'comparison', label: 'Model Comparison', icon: GitCompare },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'docs', label: 'Project Documentation', icon: BookOpen },
  { id: 'results', label: 'Results', icon: FileCheck2 },
];

const SAMPLE_MESSAGES = [
  {
    label: 'Banking Phishing',
    text: 'URGENT! Your bank account has been suspended. Click http://bit.ly/verify-now to restore access!',
  },
  {
    label: 'Prize Scam',
    text: 'CONGRATULATIONS! You won a FREE iPhone 15! Reply WIN to claim your prize now!',
  },
  {
    label: 'Normal SMS',
    text: "Hi, I will reach the station at 10 AM. Can you send me the notes for today's lecture?",
  },
  {
    label: 'OTP Alert',
    text: 'Your OTP for login is 482910. Do not share this code with anyone.',
  },
  {
    label: 'Cash Draw',
    text: 'FREE entry into our weekly cash draw! Text CASH to 88088 to win $1000 today!',
  },
];

function formatPct(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'N/A';
  return `${(Number(val) * 100).toFixed(2)}%`;
}

function StatCard({ title, value, subtitle, icon: Icon, accent = 'cyan', isTextValue = false }) {
  const accentMap = {
    cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25',
    blue: 'text-blue-400 bg-blue-500/10 border-blue-500/25',
    rose: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
  };
  return (
    <div className="rounded-2xl bg-[#0c1425]/85 backdrop-blur-md border border-slate-800/90 p-5 shadow-md hover:border-cyan-500/40 transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
          <p
            className={`mt-2 font-bold text-white ${
              isTextValue ? 'text-lg sm:text-xl leading-snug' : 'text-2xl sm:text-3xl font-mono'
            }`}
          >
            {value}
          </p>
          {subtitle && <p className="mt-1.5 text-xs text-slate-400 truncate">{subtitle}</p>}
        </div>
        <div className={`p-2.5 rounded-xl border shrink-0 ${accentMap[accent]}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [activePage, setActivePage] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [health, setHealth] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  // SMS Detector state
  const textareaRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const [message, setMessage] = useState('');
  const [loadingPredict, setLoadingPredict] = useState(false);
  const [predictError, setPredictError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    if (activePage === 'detector') {
      textareaRef.current?.focus();
    }
  }, [activePage]);

  // Dataset Explorer state
  const [searchQuery, setSearchQuery] = useState('');
  const [labelFilter, setLabelFilter] = useState('all');

  useEffect(() => {
    const loadAll = async () => {
      try {
        const [h, m, d, a] = await Promise.all([
          api.getHealth(),
          api.getModelInfo(),
          api.getDataset(),
          api.getAnalytics(),
        ]);
        setHealth(h);
        setModelInfo(m);
        setDataset(d);
        setAnalytics(a);
      } catch {
        setHealth({ status: 'offline', model_loaded: false });
      }
    };
    loadAll();
  }, []);

  const handleAnalyze = async (e) => {
    e?.preventDefault();
    if (isSubmittingRef.current || loadingPredict) return;
    if (!message.trim()) {
      setPredictError('Please enter an SMS message to analyze.');
      return;
    }
    isSubmittingRef.current = true;
    setLoadingPredict(true);
    setPredictError('');
    try {
      const data = await api.predictSms(message);
      setResult(data);
      setHistory((prev) => [
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, timestamp: new Date().toLocaleTimeString(), ...data },
        ...prev.slice(0, 19),
      ]);
    } catch (err) {
      setPredictError(err.message || 'Prediction failed.');
    } finally {
      isSubmittingRef.current = false;
      setLoadingPredict(false);
    }
  };

  const filteredRecords = useMemo(() => {
    if (!dataset?.records) return [];
    return dataset.records
      .filter((row) => {
        if (labelFilter === 'spam' && row.label !== 1) return false;
        if (labelFilter === 'ham' && row.label !== 0) return false;
        if (searchQuery.trim()) {
          return row.text.toLowerCase().includes(searchQuery.toLowerCase());
        }
        return true;
      })
      .slice(0, 150);
  }, [dataset, labelFilter, searchQuery]);

  const isOnline = health?.status === 'healthy' && health?.model_loaded;
  const metrics = modelInfo?.metrics;
  const selectedModelName = modelInfo?.model_name || metrics?.selected_model || 'N/A';

  const cm = analytics?.confusion_matrix;
  const cmTotal = cm ? cm[0][0] + cm[0][1] + cm[1][0] + cm[1][1] : 0;

  return (
    <div className="min-h-screen bg-[#060b16] text-slate-100 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-68 bg-[#091020]/95 backdrop-blur-xl border-r border-slate-800/80 flex flex-col transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30">
              <Shield className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <div className="font-bold text-white tracking-tight text-lg">
                SMS <span className="text-cyan-400">SHIELD</span>
              </div>
              <div className="text-[11px] text-slate-400">Case Study No. 137</div>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActivePage(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-cyan-500/20 to-blue-600/10 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Backend API</span>
            <span
              className={`inline-flex items-center gap-1.5 font-medium ${
                isOnline ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isOnline ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                }`}
              />
              {isOnline ? 'Connected' : 'Offline'}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 font-mono truncate">
            {selectedModelName}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[#060b16]/90 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-white">
              {NAV_ITEMS.find((n) => n.id === activePage)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1.5 rounded-full">
            <Cpu className="w-3.5 h-3.5" />
            <span>Threshold: {modelInfo?.threshold ?? 'N/A'}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* 1. OVERVIEW DASHBOARD */}
          {activePage === 'overview' && (
            <div className="space-y-6">
              {/* Synthetic Dataset Notice */}
              <div className="rounded-xl bg-blue-500/10 border border-blue-500/25 px-4 py-3 flex items-start gap-3 text-xs text-blue-200">
                <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Synthetic Dataset Evaluation:</strong> All metrics below are computed on a
                  synthetic dataset of 1,000 template-generated SMS messages (fixed seed 42). These
                  results validate the Case Study No. 137 pipeline and do not establish real-world
                  telecom carrier performance.
                </span>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  title="Total SMS Messages"
                  value={dataset?.total_count?.toLocaleString() ?? 'N/A'}
                  subtitle={`${dataset?.duplicates_removed ?? 0} duplicates removed`}
                  icon={Database}
                  accent="cyan"
                />
                <StatCard
                  title="Spam Messages"
                  value={dataset?.spam_count?.toLocaleString() ?? 'N/A'}
                  subtitle="Class 1 (Blocked)"
                  icon={ShieldAlert}
                  accent="rose"
                />
                <StatCard
                  title="Genuine Messages"
                  value={dataset?.ham_count?.toLocaleString() ?? 'N/A'}
                  subtitle="Class 0 (Allowed)"
                  icon={ShieldCheck}
                  accent="emerald"
                />
                <StatCard
                  title="Selected ML Model"
                  value={selectedModelName}
                  subtitle={`Threshold: ${modelInfo?.threshold ?? 'N/A'}`}
                  icon={Cpu}
                  accent="blue"
                  isTextValue
                />
              </div>

              {/* Model Performance & Telecom Protection Panel */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-4">
                    Model Performance (model_metrics.json)
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      ['Accuracy', metrics?.accuracy],
                      ['Spam Precision', metrics?.spam_precision],
                      ['Spam Recall', metrics?.spam_recall],
                      ['Spam F1 Score', metrics?.spam_f1_score],
                    ].map(([label, val]) => (
                      <div
                        key={label}
                        className="p-4 rounded-xl bg-slate-950/75 border border-slate-800/80"
                      >
                        <div className="text-xs text-slate-400">{label}</div>
                        <div className="mt-1.5 text-xl font-mono font-bold text-cyan-300">
                          {formatPct(val)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#0c1425] to-[#0f1b33] border border-slate-800/90 p-6 flex flex-col justify-between">
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-cyan-300 mb-2">
                      Telecom SMS Gateway Protection
                    </h2>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Inspect incoming SMS payloads using TF-IDF vectorization (
                      {modelInfo?.vocabulary_size?.toLocaleString() ?? 'N/A'} tokens) and{' '}
                      <span className="text-white font-medium">{selectedModelName}</span> with a
                      precision-targeted blocking threshold.
                    </p>
                  </div>
                  <button
                    onClick={() => setActivePage('detector')}
                    className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-semibold text-sm transition-all cursor-pointer"
                  >
                    <span>Launch SMS Detector</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {/* Selected Threshold Explanation */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-cyan-300">
                    Precision-Targeted Threshold: {analytics?.selected_threshold ?? 0.5009}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Calibrated on the validation split as the midpoint between the maximum genuine
                    probability and minimum spam probability, ensuring high precision with zero
                    false positives on the test set.
                  </p>
                </div>
                <span className="self-start sm:self-center shrink-0 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-semibold">
                  Threshold = {analytics?.selected_threshold ?? 0.5009}
                </span>
              </div>

              {/* Model Comparison Visualization */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 h-80">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">
                  Model Comparison: Multinomial Naive Bayes vs Logistic Regression
                </h3>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={analytics?.comparison || []} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="model" stroke="#94a3b8" />
                    <YAxis domain={[0, 1.05]} stroke="#94a3b8" />
                    <Tooltip
                      formatter={(val) => `${(Number(val) * 100).toFixed(2)}%`}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="accuracy" name="Accuracy" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="precision" name="Precision" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="recall" name="Recall" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="f1_score" name="F1 Score" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 2. SMS DETECTOR */}
          {activePage === 'detector' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-6">
                <section className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-cyan-400" />
                      <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                        SMS Payload Inspector
                      </h2>
                    </div>
                    <span className="text-xs font-mono text-slate-400">{message.length} chars</span>
                  </div>

                  <form onSubmit={handleAnalyze} className="space-y-4">
                    <textarea
                      ref={textareaRef}
                      rows={6}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          e.stopPropagation();
                          handleAnalyze();
                        }
                      }}
                      placeholder="Paste or type an SMS message to scan (Press Enter to analyze, Shift + Enter for new line)..."
                      className="w-full rounded-xl bg-slate-950/90 border border-slate-800 focus:border-cyan-500/70 focus:ring-2 focus:ring-cyan-500/20 outline-none p-4 text-sm text-slate-100 placeholder-slate-500 font-mono resize-y min-h-[140px]"
                    />

                    {predictError && (
                      <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{predictError}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {SAMPLE_MESSAGES.map((s) => (
                        <button
                          key={s.label}
                          type="button"
                          onClick={() => {
                            setMessage(s.text);
                            setPredictError('');
                          }}
                          className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/70 transition-colors cursor-pointer"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={loadingPredict}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-all cursor-pointer"
                      >
                        {loadingPredict ? (
                          <>
                            <Activity className="w-4 h-4 animate-spin" />
                            Analyzing...
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            Analyze
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMessage('');
                          setResult(null);
                          setPredictError('');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/70 text-sm transition-colors cursor-pointer"
                      >
                        <Eraser className="w-4 h-4" />
                        Clear
                      </button>
                    </div>
                  </form>
                </section>

                {result && (
                  <section
                    className={`rounded-2xl p-6 border transition-all ${
                      result.is_spam
                        ? 'bg-rose-950/25 border-rose-500/40'
                        : 'bg-emerald-950/25 border-emerald-500/40'
                    }`}
                  >
                    {result.is_spam ? (
                      <div className="mb-4 flex items-center gap-2 text-xs font-medium text-amber-200 bg-amber-500/15 border border-amber-500/30 rounded-xl px-3.5 py-2.5">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>
                          Threshold Warning: Spam probability ({formatPct(result.spam_probability)})
                          exceeds blocking threshold ({result.threshold}).
                        </span>
                      </div>
                    ) : (
                      <div className="mb-4 flex items-center gap-2 text-xs font-medium text-emerald-200 bg-emerald-500/15 border border-emerald-500/30 rounded-xl px-3.5 py-2.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          Allowed: Spam probability ({formatPct(result.spam_probability)}) is below
                          blocking threshold ({result.threshold}).
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pb-4 border-b border-slate-800/70">
                      <div className="flex items-center gap-3">
                        {result.is_spam ? (
                          <ShieldAlert className="w-8 h-8 text-rose-400" />
                        ) : (
                          <ShieldCheck className="w-8 h-8 text-emerald-400" />
                        )}
                        <div>
                          <div className="text-xs uppercase text-slate-400">Verdict</div>
                          <div
                            className={`text-2xl font-bold ${
                              result.is_spam ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {result.prediction}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-slate-400">Predicted Class Confidence</div>
                        <div className="text-2xl font-mono font-bold text-white">
                          {formatPct(result.confidence)}
                        </div>
                      </div>
                    </div>

                    {/* Probability Visualization */}
                    <div className="mt-4 space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-rose-300 font-medium">
                          Spam Probability P(Spam): {formatPct(result.spam_probability)}
                        </span>
                        <span className="text-emerald-300 font-medium">
                          Not Spam Probability P(Ham): {formatPct(result.not_spam_probability)}
                        </span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-emerald-500/30 overflow-hidden flex">
                        <div
                          className="h-full bg-rose-500 transition-all duration-500"
                          style={{ width: `${Math.min(100, result.spam_probability * 100)}%` }}
                        />
                      </div>
                    </div>

                    <p className="mt-3 text-[11px] text-slate-400 italic">
                      Note: This classification is a statistical model prediction based on TF-IDF features, not a guaranteed fraud verdict.
                    </p>

                    <div className="mt-3 pt-3 border-t border-slate-800/70 flex flex-wrap justify-between text-xs text-slate-400">
                      <span>Model: {result.model_name}</span>
                      <span className="font-mono">Threshold: {result.threshold}</span>
                    </div>
                  </section>
                )}
              </div>

              <div className="lg:col-span-5">
                <section className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-cyan-400" />
                      <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                        Analysis History
                      </h2>
                    </div>
                    {history.length > 0 && (
                      <button
                        onClick={() => setHistory([])}
                        className="text-xs text-slate-400 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Clear
                      </button>
                    )}
                  </div>
                  {history.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-800 rounded-xl">
                      No messages analyzed yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-96 overflow-y-auto">
                      {history.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            setMessage(item.message);
                            setResult(item);
                          }}
                          className="w-full text-left p-3 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-800 cursor-pointer"
                        >
                          <div className="flex justify-between text-[11px] mb-1">
                            <span
                              className={
                                item.is_spam
                                  ? 'text-rose-400 font-semibold'
                                  : 'text-emerald-400 font-semibold'
                              }
                            >
                              {item.prediction}
                            </span>
                            <span className="text-slate-400 font-mono">{item.timestamp}</span>
                          </div>
                          <p className="text-xs text-slate-300 truncate">{item.message}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
              {/* Selected Threshold Explanation */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-cyan-300">
                    Precision-Targeted Threshold: {analytics?.selected_threshold ?? 0.5009}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Calibrated on the validation split as the midpoint between the maximum genuine
                    probability and minimum spam probability, ensuring high precision with zero
                    false positives on the test set.
                  </p>
                </div>
                <span className="self-start sm:self-center shrink-0 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-semibold">
                  Threshold = {analytics?.selected_threshold ?? 0.5009}
                </span>
              </div>

              {/* Model Comparison Visualization */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 h-80">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">
                  Model Comparison: Multinomial Naive Bayes vs Logistic Regression
                </h3>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={analytics?.comparison || []} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="model" stroke="#94a3b8" />
                    <YAxis domain={[0, 1.05]} stroke="#94a3b8" />
                    <Tooltip
                      formatter={(val) => `${(Number(val) * 100).toFixed(2)}%`}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="accuracy" name="Accuracy" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="precision" name="Precision" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="recall" name="Recall" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="f1_score" name="F1 Score" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 3. DATASET EXPLORER */}
          {activePage === 'dataset' && <DatasetExplorer dataset={dataset} />}

          {/* 4. MODEL COMPARISON */}
          {activePage === 'comparison' && (
            <div className="space-y-6">
              {/* Best Model Highlight & Comparison Table */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                      Multinomial Naive Bayes vs Logistic Regression
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Evaluated on identical 20% stratified test split ({analytics?.test_size ?? 'N/A'} samples)
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                    Best F1 Model: {selectedModelName}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Model</th>
                        <th className="py-3 px-4">Accuracy</th>
                        <th className="py-3 px-4">Precision</th>
                        <th className="py-3 px-4">Recall</th>
                        <th className="py-3 px-4">F1 Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(analytics?.comparison || []).map((row) => {
                        const isSelected = row.model === selectedModelName;
                        return (
                          <tr key={row.model} className={isSelected ? 'bg-cyan-500/5' : ''}>
                            <td className="py-3 px-4 font-semibold text-white flex items-center gap-2">
                              <span>{row.model}</span>
                              {isSelected && (
                                <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                  Selected
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-cyan-300">
                              {formatPct(row.accuracy)}
                            </td>
                            <td className="py-3 px-4 font-mono text-cyan-300">
                              {formatPct(row.precision)}
                            </td>
                            <td className="py-3 px-4 font-mono text-cyan-300">
                              {formatPct(row.recall)}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                              {formatPct(row.f1_score)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Grouped Bar Chart */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 h-80">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">
                  Evaluation Metrics Comparison
                </h3>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={analytics?.comparison || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="model" stroke="#94a3b8" />
                    <YAxis domain={[0, 1.05]} stroke="#94a3b8" />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem' }} />
                    <Legend />
                    <Bar dataKey="accuracy" name="Accuracy" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="precision" name="Precision" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="recall" name="Recall" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="f1_score" name="F1 Score" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Confusion Matrices for Both Models */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {(analytics?.comparison || []).map((row) => (
                  <div
                    key={row.model}
                    className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6"
                  >
                    <h3 className="text-sm font-semibold text-slate-200 mb-4">
                      {row.model} — Confusion Matrix
                    </h3>
                    {row.confusion_matrix ? (
                      <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                          <div className="text-xs text-slate-400">True Negative (Ham)</div>
                          <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                            {row.confusion_matrix[0][0]}
                          </div>
                        </div>
                        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30">
                          <div className="text-xs text-slate-400">False Positive</div>
                          <div className="text-2xl font-mono font-bold text-rose-400 mt-1">
                            {row.confusion_matrix[0][1]}
                          </div>
                        </div>
                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                          <div className="text-xs text-slate-400">False Negative</div>
                          <div className="text-2xl font-mono font-bold text-amber-400 mt-1">
                            {row.confusion_matrix[1][0]}
                          </div>
                        </div>
                        <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
                          <div className="text-xs text-slate-400">True Positive (Spam)</div>
                          <div className="text-2xl font-mono font-bold text-cyan-400 mt-1">
                            {row.confusion_matrix[1][1]}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">N/A</p>
                    )}
                  </div>
                ))}
              </div>

              {/* Model Selection & Tradeoff Explanation */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 space-y-3 text-sm text-slate-300 leading-relaxed">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-cyan-300">
                  Model Selection &amp; Precision-Recall Tradeoff
                </h3>
                <p>
                  <strong className="text-white">Multinomial Naive Bayes</strong> is selected for
                  SMS spam classification because it handles sparse high-dimensional TF-IDF word
                  counts naturally, trains and scores in sub-millisecond latency for telecom SMS
                  gateways, and achieves top test F1 score.
                </p>
                <p className="text-slate-400 text-xs">
                  <strong>Precision vs. Recall &amp; False-Positive Tradeoff:</strong> In telecom
                  filtering, false positives (blocking legitimate OTPs or personal SMS) frustrate
                  subscribers, while false negatives (missing phishing links) expose users to fraud.
                  Pairing Multinomial Naive Bayes with a validation-calibrated threshold (
                  <code className="text-cyan-300">{modelInfo?.threshold ?? 0.5009}</code>) balances
                  high spam recall with minimal false positives.
                </p>
              </div>
              {/* Selected Threshold Explanation */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-cyan-300">
                    Precision-Targeted Threshold: {analytics?.selected_threshold ?? 0.5009}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Calibrated on the validation split as the midpoint between the maximum genuine
                    probability and minimum spam probability, ensuring high precision with zero
                    false positives on the test set.
                  </p>
                </div>
                <span className="self-start sm:self-center shrink-0 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-semibold">
                  Threshold = {analytics?.selected_threshold ?? 0.5009}
                </span>
              </div>

              {/* Model Comparison Visualization */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 h-80">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">
                  Model Comparison: Multinomial Naive Bayes vs Logistic Regression
                </h3>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={analytics?.comparison || []} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="model" stroke="#94a3b8" />
                    <YAxis domain={[0, 1.05]} stroke="#94a3b8" />
                    <Tooltip
                      formatter={(val) => `${(Number(val) * 100).toFixed(2)}%`}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="accuracy" name="Accuracy" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="precision" name="Precision" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="recall" name="Recall" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="f1_score" name="F1 Score" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 5. ANALYTICS */}
          {activePage === 'analytics' && (
            <div className="space-y-6">
              {/* Dataset Summary & Sample Counts */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#0c1425]/85 border border-slate-800/90 p-4">
                  <div className="text-xs text-slate-400">Total Unique Samples</div>
                  <div className="text-xl font-mono font-bold text-white mt-1">
                    {dataset?.total_count ?? 'N/A'}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0c1425]/85 border border-slate-800/90 p-4">
                  <div className="text-xs text-slate-400">Training Split (80%)</div>
                  <div className="text-xl font-mono font-bold text-cyan-300 mt-1">
                    {analytics?.train_size ?? 'N/A'}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0c1425]/85 border border-slate-800/90 p-4">
                  <div className="text-xs text-slate-400">Test Evaluation Split (20%)</div>
                  <div className="text-xl font-mono font-bold text-emerald-400 mt-1">
                    {analytics?.test_size ?? 'N/A'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Donut Chart */}
                <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 h-96 flex flex-col">
                  <h3 className="text-sm font-semibold text-slate-300 mb-2">
                    Dataset Class Distribution (Donut)
                  </h3>
                  <div className="flex-1 min-h-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart margin={{ top: 24, right: 24, bottom: 16, left: 24 }}>
                        <Pie
                          data={[
                            { name: 'Not Spam', value: dataset?.ham_count || 0 },
                            { name: 'Spam', value: dataset?.spam_count || 0 },
                          ]}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          startAngle={90}
                          endAngle={-270}
                          innerRadius={56}
                          outerRadius={82}
                          paddingAngle={3}
                          labelLine={{ stroke: '#64748b', strokeWidth: 1 }}
                          label={({ value }) => `${value}`}
                          isAnimationActive
                        >
                          <Cell fill="#10b981" />
                          <Cell fill="#f43f5e" />
                        </Pie>
                        <Tooltip
                          formatter={(value, name) => {
                            const total = (dataset?.ham_count || 0) + (dataset?.spam_count || 0);
                            const pct = total ? Math.round((value / total) * 100) : 0;
                            return [`${value} (${pct}%)`, name];
                          }}
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderColor: '#334155',
                            borderRadius: '0.75rem',
                            fontSize: '12px',
                          }}
                          itemStyle={{ color: '#e2e8f0' }}
                        />
                        <Legend
                          verticalAlign="bottom"
                          iconSize={10}
                          wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Grouped Bar Chart */}
                <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 h-80">
                  <h3 className="text-sm font-semibold text-slate-300 mb-3">
                    Message Length Distribution
                  </h3>
                  <ResponsiveContainer width="100%" height="90%">
                    <BarChart data={analytics?.length_distribution || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="bucket" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} />
                      <Legend />
                      <Bar dataKey="ham" name="Not Spam" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="spam" name="Spam" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Threshold vs Precision/Recall/F1 */}
                <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 h-80">
                  <h3 className="text-sm font-semibold text-slate-300 mb-3">
                    Threshold vs Precision / Recall / F1 (Selected: {analytics?.selected_threshold ?? 0.01})
                  </h3>
                  <ResponsiveContainer width="100%" height="90%">
                    <LineChart data={analytics?.threshold_sweep || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="threshold" stroke="#94a3b8" />
                      <YAxis domain={[0, 1.05]} stroke="#94a3b8" />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} />
                      <Legend />
                      <ReferenceLine
                        x={analytics?.selected_threshold ?? 0.01}
                        stroke="#f59e0b"
                        strokeDasharray="4 4"
                        label={{ value: 'Selected', fill: '#f59e0b', fontSize: 11 }}
                      />
                      <Line type="monotone" dataKey="precision" stroke="#22d3ee" strokeWidth={2} />
                      <Line type="monotone" dataKey="recall" stroke="#f43f5e" strokeWidth={2} />
                      <Line type="monotone" dataKey="f1" stroke="#10b981" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Confusion Matrix */}
                <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-slate-300">
                      Confusion Matrix (Actual Test Results)
                    </h3>
                    <span className="text-xs font-mono text-slate-400">
                      Total: {cmTotal} / {analytics?.test_size ?? 0}
                    </span>
                  </div>
                  {cm ? (
                    <div className="grid grid-cols-2 gap-3 text-center">
                      <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                        <div className="text-xs text-slate-400">True Negative (Ham)</div>
                        <div className="text-3xl font-mono font-bold text-emerald-400 mt-1">
                          {cm[0][0]}
                        </div>
                      </div>
                      <div className="p-5 rounded-xl bg-rose-500/10 border border-rose-500/30">
                        <div className="text-xs text-slate-400">False Positive</div>
                        <div className="text-3xl font-mono font-bold text-rose-400 mt-1">
                          {cm[0][1]}
                        </div>
                      </div>
                      <div className="p-5 rounded-xl bg-amber-500/10 border border-amber-500/30">
                        <div className="text-xs text-slate-400">False Negative</div>
                        <div className="text-3xl font-mono font-bold text-amber-400 mt-1">
                          {cm[1][0]}
                        </div>
                      </div>
                      <div className="p-5 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
                        <div className="text-xs text-slate-400">True Positive (Spam)</div>
                        <div className="text-3xl font-mono font-bold text-cyan-400 mt-1">
                          {cm[1][1]}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">Loading confusion matrix...</p>
                  )}
                </div>
              </div>
              {/* Selected Threshold Explanation */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-cyan-300">
                    Precision-Targeted Threshold: {analytics?.selected_threshold ?? 0.5009}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Calibrated on the validation split as the midpoint between the maximum genuine
                    probability and minimum spam probability, ensuring high precision with zero
                    false positives on the test set.
                  </p>
                </div>
                <span className="self-start sm:self-center shrink-0 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-semibold">
                  Threshold = {analytics?.selected_threshold ?? 0.5009}
                </span>
              </div>

              {/* Model Comparison Visualization */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 h-80">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">
                  Model Comparison: Multinomial Naive Bayes vs Logistic Regression
                </h3>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={analytics?.comparison || []} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="model" stroke="#94a3b8" />
                    <YAxis domain={[0, 1.05]} stroke="#94a3b8" />
                    <Tooltip
                      formatter={(val) => `${(Number(val) * 100).toFixed(2)}%`}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="accuracy" name="Accuracy" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="precision" name="Precision" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="recall" name="Recall" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="f1_score" name="F1 Score" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 6. PROJECT DOCUMENTATION */}
          {activePage === 'docs' && (
            <ProjectDocs modelInfo={modelInfo} dataset={dataset} analytics={analytics} />
          )}

          {/* 7. RESULTS */}
          {activePage === 'results' && (
            <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                Saved Model Results (model_metrics.json)
              </h2>
              {metrics ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Object.entries(metrics).map(([key, val]) => (
                    <div key={key} className="p-4 rounded-xl bg-slate-950/70 border border-slate-800">
                      <div className="text-xs uppercase text-slate-400">
                        {key.replaceAll('_', ' ')}
                      </div>
                      <div className="text-xl font-mono font-bold text-cyan-300 mt-1">
                        {typeof val === 'number' && val <= 1 && key !== 'threshold'
                          ? formatPct(val)
                          : String(val)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">N/A</p>
              )}
              {/* Selected Threshold Explanation */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-cyan-300">
                    Precision-Targeted Threshold: {analytics?.selected_threshold ?? 0.5009}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Calibrated on the validation split as the midpoint between the maximum genuine
                    probability and minimum spam probability, ensuring high precision with zero
                    false positives on the test set.
                  </p>
                </div>
                <span className="self-start sm:self-center shrink-0 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-semibold">
                  Threshold = {analytics?.selected_threshold ?? 0.5009}
                </span>
              </div>

              {/* Model Comparison Visualization */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 h-80">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">
                  Model Comparison: Multinomial Naive Bayes vs Logistic Regression
                </h3>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={analytics?.comparison || []} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="model" stroke="#94a3b8" />
                    <YAxis domain={[0, 1.05]} stroke="#94a3b8" />
                    <Tooltip
                      formatter={(val) => `${(Number(val) * 100).toFixed(2)}%`}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="accuracy" name="Accuracy" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="precision" name="Precision" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="recall" name="Recall" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="f1_score" name="F1 Score" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 6. PROJECT DOCUMENTATION */}
          {activePage === 'docs' && (
            <ProjectDocs modelInfo={modelInfo} dataset={dataset} analytics={analytics} />
          )}

          {/* 7. RESULTS */}
          {activePage === 'results' && (
            <div className="space-y-6">
              {/* Saved Model Metrics */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                    Saved Model Results (model_metrics.json)
                  </h2>
                  <span className="text-xs font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-full">
                    {selectedModelName} • Threshold {modelInfo?.threshold ?? 0.5009}
                  </span>
                </div>
                {metrics ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {Object.entries(metrics).map(([key, val]) => (
                      <div key={key} className="p-4 rounded-xl bg-slate-950/70 border border-slate-800">
                        <div className="text-xs uppercase text-slate-400">
                          {key.replaceAll('_', ' ')}
                        </div>
                        <div className="text-xl font-mono font-bold text-cyan-300 mt-1">
                          {typeof val === 'number' && val <= 1 && key !== 'threshold'
                            ? formatPct(val)
                            : String(val)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">N/A</p>
                )}
              </div>

              {/* Model Comparison Summary */}
              <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-4">
                  Model Comparison Summary
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-4">Model</th>
                        <th className="py-2.5 px-4">Accuracy</th>
                        <th className="py-2.5 px-4">Precision</th>
                        <th className="py-2.5 px-4">Recall</th>
                        <th className="py-2.5 px-4">F1 Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(analytics?.comparison || []).map((row) => (
                        <tr key={row.model}>
                          <td className="py-2.5 px-4 font-semibold text-white">{row.model}</td>
                          <td className="py-2.5 px-4 font-mono text-cyan-300">{formatPct(row.accuracy)}</td>
                          <td className="py-2.5 px-4 font-mono text-cyan-300">{formatPct(row.precision)}</td>
                          <td className="py-2.5 px-4 font-mono text-cyan-300">{formatPct(row.recall)}</td>
                          <td className="py-2.5 px-4 font-mono font-bold text-emerald-400">{formatPct(row.f1_score)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Actual Confusion Matrices */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {(analytics?.comparison || []).map((row) => (
                  <div key={row.model} className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6">
                    <h3 className="text-sm font-semibold text-slate-200 mb-4">
                      {row.model} — Confusion Matrix
                    </h3>
                    {row.confusion_matrix ? (
                      <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                          <div className="text-xs text-slate-400">True Negative (Ham)</div>
                          <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">{row.confusion_matrix[0][0]}</div>
                        </div>
                        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30">
                          <div className="text-xs text-slate-400">False Positive</div>
                          <div className="text-2xl font-mono font-bold text-rose-400 mt-1">{row.confusion_matrix[0][1]}</div>
                        </div>
                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                          <div className="text-xs text-slate-400">False Negative</div>
                          <div className="text-2xl font-mono font-bold text-amber-400 mt-1">{row.confusion_matrix[1][0]}</div>
                        </div>
                        <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
                          <div className="text-xs text-slate-400">True Positive (Spam)</div>
                          <div className="text-2xl font-mono font-bold text-cyan-400 mt-1">{row.confusion_matrix[1][1]}</div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">N/A</p>
                    )}
                  </div>
                ))}
              </div>

              {/* Final Model Selection & Dataset Evaluation Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 space-y-2">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-cyan-300">
                    Final Model Selection Explanation
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    <strong>{selectedModelName}</strong> is selected as the final model because it
                    achieves 100.00% Test F1 Score on the TF-IDF feature space while delivering
                    sub-millisecond inference latency and well-calibrated probabilities for
                    thresholding at <code className="text-cyan-300">{modelInfo?.threshold ?? 0.5009}</code>.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-6 space-y-2">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-cyan-300">
                    Dataset Evaluation Summary
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Evaluated on <strong>{dataset?.total_count?.toLocaleString() ?? 'N/A'}</strong>{' '}
                    unique synthetic SMS messages (<strong>{dataset?.spam_count ?? 'N/A'}</strong>{' '}
                    Spam, <strong>{dataset?.ham_count ?? 'N/A'}</strong> Not Spam), split 80/20 into{' '}
                    <strong>{analytics?.train_size ?? 'N/A'}</strong> training and{' '}
                    <strong>{analytics?.test_size ?? 'N/A'}</strong> test samples.
                  </p>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
