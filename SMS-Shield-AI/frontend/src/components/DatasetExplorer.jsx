import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Eye,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

function extractMessageId(text) {
  const match = String(text || '').match(/Message ID\s+(\d+)/i);
  return match ? match[1] : '—';
}

function downloadCsv(rows, filename) {
  const header = ['row_number', 'label', 'classification', 'message_length', 'message_id', 'text'];
  const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines = [
    header.join(','),
    ...rows.map((r, idx) =>
      [
        idx + 1,
        r.label,
        r.label === 1 ? 'SPAM' : 'NOT SPAM',
        r.message_length,
        extractMessageId(r.text),
        r.text,
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DatasetExplorer({ dataset }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [labelFilter, setLabelFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRow, setSelectedRow] = useState(null);

  const records = dataset?.records || [];
  const totalCount = dataset?.total_count ?? records.length;
  const spamCount = dataset?.spam_count ?? 0;
  const hamCount = dataset?.ham_count ?? 0;

  const spamPct = totalCount ? ((spamCount / totalCount) * 100).toFixed(1) : '0.0';
  const hamPct = totalCount ? ((hamCount / totalCount) * 100).toFixed(1) : '0.0';

  const lengthStats = useMemo(() => {
    if (!records.length) return { min: 0, avg: 0, max: 0 };
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    for (const r of records) {
      const len = Number(r.message_length || 0);
      if (len < min) min = len;
      if (len > max) max = len;
      sum += len;
    }
    return { min, avg: Math.round(sum / records.length), max };
  }, [records]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = records.filter((row) => {
      if (labelFilter === 'spam' && row.label !== 1) return false;
      if (labelFilter === 'ham' && row.label !== 0) return false;
      if (q && !String(row.text).toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortBy === 'len_asc') {
      return [...filtered].sort((a, b) => a.message_length - b.message_length);
    }
    if (sortBy === 'len_desc') {
      return [...filtered].sort((a, b) => b.message_length - a.message_length);
    }
    if (sortBy === 'label_spam') {
      return [...filtered].sort((a, b) => b.label - a.label);
    }
    if (sortBy === 'label_ham') {
      return [...filtered].sort((a, b) => a.label - b.label);
    }
    return filtered;
  }, [records, labelFilter, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  const handleReset = () => {
    setSearchQuery('');
    setLabelFilter('all');
    setSortBy('default');
    setCurrentPage(1);
  };

  if (!dataset) {
    return (
      <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-12 text-center text-sm text-slate-400">
        Loading dataset records from backend...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Professional Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Dataset Explorer</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Explore, search and analyze the SMS training dataset.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Dataset Loaded ({totalCount.toLocaleString()} records)
          </span>
        </div>
      </div>

      {/* 2. Dataset Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 hover:border-cyan-500/40 transition-all">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">Total Messages</p>
              <p className="mt-2 text-2xl font-mono font-bold text-white">
                {totalCount.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {dataset.duplicates_removed ?? 0} duplicates removed
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-400">
              <Database className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 hover:border-rose-500/40 transition-all">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">Spam Messages</p>
              <p className="mt-2 text-2xl font-mono font-bold text-rose-400">
                {spamCount.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-400">{spamPct}% of dataset</p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 hover:border-emerald-500/40 transition-all">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">Genuine Messages</p>
              <p className="mt-2 text-2xl font-mono font-bold text-emerald-400">
                {hamCount.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-400">{hamPct}% of dataset</p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 hover:border-blue-500/40 transition-all">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">Dataset Balance</p>
              <p className="mt-2 text-2xl font-mono font-bold text-cyan-300">
                {spamPct}% / {hamPct}%
              </p>
              <p className="mt-1 text-xs text-slate-400">Spam / Genuine ratio</p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/25 text-blue-400">
              <Scale className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Advanced Search, Filter & Export Toolbar */}
      <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-4 space-y-3">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search SMS messages by keyword, URL, or Message ID..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-500/70 outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              ['all', `All Messages (${totalCount.toLocaleString()})`],
              ['spam', `Spam (${spamCount.toLocaleString()})`],
              ['ham', `Not Spam (${hamCount.toLocaleString()})`],
            ].map(([val, lbl]) => (
              <button
                key={val}
                onClick={() => {
                  setLabelFilter(val);
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  labelFilter === val
                    ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 bg-slate-950/70 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-300">
              <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400" />
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent outline-none cursor-pointer"
              >
                <option value="default" className="bg-slate-900">Default Order</option>
                <option value="len_asc" className="bg-slate-900">Length: Short → Long</option>
                <option value="len_desc" className="bg-slate-900">Length: Long → Short</option>
                <option value="label_spam" className="bg-slate-900">Label: Spam First</option>
                <option value="label_ham" className="bg-slate-900">Label: Not Spam First</option>
              </select>
            </div>

            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/70 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>

            <button
              onClick={() => downloadCsv(filteredAndSorted, 'sms_filtered_dataset.csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs text-cyan-300 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Filtered CSV
            </button>

            <button
              onClick={() => downloadCsv(records, 'sms_full_dataset.csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-xs text-blue-300 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Full CSV
            </button>
          </div>
        </div>
      </div>

      {/* 4. Premium Data Table + Pagination */}
      <div className="rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 overflow-hidden">
        {paginatedRows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            No SMS records match your current search or filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/90 text-slate-400 uppercase border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 w-14">#</th>
                  <th className="px-4 py-3 w-28">Classification</th>
                  <th className="px-4 py-3 w-24">Length</th>
                  <th className="px-4 py-3 w-28">Message ID</th>
                  <th className="px-4 py-3">SMS Message</th>
                  <th className="px-4 py-3 w-24 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {paginatedRows.map((row, idx) => {
                  const rowNum = (safePage - 1) * pageSize + idx + 1;
                  const msgId = extractMessageId(row.text);
                  return (
                    <tr
                      key={rowNum}
                      onClick={() => setSelectedRow({ ...row, rowNum, msgId })}
                      className={`cursor-pointer transition-colors hover:bg-cyan-500/5 ${
                        idx % 2 === 1 ? 'bg-slate-950/30' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-mono text-slate-500">{rowNum}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            row.label === 1
                              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {row.label === 1 ? 'SPAM' : 'NOT SPAM'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-400">{row.message_length}</td>
                      <td className="px-4 py-3 font-mono text-slate-400">{msgId}</td>
                      <td className="px-4 py-3 text-slate-200 max-w-md truncate">{row.text}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRow({ ...row, rowNum, msgId });
                          }}
                          className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-800/80 bg-slate-950/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              Showing{' '}
              <strong className="text-slate-200">
                {filteredAndSorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1}
              </strong>
              –
              <strong className="text-slate-200">
                {Math.min(safePage * pageSize, filteredAndSorted.length)}
              </strong>{' '}
              of <strong className="text-slate-200">{filteredAndSorted.length.toLocaleString()}</strong>{' '}
              matching records
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-slate-200 outline-none cursor-pointer"
            >
              {[10, 25, 50, 100].map((sz) => (
                <option key={sz} value={sz}>
                  {sz} / page
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 disabled:opacity-40 text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <span className="font-mono text-slate-300 px-2">
              Page {safePage} of {totalPages}
            </span>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 disabled:opacity-40 text-slate-200 cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 6. Compact Data Visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 h-72 flex flex-col">
          <h3 className="text-sm font-semibold text-slate-300 mb-1">Spam vs Genuine Distribution</h3>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart margin={{ top: 12, right: 16, bottom: 8, left: 16 }}>
                <Pie
                  data={[
                    { name: 'Not Spam', value: hamCount },
                    { name: 'Spam', value: spamCount },
                  ]}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  startAngle={90}
                  endAngle={-270}
                  innerRadius={45}
                  outerRadius={68}
                  paddingAngle={3}
                  label={({ value }) => `${value}`}
                >
                  <Cell fill="#10b981" />
                  <Cell fill="#f43f5e" />
                </Pie>
                <Tooltip
                  formatter={(value, name) => [`${value} (${totalCount ? Math.round((value / totalCount) * 100) : 0}%)`, name]}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '12px' }}
                  itemStyle={{ color: '#e2e8f0' }}
                />
                <Legend verticalAlign="bottom" iconSize={10} wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-[#0c1425]/85 border border-slate-800/90 p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-300 mb-4">Message Length Statistics</h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800">
                <div className="text-xs text-slate-400">Minimum Length</div>
                <div className="text-2xl font-mono font-bold text-cyan-300 mt-1">
                  {lengthStats.min} <span className="text-xs font-normal text-slate-500">chars</span>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800">
                <div className="text-xs text-slate-400">Average Length</div>
                <div className="text-2xl font-mono font-bold text-white mt-1">
                  {lengthStats.avg} <span className="text-xs font-normal text-slate-500">chars</span>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800">
                <div className="text-xs text-slate-400">Maximum Length</div>
                <div className="text-2xl font-mono font-bold text-amber-300 mt-1">
                  {lengthStats.max} <span className="text-xs font-normal text-slate-500">chars</span>
                </div>
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-4">
            Statistics are computed directly from the {totalCount.toLocaleString()} deduplicated SMS
            records served by <code className="text-cyan-300">/api/dataset</code>.
          </p>
        </div>
      </div>

      {/* Detailed Message Modal */}
      {selectedRow && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedRow(null)}
        >
          <div
            className="max-w-xl w-full rounded-2xl bg-[#0c1425] border border-slate-700 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-mono text-slate-400">Row #{selectedRow.rowNum}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    selectedRow.label === 1
                      ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  }`}
                >
                  {selectedRow.label === 1 ? 'SPAM' : 'NOT SPAM'}
                </span>
              </div>
              <button
                onClick={() => setSelectedRow(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <div className="text-xs uppercase text-slate-400 mb-1">Full SMS Message</div>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 whitespace-pre-wrap">
                {selectedRow.text}
              </div>
            </div>

            <div>
              <div className="text-xs uppercase text-slate-400 mb-1">Preprocessed Text</div>
              <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs font-mono text-cyan-300">
                {selectedRow.clean_text}
              </div>
            </div>

            <div className="flex justify-between text-xs text-slate-400 pt-2">
              <span>Message ID: {selectedRow.msgId}</span>
              <span>Length: {selectedRow.message_length} chars</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
