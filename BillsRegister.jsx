import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Search, Plus, Edit3, Trash2, RefreshCw, X, Download, FileText, UploadCloud
} from 'lucide-react';
import AddTransactionModal from './AddTransactionModal';
import EditTransactionModal from './EditTransactionModal';
import DeleteUploadModal from './DeleteUploadModal';

const normalizeApiData = (res) => {
  if (Array.isArray(res.data)) return res.data;
  if (res.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

function BillsRegister({ addToast }) {
  const [uploads, setUploads] = useState([]);
  const [selectedUploadId, setSelectedUploadId] = useState('all');
  const [transactions, setTransactions] = useState([]);
  const [dynamicColumns, setDynamicColumns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteUploadOpen, setIsDeleteUploadOpen] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVendor, setSelectedVendor] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedPaymentMode, setSelectedPaymentMode] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [txType, setTxType] = useState(''); // All, Debit, Credit

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);

  // Dropdown lists
  const [vendorsList, setVendorsList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [paymentModesList, setPaymentModesList] = useState([]);

  const fetchUploads = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/uploads');
      const data = normalizeApiData(res);
      const validUploads = data.filter(u => u.status === 'success' && Number(u.total_rows) > 0);
      setUploads(validUploads);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchTransactions = async (uploadId = null) => {
    try {
      setLoading(true);
      setError(null);
      const url = (uploadId && uploadId !== 'all')
        ? `http://localhost:5000/api/transactions?upload_id=${uploadId}`
        : `http://localhost:5000/api/transactions`;
      const res = await axios.get(url);
      const normData = normalizeApiData(res);
      const data = normData.map(t => ({
        ...t,
        parsedExtraData: t.extra_data ? JSON.parse(t.extra_data) : {}
      }));
      setTransactions(data);
      
      const vendors = new Set();
      const categories = new Set();
      const pModes = new Set();
      const dynCols = new Set();
      
      data.forEach(t => {
        if (t.vendor_name) vendors.add(t.vendor_name);
        if (t.category) categories.add(t.category);
        if (t.payment_mode) pModes.add(t.payment_mode);
        if (t.parsedExtraData) {
          Object.keys(t.parsedExtraData).forEach(k => dynCols.add(k));
        }
      });
      setVendorsList(Array.from(vendors));
      setCategoriesList(Array.from(categories));
      setPaymentModesList(Array.from(pModes));
      setDynamicColumns(Array.from(dynCols));

    } catch (err) {
      console.error(err);
      setError('Could not download transactions.');
      addToast('error', 'Sync Failed', 'Failed to retrieve transactions data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUploads();
  }, []);

  useEffect(() => {
    fetchTransactions(selectedUploadId);
  }, [selectedUploadId]);

  const handleFileSelect = async (uploadId) => {
    setSelectedUploadId(uploadId);
    setTransactions([]);
    setCurrentPage(1);
    await fetchTransactions(uploadId);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this transaction? This may affect inventory.')) {
      return;
    }
    try {
      await axios.delete(`http://localhost:5000/api/transactions/${id}/delete`);
      addToast('success', 'Deleted', 'Transaction moved to trash.');
      fetchTransactions();
    } catch (err) {
      console.error(err);
      addToast('error', 'Deletion Failed', 'Could not delete transaction.');
    }
  };

  const handleOpenEdit = (t) => {
    setSelectedTxn(t);
    setIsEditOpen(true);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedVendor('');
    setSelectedCategory('');
    setSelectedStatus('');
    setSelectedPaymentMode('');
    setStartDate('');
    setEndDate('');
    setTxType('');
    setCurrentPage(1);
  };

  const displayTransactions = (selectedUploadId && selectedUploadId !== 'all')
    ? transactions.filter(t => String(t.upload_id) === String(selectedUploadId))
    : transactions;

  const filteredData = displayTransactions.filter(t => {
    const query = searchQuery.toLowerCase();
    let matchesSearch = 
      !searchQuery || 
      (t.transaction_id && t.transaction_id.toLowerCase().includes(query)) ||
      (t.vendor_name && t.vendor_name.toLowerCase().includes(query)) ||
      (t.narration && t.narration.toLowerCase().includes(query)) ||
      (t.product_name && t.product_name.toLowerCase().includes(query)) ||
      (t.reference_number && t.reference_number.toLowerCase().includes(query));

    // Search in dynamic columns as well
    if (!matchesSearch && query && t.parsedExtraData) {
      matchesSearch = Object.values(t.parsedExtraData).some(val => 
        val && val.toString().toLowerCase().includes(query)
      );
    }

    const matchesVendor = !selectedVendor || t.vendor_name === selectedVendor;
    const matchesStatus = !selectedStatus || t.status === selectedStatus;
    const matchesCategory = !selectedCategory || t.category === selectedCategory;
    const matchesPaymentMode = !selectedPaymentMode || t.payment_mode === selectedPaymentMode;

    let matchesTxType = true;
    if (txType === 'Debit') matchesTxType = t.debit_amount > 0;
    else if (txType === 'Credit') matchesTxType = t.credit_amount > 0;

    const tDateObj = t.transaction_date ? new Date(t.transaction_date) : null;
    const matchesStartDate = !startDate || (tDateObj && tDateObj >= new Date(startDate));
    const matchesEndDate = !endDate || (tDateObj && tDateObj <= new Date(endDate));

    return matchesSearch && matchesVendor && matchesStatus && matchesCategory && matchesPaymentMode && matchesTxType && matchesStartDate && matchesEndDate;
  });

  // Pagination logic
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const paginatedData = filteredData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const exportCSV = () => {
    if (filteredData.length === 0) return;
    const standardHeaders = ["S.No", "Transaction ID", "Transaction Date", "Narration", "Vendor", "Category", "Debit", "Credit", "Balance", "Payment Mode", "Ref No", "GST Number", "Product Name", "Qty", "Unit", "Base Amount", "GST Amount", "Final Amount", "Status"];
    const headers = [...standardHeaders, ...dynamicColumns];
    
    const rows = filteredData.map((t, i) => {
      const rowData = [
        i + 1,
        t.transaction_id || '-',
        t.transaction_date || '-',
        t.narration || '-',
        t.vendor_name || '-',
        t.category || '-',
        t.debit_amount || 0,
        t.credit_amount || 0,
        t.balance || 0,
        t.payment_mode || '-',
        t.reference_number || '-',
        t.gst_number || '-',
        t.product_name || '-',
        t.quantity || 0,
        t.unit || '-',
        t.base_price || 0,
        t.gst_amount || 0,
        t.final_amount || 0,
        t.status || '-'
      ];
      
      dynamicColumns.forEach(col => {
        rowData.push(t.parsedExtraData?.[col] || '-');
      });
      return rowData;
    });

    const csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n"
      + rows.map(e => e.map(item => `"${String(item).replace(/"/g, '""')}"`).join(",")).join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "transactions_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const valOrDash = (val) => {
    if (val === null || val === undefined || val === '') return '-';
    return val;
  };

  const numOrDash = (val) => {
    if (!val || val === 0) return '-';
    return Number(val).toFixed(2);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="page-header">
        <div className="page-title">
          <h1>Bills & Transactions Register</h1>
          <p>Transaction-level ledger for all uploaded and manual records.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={exportCSV} title="Export to CSV">
            <Download size={16} /> Export CSV
          </button>
          <button 
            className="btn btn-secondary" 
            onClick={() => setIsDeleteUploadOpen(true)} 
            style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger)' }}
            title="Delete File"
          >
            <Trash2 size={16} /> Delete File
          </button>
          <button className="btn btn-secondary" onClick={() => { fetchUploads(); fetchTransactions(); }} title="Refresh">
            <RefreshCw size={16} />
          </button>
          <button className="btn btn-primary" onClick={() => setIsAddOpen(true)}>
            <Plus size={16} /> Add Transaction Manually
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '1.5rem', flex: 1, alignItems: 'flex-start' }}>
        {/* Uploads List Sidebar */}
        <div className="card" style={{ width: '300px', flexShrink: 0, padding: '1rem', position: 'sticky', top: '1rem' }}>
          <h3 style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1rem', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <UploadCloud size={18} /> Uploaded Files
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' }}>
            <button 
              className={`btn ${selectedUploadId === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ justifyContent: 'flex-start', padding: '0.75rem' }}
              onClick={() => handleFileSelect('all')}
            >
              <FileText size={16} /> All Files
            </button>
            {uploads.map(u => (
              <button 
                key={u.id}
                className={`btn ${selectedUploadId === u.id.toString() ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: 1, justifyContent: 'flex-start', padding: '0.75rem', textAlign: 'left', whiteSpace: 'normal', height: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}
                onClick={() => handleFileSelect(u.id.toString())}
              >
                <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.25rem', wordBreak: 'break-all' }}>{u.file_name}</div>
                <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>
                  {new Date(u.uploaded_at).toLocaleDateString()} • {u.total_rows} rows
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Main Transactions Area */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem' }}>
            <div className="filter-bar">
              <div className="filter-item-search" style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '10px', top: '11px', color: 'var(--text-dark)' }}>
                  <Search size={18} />
                </span>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Search all columns..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ paddingLeft: '2.25rem' }}
                />
              </div>
          <div className="filter-item">
            <input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} title="Start Date" />
          </div>
          <div className="filter-item">
            <input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} title="End Date" />
          </div>
          <div className="filter-item">
            <select className="form-input" value={txType} onChange={(e) => setTxType(e.target.value)}>
              <option value="">All Types</option>
              <option value="Debit">Debit Only</option>
              <option value="Credit">Credit Only</option>
            </select>
          </div>
        </div>

        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="filter-item">
            <select className="form-input" value={selectedVendor} onChange={(e) => setSelectedVendor(e.target.value)}>
              <option value="">All Vendors</option>
              {vendorsList.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div className="filter-item">
            <select className="form-input" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
              <option value="">All Categories</option>
              {categoriesList.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="filter-item">
            <select className="form-input" value={selectedPaymentMode} onChange={(e) => setSelectedPaymentMode(e.target.value)}>
              <option value="">All Payment Modes</option>
              {paymentModesList.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="filter-item">
            <select className="form-input" value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Unpaid">Unpaid</option>
            </select>
          </div>
          <div style={{ flexShrink: 0 }}>
            <button className="btn btn-secondary" onClick={clearFilters}>
              <X size={16} /> Clear Filters
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-overlay">
            <div className="loading-spinner"></div>
            <p style={{ marginTop: '1rem' }}>Updating records table...</p>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--color-danger)' }}>{error}</div>
        ) : uploads.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-dark)' }}>
            No files uploaded yet. Upload a file to view transactions.
          </div>
        ) : filteredData.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-dark)' }}>No matching transactions found.</div>
        ) : (
          <>
            <div className="table-container" style={{ overflowX: 'auto', whiteSpace: 'nowrap' }}>
              <table className="custom-table">
                <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: 'var(--bg-card)' }}>
                  <tr>
                    <th>S.No</th>
                    <th>Transaction ID</th>
                    <th>Date</th>
                    <th>Narration</th>
                    <th>Vendor / Party</th>
                    <th>Category</th>
                    <th>Debit Amt</th>
                    <th>Credit Amt</th>
                    <th>Balance</th>
                    <th>Payment Mode</th>
                    <th>Ref Number</th>
                    <th>GST Number</th>
                    <th>Product Name</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th>Base Amt</th>
                    <th>GST Amt</th>
                    <th>Final Amt</th>
                    <th>Status</th>
                    {dynamicColumns.map(col => (
                      <th key={col} style={{ color: 'var(--color-primary)' }}>{col}</th>
                    ))}
                    <th style={{ position: 'sticky', right: 0, zIndex: 11, background: 'var(--bg-card)' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedData.map((t, i) => (
                    <tr key={t.id}>
                      <td>{(currentPage - 1) * itemsPerPage + i + 1}</td>
                      <td style={{ fontWeight: 600 }}>{valOrDash(t.transaction_id)}</td>
                      <td>{valOrDash(t.transaction_date)}</td>
                      <td>{valOrDash(t.narration)}</td>
                      <td>{valOrDash(t.vendor_name)}</td>
                      <td>{valOrDash(t.category)}</td>
                      <td style={{ color: t.debit_amount > 0 ? 'var(--color-danger)' : 'inherit' }}>{numOrDash(t.debit_amount)}</td>
                      <td style={{ color: t.credit_amount > 0 ? 'var(--color-success)' : 'inherit' }}>{numOrDash(t.credit_amount)}</td>
                      <td>{numOrDash(t.balance)}</td>
                      <td>{valOrDash(t.payment_mode)}</td>
                      <td>{valOrDash(t.reference_number)}</td>
                      <td>{valOrDash(t.gst_number)}</td>
                      <td>{valOrDash(t.product_name)}</td>
                      <td>{t.quantity > 0 ? t.quantity : '-'}</td>
                      <td>{valOrDash(t.unit)}</td>
                      <td>{numOrDash(t.base_price)}</td>
                      <td>{numOrDash(t.gst_amount)}</td>
                      <td style={{ fontWeight: 600 }}>{numOrDash(t.final_amount)}</td>
                      <td>
                        <span className={`badge badge-${(t.status||'').toLowerCase()}`}>
                          {valOrDash(t.status)}
                        </span>
                      </td>
                      {dynamicColumns.map(col => (
                        <td key={col}>{valOrDash(t.parsedExtraData?.[col])}</td>
                      ))}
                      <td style={{ position: 'sticky', right: 0, background: 'var(--bg-card)', zIndex: 5 }}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn btn-secondary" style={{ padding: '0.4rem', borderRadius: '6px' }} title="Edit" onClick={() => handleOpenEdit(t)}>
                            <Edit3 size={14} />
                          </button>
                          <button className="btn btn-secondary" style={{ padding: '0.4rem', borderRadius: '6px', color: 'var(--color-danger)' }} title="Delete" onClick={() => handleDelete(t.id)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            {/* Pagination Controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderTop: '1px solid var(--border-color)' }}>
              <div>
                Showing {filteredData.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredData.length)} of {displayTransactions.length} entries
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <select className="form-input" style={{ width: '80px', padding: '0.4rem' }} value={itemsPerPage} onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={500}>500</option>
                </select>
                <button className="btn btn-secondary" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>Prev</button>
                <span style={{ padding: '0 0.5rem' }}>Page {currentPage} of {totalPages || 1}</span>
                <button className="btn btn-secondary" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(p => p + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </div>

      {isAddOpen && (
        <AddTransactionModal 
          isOpen={isAddOpen} 
          onClose={() => setIsAddOpen(false)} 
          refresh={fetchTransactions} 
          addToast={addToast} 
        />
      )}

      {isEditOpen && (
        <EditTransactionModal 
          isOpen={isEditOpen} 
          transaction={selectedTxn} 
          onClose={() => { setIsEditOpen(false); setSelectedTxn(null); }} 
          refresh={fetchTransactions} 
          addToast={addToast} 
        />
      )}

      {isDeleteUploadOpen && (
        <DeleteUploadModal
          isOpen={isDeleteUploadOpen}
          onClose={() => setIsDeleteUploadOpen(false)}
          refresh={() => { fetchUploads(); fetchTransactions(); }}
          addToast={addToast}
          currentUploadId={selectedUploadId}
          onUploadDeleted={(switchAll) => { 
            if (switchAll) setSelectedUploadId('all'); 
            clearFilters(); 
          }}
        />
      )}
        </div>
      </div>
    </div>
  );
}

export default BillsRegister;
