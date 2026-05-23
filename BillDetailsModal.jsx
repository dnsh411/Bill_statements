import React from 'react';
import { X, Calendar, User, FileText, FileBadge } from 'lucide-react';

function BillDetailsModal({ isOpen, bill, onClose }) {
  if (!isOpen || !bill) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '800px' }}>
        <div className="modal-header">
          <h2>Invoice details: {bill.bill_number}</h2>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close Modal">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={{ padding: '1.75rem' }}>
          
          {/* Bill Metadata Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.5rem', marginBottom: '2rem', paddingBottom: '1.25rem', borderBottom: '1px solid var(--border-color)' }}>
            <div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.75rem' }}>
                <User size={16} className="icon-info" style={{ background: 'none', padding: 0 }} />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Vendor Details</span>
              </div>
              <strong style={{ fontSize: '1.125rem', display: 'block' }}>{bill.vendor_name}</strong>
              {bill.gst_number && (
                <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'block' }}>
                  GSTIN: {bill.gst_number}
                </span>
              )}
            </div>
            
            <div style={{ textAlign: 'right' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
                <Calendar size={16} className="icon-info" style={{ background: 'none', padding: 0 }} />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Invoice Dates</span>
              </div>
              <strong style={{ fontSize: '1rem', display: 'block' }}>Invoice Date: {bill.bill_date}</strong>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'block' }}>
                Logged: {new Date(bill.created_at || Date.now()).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Items Details Table */}
          <div style={{ marginBottom: '2rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#fff' }}>Bill Items</h3>
            <div className="table-container">
              <table className="custom-table" style={{ fontSize: '0.8125rem' }}>
                <thead>
                  <tr style={{ backgroundColor: 'rgba(255, 255, 255, 0.02)' }}>
                    <th>Product Name</th>
                    <th>Category</th>
                    <th style={{ textAlign: 'right' }}>Qty</th>
                    <th>Unit</th>
                    <th style={{ textAlign: 'right' }}>Base Rate</th>
                    <th style={{ textAlign: 'right' }}>GST %</th>
                    <th style={{ textAlign: 'right' }}>GST Amt</th>
                    <th style={{ textAlign: 'right' }}>Final Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.items && bill.items.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td style={{ fontWeight: 600 }}>{item.product_name}</td>
                      <td>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', padding: '0.15rem 0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)', backgroundColor: 'rgba(255, 255, 255, 0.01)' }}>
                          {item.category}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>{item.quantity}</td>
                      <td>{item.unit || 'pcs'}</td>
                      <td style={{ textAlign: 'right' }}>${(item.base_price || 0).toFixed(2)}</td>
                      <td style={{ textAlign: 'right' }}>{item.gst_percentage}%</td>
                      <td style={{ textAlign: 'right' }}>${(item.gst_amount || 0).toFixed(2)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>${(item.final_amount || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes and Totals Summary Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '2rem' }}>
            {/* Notes card */}
            <div className="card" style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.01)' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>
                Invoice Notes
              </span>
              <p style={{ fontSize: '0.8125rem', color: bill.notes ? 'var(--text-main)' : 'var(--text-dark)' }}>
                {bill.notes || 'No remarks provided.'}
              </p>
            </div>

            {/* Total details card */}
            <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', border: '1px solid var(--border-focus)', backgroundColor: 'var(--color-primary-glow)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Subtotal (Taxable):</span>
                <span>${(bill.total_base_price || 0).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Total GST Tax:</span>
                <span>${(bill.total_gst_amount || 0).toFixed(2)}</span>
              </div>
              <div style={{ height: '1px', borderBottom: '1px dotted var(--border-color)', margin: '0.25rem 0' }}></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1rem', fontWeight: 700 }}>
                <span>Grand Total:</span>
                <span style={{ color: 'var(--text-main)' }}>${(bill.total_final_amount || 0).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginTop: '0.5rem', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>Payment State:</span>
                <span className={`badge badge-${bill.payment_status.toLowerCase()}`} style={{ fontSize: '0.625rem', padding: '0.15rem 0.5rem' }}>
                  {bill.payment_status}
                </span>
              </div>
            </div>
          </div>

        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default BillDetailsModal;
