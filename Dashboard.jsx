import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  FileText, 
  DollarSign, 
  UploadCloud, 
  List, 
  ArrowUpRight,
  RefreshCw,
  Clock
} from 'lucide-react';

function Dashboard({ setCurrentTab, addToast }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const API_URL = 'http://localhost:5000/api/dashboard/stats';

  const fetchStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get(API_URL);
      setStats(res.data?.data || res.data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch dashboard metrics.');
      addToast('error', 'Dashboard Error', 'Could not sync dashboard values.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="loading-spinner"></div>
        <p style={{ marginTop: '1rem' }}>Loading dashboard insights...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
        <p style={{ color: 'var(--color-danger)', marginBottom: '1rem' }}>{error}</p>
        <button className="btn btn-secondary" onClick={fetchStats}>
          <RefreshCw size={16} /> Try Again
        </button>
      </div>
    );
  }

  const kpis = [
    {
      title: 'Total Uploaded Files',
      value: stats?.totalUploadedFiles || 0,
      icon: UploadCloud,
      theme: 'icon-primary'
    },
    {
      title: 'Total Transactions',
      value: stats?.totalTransactions || 0,
      icon: List,
      theme: 'icon-info'
    },
    {
      title: 'Total Money In',
      value: `$${(stats?.totalMoneyIn || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      icon: DollarSign,
      theme: 'icon-success'
    },
    {
      title: 'Total Money Out',
      value: `$${(stats?.totalMoneyOut || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      icon: FileText,
      theme: 'icon-danger'
    }
  ];

  return (
    <div>
      {/* Top Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Financial Dashboard</h1>
          <p>Real-time overview of your uploaded files and transactions.</p>
        </div>
        <button className="btn btn-secondary" onClick={fetchStats} title="Refresh Data">
          <RefreshCw size={16} /> Sync
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="kpi-grid">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div className="card kpi-card" key={idx}>
              <div className="kpi-info">
                <h3>{kpi.title}</h3>
                <div className="kpi-value">{kpi.value}</div>
              </div>
              <div className={`kpi-icon ${kpi.theme}`}>
                <Icon size={24} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Grid for Recent Uploads & Transactions */}
      <div className="charts-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
        
        {/* Recent Uploads List */}
        <div className="card recent-table-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ border: 'none', marginBottom: 0, paddingBottom: 0 }}>Recent Uploaded Files</h2>
            <button 
              className="btn btn-secondary" 
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
              onClick={() => setCurrentTab('upload')}
            >
              Upload New <ArrowUpRight size={14} />
            </button>
          </div>

          {stats?.recentUploads && stats.recentUploads.length > 0 ? (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>File Name</th>
                    <th>Records</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentUploads.map(file => (
                    <tr key={file.id}>
                      <td style={{ fontWeight: 600 }}>{file.file_name}</td>
                      <td>{file.records_count}</td>
                      <td>{new Date(file.uploaded_at).toLocaleDateString()}</td>
                      <td>
                        <span className={`badge badge-${(file.status || '').toLowerCase() === 'success' ? 'paid' : 'danger'}`}>
                          {file.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ textItems: 'center', padding: '2rem 0', color: 'var(--text-dark)', textAlign: 'center' }}>
              <Clock size={32} style={{ margin: '0 auto 0.75rem auto', display: 'block', opacity: 0.5 }} />
              No files uploaded yet.
            </div>
          )}
        </div>

        {/* Recent Transactions List */}
        <div className="card recent-table-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ border: 'none', marginBottom: 0, paddingBottom: 0 }}>Recent Transactions</h2>
            <button 
              className="btn btn-secondary" 
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
              onClick={() => setCurrentTab('bills')}
            >
              View Register <ArrowUpRight size={14} />
            </button>
          </div>

          {stats?.recentBills && stats.recentBills.length > 0 ? (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Date</th>
                    <th>Vendor</th>
                    <th>Credit</th>
                    <th>Debit</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentBills.map(bill => (
                    <tr key={bill.id}>
                      <td style={{ fontWeight: 600 }}>{bill.bill_number}</td>
                      <td>{bill.bill_date}</td>
                      <td>{bill.vendor_name || '-'}</td>
                      <td style={{ color: bill.credit_amount > 0 ? 'var(--color-success)' : 'inherit' }}>
                        {bill.credit_amount > 0 ? `$${bill.credit_amount.toFixed(2)}` : '-'}
                      </td>
                      <td style={{ color: bill.debit_amount > 0 ? 'var(--color-danger)' : 'inherit' }}>
                        {bill.debit_amount > 0 ? `$${bill.debit_amount.toFixed(2)}` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ textItems: 'center', padding: '2rem 0', color: 'var(--text-dark)', textAlign: 'center' }}>
              <Clock size={32} style={{ margin: '0 auto 0.75rem auto', display: 'block', opacity: 0.5 }} />
              No records found.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default Dashboard;
