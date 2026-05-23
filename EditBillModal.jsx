import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import axios from 'axios';

function EditBillModal({ isOpen, bill, onClose, refresh, addToast }) {
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('Pending');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (bill) {
      setBillNumber(bill.bill_number || '');
      setBillDate(bill.bill_date || '');
      setVendorName(bill.vendor_name || '');
      setGstNumber(bill.gst_number || '');
      setPaymentStatus(bill.payment_status || 'Pending');
      setNotes(bill.notes || '');
    }
  }, [bill]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!billNumber.trim() || !vendorName.trim() || !billDate) {
      addToast('warning', 'Validation Error', 'Bill Number, Vendor Name and Date are required.');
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
        notes: notes.trim()
      };

      await axios.put(`http://localhost:5000/api/bills/${bill.id}`, payload);
      addToast('success', 'Bill Updated', 'Invoice attributes updated successfully.');
      refresh();
      onClose();
    } catch (err) {
      console.error(err);
      addToast('error', 'Update Failed', err.response?.data?.error || 'Could not update invoice details.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !bill) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h2>Edit Invoice Details</h2>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close Modal">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label className="form-label">Bill / Invoice Number*</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={billNumber} 
                  onChange={(e) => setBillNumber(e.target.value)} 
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
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label className="form-label">Vendor / Supplier Name*</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={vendorName} 
                  onChange={(e) => setVendorName(e.target.value)} 
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Vendor GST Number</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={gstNumber} 
                  onChange={(e) => setGstNumber(e.target.value)} 
                />
              </div>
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

            <div className="form-group">
              <label className="form-label">Notes / Remarks</label>
              <textarea 
                className="form-input" 
                rows="3" 
                value={notes} 
                onChange={(e) => setNotes(e.target.value)} 
              ></textarea>
            </div>

          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditBillModal;
