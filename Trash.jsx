import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Trash2, RotateCcw, AlertTriangle, RefreshCw } from 'lucide-react';

const normalizeApiData = (res) => {
  if (Array.isArray(res.data)) return res.data;
  if (res.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

function Trash({ addToast }) {
  const [trashItems, setTrashItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchTrash = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get('http://localhost:5000/api/trash');
      setTrashItems(normalizeApiData(res));
    } catch (err) {
      console.error(err);
      setError('Could not access Trash ledger.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrash();
  }, []);

  const handleRestore = async (id) => {
    try {
      await axios.post(`http://localhost:5000/api/trash/${id}/restore`);
      addToast('success', 'Item Restored', 'Record returned to active database.');
      fetchTrash();
    } catch (err) {
      console.error(err);
      addToast('error', 'Restore Failed', 'Failed to restore item.');
    }
  };

  const handlePermanentDelete = async (id) => {
    if (!window.confirm('WARNING: Are you sure you want to permanently delete this item? This action is irreversible.')) {
      return;
    }

    try {
      await axios.delete(`http://localhost:5000/api/trash/${id}/permanent`);
      addToast('success', 'Permanently Deleted', 'Record deleted from disk database.');
      fetchTrash();
    } catch (err) {
      console.error(err);
      addToast('error', 'Deletion Failed', 'Failed to permanently delete record.');
    }
  };

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div className="page-title">
          <h1>Trash Bin</h1>
          <p>Recover soft-deleted invoices and products, or erase them permanently.</p>
        </div>
        <button className="btn btn-secondary" onClick={fetchTrash} title="Refresh Trash">
          <RefreshCw size={16} /> Sync
        </button>
      </div>

      {/* Warnings Banner */}
      <div className="card" style={{ borderLeft: '4px solid var(--color-warning)', backgroundColor: 'var(--color-warning-glow)', padding: '1rem 1.25rem', marginBottom: '1.5rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
        <AlertTriangle className="icon-warning" size={20} style={{ background: 'none', padding: 0 }} />
        <span style={{ fontSize: '0.875rem', color: 'var(--text-main)' }}>
          Restoring bills will re-increment inventory stock quantities. Permanent deletion cannot be undone.
        </span>
      </div>

      {/* Trash Table Card */}
      <div className="card">
        {loading ? (
          <div className="loading-overlay">
            <div className="loading-spinner"></div>
            <p style={{ marginTop: '1rem' }}>Accessing trash files...</p>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--color-danger)' }}>{error}</div>
        ) : trashItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 0', color: 'var(--text-dark)' }}>
            <Trash2 size={36} style={{ margin: '0 auto 1rem auto', display: 'block', opacity: 0.5 }} />
            Trash bin is empty. No deleted files detected.
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Item Type</th>
                  <th>Display Reference</th>
                  <th>Details Summary</th>
                  <th>Deleted Timestamp</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {trashItems.map(item => (
                  <tr key={item.id}>
                    <td>
                      <span className={`badge ${item.type === 'bill' ? 'badge-pending' : 'badge-paid'}`} style={{ fontSize: '0.6875rem' }}>
                        {item.type === 'bill' ? 'Bill / Invoice' : 'Product Stock'}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{item.display_name}</td>
                    <td style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{item.details}</td>
                    <td>{new Date(item.deleted_at).toLocaleString()}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem', color: 'var(--color-success)', display: 'inline-flex', gap: '0.25rem', alignItems: 'center' }}
                          title="Restore Record"
                          onClick={() => handleRestore(item.id)}
                        >
                          <RotateCcw size={13} /> Restore
                        </button>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem', color: 'var(--color-danger)', display: 'inline-flex', gap: '0.25rem', alignItems: 'center' }}
                          title="Erase Permanently"
                          onClick={() => handlePermanentDelete(item.id)}
                        >
                          <Trash2 size={13} /> Permanent
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default Trash;
