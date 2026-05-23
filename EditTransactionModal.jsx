import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Save } from 'lucide-react';

function EditTransactionModal({ isOpen, transaction, onClose, refresh, addToast }) {
  const [formData, setFormData] = useState({
    transaction_id: '',
    transaction_date: '',
    narration: '',
    vendor_name: '',
    category: '',
    debit_amount: '',
    credit_amount: '',
    balance: '',
    payment_mode: '',
    reference_number: '',
    gst_number: '',
    base_price: '',
    gst_percentage: '',
    gst_amount: '',
    final_amount: '',
    status: 'Pending',
    product_name: '',
    quantity: '',
    unit: ''
  });

  useEffect(() => {
    if (transaction) {
      setFormData({
        transaction_id: transaction.transaction_id || '',
        transaction_date: transaction.transaction_date || '',
        narration: transaction.narration || '',
        vendor_name: transaction.vendor_name || '',
        category: transaction.category || '',
        debit_amount: transaction.debit_amount || '',
        credit_amount: transaction.credit_amount || '',
        balance: transaction.balance || '',
        payment_mode: transaction.payment_mode || '',
        reference_number: transaction.reference_number || '',
        gst_number: transaction.gst_number || '',
        base_price: transaction.base_price || '',
        gst_percentage: transaction.gst_percentage || '',
        gst_amount: transaction.gst_amount || '',
        final_amount: transaction.final_amount || '',
        status: transaction.status || 'Pending',
        product_name: transaction.product_name || '',
        quantity: transaction.quantity || '',
        unit: transaction.unit || ''
      });
    }
  }, [transaction]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`http://localhost:5000/api/transactions/${transaction.id}`, formData);
      addToast('success', 'Updated', 'Transaction updated successfully.');
      refresh();
      onClose();
    } catch (err) {
      console.error(err);
      addToast('error', 'Update Failed', err.response?.data?.error || 'Failed to update.');
    }
  };

  if (!isOpen || !transaction) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '800px' }}>
        <div className="modal-header">
          <h2>Edit Transaction</h2>
          <button className="btn btn-secondary" onClick={onClose} style={{ padding: '0.4rem' }}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
              <div>
                <label className="form-label">Transaction ID *</label>
                <input type="text" className="form-input" name="transaction_id" value={formData.transaction_id} onChange={handleChange} required />
              </div>
              <div>
                <label className="form-label">Transaction Date *</label>
                <input type="date" className="form-input" name="transaction_date" value={formData.transaction_date} onChange={handleChange} required />
              </div>
              <div>
                <label className="form-label">Vendor / Party Name</label>
                <input type="text" className="form-input" name="vendor_name" value={formData.vendor_name} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">GST Number</label>
                <input type="text" className="form-input" name="gst_number" value={formData.gst_number} onChange={handleChange} />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Description / Narration</label>
                <input type="text" className="form-input" name="narration" value={formData.narration} onChange={handleChange} />
              </div>
            </div>

            <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', color: 'var(--text-dark)' }}>Financial Details</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
              <div>
                <label className="form-label">Debit Amount</label>
                <input type="number" step="0.01" className="form-input" name="debit_amount" value={formData.debit_amount} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Credit Amount</label>
                <input type="number" step="0.01" className="form-input" name="credit_amount" value={formData.credit_amount} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Balance</label>
                <input type="number" step="0.01" className="form-input" name="balance" value={formData.balance} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Base Amount</label>
                <input type="number" step="0.01" className="form-input" name="base_price" value={formData.base_price} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">GST %</label>
                <input type="number" step="0.01" className="form-input" name="gst_percentage" value={formData.gst_percentage} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">GST Amount</label>
                <input type="number" step="0.01" className="form-input" name="gst_amount" value={formData.gst_amount} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Final Amount</label>
                <input type="number" step="0.01" className="form-input" name="final_amount" value={formData.final_amount} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Payment Mode</label>
                <input type="text" className="form-input" name="payment_mode" value={formData.payment_mode} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Reference Number</label>
                <input type="text" className="form-input" name="reference_number" value={formData.reference_number} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Status</label>
                <select className="form-input" name="status" value={formData.status} onChange={handleChange}>
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>
            </div>

            <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', color: 'var(--text-dark)' }}>Inventory Details</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Product Name</label>
                <input type="text" className="form-input" name="product_name" value={formData.product_name} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Category</label>
                <input type="text" className="form-input" name="category" value={formData.category} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Quantity</label>
                <input type="number" step="0.01" className="form-input" name="quantity" value={formData.quantity} onChange={handleChange} />
              </div>
              <div>
                <label className="form-label">Unit</label>
                <input type="text" className="form-input" name="unit" value={formData.unit} onChange={handleChange} />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary"><Save size={16} /> Update</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default EditTransactionModal;
