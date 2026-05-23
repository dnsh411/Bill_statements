import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { RefreshCw, TrendingUp, TrendingDown, DollarSign, Activity } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  Legend
} from 'recharts';

const normalizeApiData = (res) => {
  if (Array.isArray(res.data)) return res.data;
  if (res.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

function Analytics({ addToast }) {
  const [data, setData] = useState(null);
  const [uploads, setUploads] = useState([]);
  const [selectedUploadId, setSelectedUploadId] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const API_URL = 'http://localhost:5000';
  const defaultAnalytics = {
    summary: { totalCredit: 0, totalDebit: 0, netCashFlow: 0, currentBalance: 0, totalTransactions: 0 },
    monthly: [],
    categories: [],
    vendors: [],
    biggestDebit: null,
    biggestCredit: null,
    explanation: "No transactions uploaded yet."
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      // Fetch uploads list for dropdown
      const upRes = await axios.get(`${API_URL}/api/uploads`);
      setUploads(normalizeApiData(upRes));

      // Fetch analytics for selected upload
      const res = await axios.get(`${API_URL}/api/analytics?upload_id=${selectedUploadId}`);
      console.log("Analytics API Response:", res.data);
      
      const analyticsData = res.data?.data || defaultAnalytics;
      setData(analyticsData);
    } catch (err) {
      console.error(err);
      // Removed error throwing per user request. Fallback to default.
      setData(defaultAnalytics);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedUploadId]);

  if (loading && !data) {
    return (
      <div className="loading-overlay">
        <div className="loading-spinner"></div>
      </div>
    );
  }

  // Error screen removed. Data will always show either valid info or the empty state.
  
  const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
  const formatAmt = (amt) => amt ? `$${amt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '$0.00';

  // If literally no data even after fallback (shouldn't happen with defaultAnalytics, but just in case)
  if (!data) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <p style={{ color: 'var(--text-color)' }}>No analytics available yet.<br/>Upload a file to generate analytics.</p>
        <button className="btn btn-secondary" onClick={fetchData} style={{ marginTop: '1rem' }}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Analytics & Reports</h1>
          <p>Simple and easy-to-understand insights about your money.</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <select 
            className="form-input" 
            value={selectedUploadId} 
            onChange={(e) => setSelectedUploadId(e.target.value)}
            style={{ width: '250px' }}
          >
            <option value="all">All Files</option>
            {uploads.map(u => (
              <option key={u.id} value={u.id}>{u.file_name} ({new Date(u.uploaded_at).toLocaleDateString()})</option>
            ))}
          </select>
          <button className="btn btn-secondary" onClick={fetchData}>
            <RefreshCw size={16} /> Sync
          </button>
        </div>
      </div>

      {/* E. Easy Explanation Box */}
      <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem', background: 'linear-gradient(to right, rgba(99, 102, 241, 0.1), transparent)', borderLeft: '4px solid var(--color-primary)' }}>
        <h3 style={{ border: 'none', padding: 0, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Activity size={20} color="var(--color-primary)" /> Simple Summary
        </h3>
        <p style={{ fontSize: '1.1rem', color: 'var(--text-color)', margin: 0, lineHeight: 1.5 }}>
          {data?.explanation || "Analytics generated based on uploaded data."}
        </p>
      </div>

      {/* A. Money Summary */}
      <div className="kpi-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Total Money In</h3>
            <div className="kpi-value" style={{ color: 'var(--color-success)' }}>{formatAmt(data?.summary?.totalCredit)}</div>
          </div>
          <div className="kpi-icon icon-success"><TrendingUp size={24} /></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Total Money Out</h3>
            <div className="kpi-value" style={{ color: 'var(--color-danger)' }}>{formatAmt(data?.summary?.totalDebit)}</div>
          </div>
          <div className="kpi-icon icon-danger"><TrendingDown size={24} /></div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-info">
            <h3>Net Cash Flow</h3>
            <div className="kpi-value">{formatAmt(data?.summary?.netCashFlow)}</div>
          </div>
          <div className="kpi-icon icon-primary"><DollarSign size={24} /></div>
        </div>
      </div>

      {/* B. Spending Summary */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2>Spending Highlights</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
          <div>
            <p style={{ color: 'var(--text-light)', marginBottom: '0.25rem', fontSize: '0.875rem' }}>Highest Spending Category</p>
            <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>{data?.highestCategory ? data.highestCategory.name : '-'}</div>
            <div style={{ color: 'var(--color-danger)', fontSize: '0.9rem' }}>{data?.highestCategory ? formatAmt(data.highestCategory.amount) : ''}</div>
          </div>
          <div>
            <p style={{ color: 'var(--text-light)', marginBottom: '0.25rem', fontSize: '0.875rem' }}>Highest Spending Vendor</p>
            <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>{data?.highestVendor ? data.highestVendor.name : '-'}</div>
            <div style={{ color: 'var(--color-danger)', fontSize: '0.9rem' }}>{data?.highestVendor ? formatAmt(data.highestVendor.amount) : ''}</div>
          </div>
          <div>
            <p style={{ color: 'var(--text-light)', marginBottom: '0.25rem', fontSize: '0.875rem' }}>Biggest Debit (Out)</p>
            <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>{data?.biggestDebit ? data.biggestDebit.narration : '-'}</div>
            <div style={{ color: 'var(--color-danger)', fontSize: '0.9rem' }}>{data?.biggestDebit ? formatAmt(data.biggestDebit.amount) : ''}</div>
          </div>
          <div>
            <p style={{ color: 'var(--text-light)', marginBottom: '0.25rem', fontSize: '0.875rem' }}>Biggest Credit (In)</p>
            <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>{data?.biggestCredit ? data.biggestCredit.narration : '-'}</div>
            <div style={{ color: 'var(--color-success)', fontSize: '0.9rem' }}>{data?.biggestCredit ? formatAmt(data.biggestCredit.amount) : ''}</div>
          </div>
        </div>
      </div>

      <div className="charts-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        {/* C. Monthly View */}
        <div className="card chart-card">
          <h2>Money In vs Money Out (Monthly)</h2>
          <div style={{ width: '100%', height: 300 }}>
            {data?.monthly && data.monthly.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.monthly} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-danger)" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="var(--color-danger)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="month" stroke="var(--text-dark)" fontSize={11} tickLine={false} />
                  <YAxis stroke="var(--text-dark)" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#161e31', border: '1px solid var(--border-color)', borderRadius: '8px', color: '#fff' }}
                  />
                  <Legend />
                  <Area type="monotone" dataKey="moneyIn" name="Money In" stroke="var(--color-success)" fillOpacity={1} fill="url(#colorIn)" />
                  <Area type="monotone" dataKey="moneyOut" name="Money Out" stroke="var(--color-danger)" fillOpacity={1} fill="url(#colorOut)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dark)' }}>
                No monthly data.
              </div>
            )}
          </div>
        </div>

        {/* D. Category View */}
        <div className="card chart-card">
          <h2>Spending by Category</h2>
          <div style={{ width: '100%', height: 300 }}>
            {data?.categories && data.categories.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.categories} layout="vertical" margin={{ top: 10, right: 10, left: 20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                  <XAxis type="number" stroke="var(--text-dark)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis dataKey="category" type="category" stroke="var(--text-dark)" fontSize={11} tickLine={false} axisLine={false} width={100} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#161e31', border: '1px solid var(--border-color)', borderRadius: '8px', color: '#fff' }}
                  />
                  <Bar dataKey="amount" name="Amount Spent" radius={[0, 4, 4, 0]}>
                    {data.categories.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dark)' }}>
                No category data.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Analytics;
