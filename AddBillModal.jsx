import React, { useState } from 'react';
import axios from 'axios';
import { X, Plus, Trash2 } from 'lucide-react';

function AddBillModal({ isOpen, onClose, refresh, addToast }) {
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0]);
  const [vendorName, setVendorName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('Pending');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Initialize items array with one empty item row
  const [items, setItems] = useState([
    { product_name: '', category: 'Uncategorized', quantity: 1, unit: 'pcs', base_price: 0, gst_percentage: 18 }
  ]);

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const handleAddItem = () => {
    setItems([
      ...items,
      { product_name: '', category: 'Uncategorized', quantity: 1, unit: 'pcs', base_price: 0, gst_percentage: 18 }
    ]);
  };

  const handleRemoveItem = (index) => {
    if (items.length === 1) return;
    setItems(items.filter((_, idx) => idx !== index));
  };

  // On-the-fly totals calculations
  const calculateTotals = () => {
    let base = 0;
    let gst = 0;
    let final = 0;

    items.forEach(item => {
      const q = parseFloat(item.quantity) || 0;
      const bp = parseFloat(item.base_price) || 0;
      const gp = parseFloat(item.gst_percentage) || 0;
      
      const itemBase = q * bp;
      const itemGst = itemBase * (gp / 100);
      const itemFinal = itemBase + itemGst;

      base += itemBase;
      gst += itemGst;
      final += itemFinal;
    });

    return { base, gst, final };
  };

  const totals = calculateTotals();

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validations
    if (!billNumber.trim() || !vendorName.trim() || !billDate) {
      addToast('warning', 'Validation Error', 'Bill Number, Vendor Name and Date are required.');
      return;
    }

    const invalidItems = items.some(item => !item.product_name.trim() || parseFloat(item.quantity) <= 0 || parseFloat(item.base_price) < 0);
    if (invalidItems) {
      addToast('warning', 'Validation Error', 'Please check that all product names are filled, and quantities/prices are valid.');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        bill_number: billNumber.trim(),
        bill_date: billDate,
        vendor_name: vendorName.trim(),
        gst_number: gstNumber.trim(),
        payment_status: paymentStatus,
        notes: notes.trim(),
        items
      };

      await axios.post('http://localhost:5000/api/bills', payload);
      addToast('success', 'Bill Created', 'Manual invoice logged and stock adjusted.');
      refresh();
      onClose();
    } catch (err) {
      console.error(err);
      addToast('error', 'Failed to Save', err.response?.data?.error || 'Server error occurred.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '850px' }}>
        <div className="modal-header">
          <h2>Create Invoice Manually</h2>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close Modal">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            
            {/* Bill Header Info Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
              <div className="form-group">
                <label className="form-label">Bill / Invoice Number*</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={billNumber} 
                  onChange={(e) => setBillNumber(e.target.value)} 
                  placeholder="e.g. INV-1002"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Invoice Date*</label>
                <input 
                  type="date" 
                  className="form-input" 
                  value={billDate} 
                  onChange={(e) => setBillDate(e.target.value)} 
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Vendor / Supplier Name*</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={vendorName} 
                  onChange={(e) => setVendorName(e.target.value)} 
                  placeholder="e.g. Acme Industries"
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
              <div className="form-group">
                <label className="form-label">Vendor GST Number</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={gstNumber} 
                  onChange={(e) => setGstNumber(e.target.value)} 
                  placeholder="e.g. 22AAAAA0000A1Z5"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Payment Status</label>
                <select 
                  className="form-input" 
                  value={paymentStatus} 
                  onChange={(e) => setPaymentStatus(e.target.value)}
                >
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>
            </div>

            {/* Bill Line Items Table Section */}
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.9375rem', color: 'var(--text-main)' }}>Invoice Line Items</span>
                <button type="button" className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }} onClick={handleAddItem}>
                  <Plus size={14} /> Add Line Item
                </button>
              </div>

              <div className="table-container" style={{ border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                <table className="custom-table" style={{ fontSize: '0.8125rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'rgba(255,255,255,0.02)' }}>
                      <th style={{ width: '30%' }}>Product Name*</th>
                      <th style={{ width: '20%' }}>Category</th>
                      <th style={{ width: '10%' }}>Qty*</th>
                      <th style={{ width: '10%' }}>Unit</th>
                      <th style={{ width: '15%' }}>Base Price*</th>
                      <th style={{ width: '10%' }}>GST %</th>
                      <th style={{ width: '5%' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={idx}>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            style={{ padding: '0.4rem' }} 
                            value={item.product_name} 
                            onChange={(e) => handleItemChange(idx, 'product_name', e.target.value)}
                            placeholder="e.g. Copper Wire"
                            required
                          />
                        </td>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            style={{ padding: '0.4rem' }} 
                            value={item.category} 
                            onChange={(e) => handleItemChange(idx, 'category', e.target.value)}
                            placeholder="e.g. Raw Material"
                          />
                        </td>
                        <td>
                          <input 
                            type="number" 
                            className="form-input" 
                            style={{ padding: '0.4rem' }} 
                            min="0.1" 
                            step="any"
                            value={item.quantity} 
                            onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                            required
                          />
                        </td>
                        <td>
                          <input 
                            type="text" 
                            className="form-input" 
                            style={{ padding: '0.4rem' }} 
                            value={item.unit} 
                            onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                            placeholder="pcs"
                          />
                        </td>
                        <td>
                          <input 
                            type="number" 
                            className="form-input" 
                            style={{ padding: '0.4rem' }} 
                            min="0" 
                            step="any"
                            value={item.base_price} 
                            onChange={(e) => handleItemChange(idx, 'base_price', e.target.value)}
                            required
                          />
                        </td>
                        <td>
                          <select 
                            className="form-input" 
                            style={{ padding: '0.4rem' }} 
                            value={item.gst_percentage} 
                            onChange={(e) => handleItemChange(idx, 'gst_percentage', parseInt(e.target.value))}
                          >
                            <option value="0">0%</option>
                            <option value="5">5%</option>
                            <option value="12">12%</option>
                            <option value="18">18%</option>
                            <option value="28">28%</option>
                          </select>
                        </td>
                        <td>
                          <button 
                            type="button" 
                            className="btn btn-secondary" 
                            style={{ padding: '0.4rem', color: 'var(--color-danger)', border: 'none', background: 'none' }}
                            disabled={items.length === 1}
                            onClick={() => handleRemoveItem(idx)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Notes Section */}
            <div className="form-group">
              <label className="form-label">Notes / Remarks</label>
              <textarea 
                className="form-input" 
                rows="2" 
                value={notes} 
                onChange={(e) => setNotes(e.target.value)} 
                placeholder="Enter additional payment descriptions, vendor contacts or terms..."
              ></textarea>
            </div>

            {/* Calculations Summary Card */}
            <div className="card" style={{ padding: '1rem', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Taxable Amount:</span>
                <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>${totals.base.toFixed(2)}</div>
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>GST Value:</span>
                <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>${totals.gst.toFixed(2)}</div>
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Payable:</span>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-primary)' }}>${totals.final.toFixed(2)}</div>
              </div>
            </div>

          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating Bill...' : 'Create Invoice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddBillModal;
