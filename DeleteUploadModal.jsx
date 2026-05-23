import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Trash2, AlertTriangle, FileText } from 'lucide-react';

const normalizeApiData = (res) => {
  if (Array.isArray(res.data)) return res.data;
  if (res.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

function DeleteUploadModal({ isOpen, onClose, refresh, addToast, currentUploadId, onUploadDeleted }) {
  const [uploads, setUploads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFileId, setSelectedFileId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchUploads();
    }
  }, [isOpen]);

  const fetchUploads = async () => {
    try {
      setLoading(true);
      const res = await axios.get('http://localhost:5000/api/uploads');
      setUploads(normalizeApiData(res));
    } catch (err) {
      console.error(err);
      addToast('error', 'Error', 'Failed to load uploaded files.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClick = () => {
    if (!selectedFileId) return;
    setShowConfirm(true);
  };

  const handleConfirmDelete = async () => {
    try {
      setIsDeleting(true);
      await axios.delete(`http://localhost:5000/api/uploads/${selectedFileId}`);
      addToast('success', 'File deleted successfully', 'Upload and associated transactions removed.');
      
      // Check if the deleted file was the currently selected one in the parent view
      if (currentUploadId === selectedFileId.toString()) {
        onUploadDeleted(true); // This should trigger setSelectedUploadId('all') in parent
      } else {
        onUploadDeleted(false); // Just clear filters
      }
      
      refresh(); // Refresh parent lists
      onClose(); // Close modal
    } catch (err) {
      console.error(err.response?.data || err.message);
      addToast('error', 'Deletion Failed', err.response?.data?.message || 'Failed to delete file.');
    } finally {
      setIsDeleting(false);
      setShowConfirm(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '600px', width: '100%' }}>
        <div className="modal-header">
          <h2>Select File to Delete</h2>
          <button className="btn-close" onClick={onClose} disabled={isDeleting}><X size={20} /></button>
        </div>
        
        <div className="modal-body">
          {loading ? (
             <div style={{ textAlign: 'center', padding: '2rem 0' }}>Loading files...</div>
          ) : uploads.length === 0 ? (
             <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)' }}>No uploaded files found.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '350px', overflowY: 'auto' }}>
              {uploads.map(u => (
                <label 
                  key={u.id} 
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '1rem', 
                    padding: '1rem', 
                    border: `1px solid ${selectedFileId === u.id ? 'var(--color-danger)' : 'var(--border-color)'}`,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    backgroundColor: selectedFileId === u.id ? 'var(--color-danger-glow)' : 'var(--bg-card)',
                    transition: 'all 0.2s'
                  }}
                >
                  <input 
                    type="radio" 
                    name="delete_upload_selection"
                    checked={selectedFileId === u.id}
                    onChange={() => setSelectedFileId(u.id)}
                    style={{ cursor: 'pointer' }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: '0.25rem', color: selectedFileId === u.id ? 'var(--color-danger)' : 'inherit' }}>
                      {u.file_name}
                    </div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.8, display: 'flex', gap: '1rem' }}>
                      <span><span style={{opacity:0.6}}>Uploaded:</span> {new Date(u.uploaded_at).toLocaleDateString()}</span>
                      <span><span style={{opacity:0.6}}>Rows:</span> {u.records_count}</span>
                      <span><span style={{opacity:0.6}}>Status:</span> {u.status}</span>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}

          {showConfirm && (
            <div style={{ marginTop: '1.5rem', padding: '1rem', backgroundColor: 'var(--color-danger-glow)', border: '1px solid var(--color-danger)', borderRadius: '8px' }}>
              <h4 style={{ color: 'var(--color-danger)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <AlertTriangle size={18} /> Are you sure you want to delete this file?
              </h4>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-main)', marginBottom: '0' }}>
                All transactions belonging to this file will also be deleted. <strong>This action cannot be undone.</strong>
              </p>
              
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button className="btn btn-secondary" onClick={() => setShowConfirm(false)} disabled={isDeleting}>Cancel</button>
                <button className="btn" style={{ backgroundColor: 'var(--color-danger)', color: 'white' }} onClick={handleConfirmDelete} disabled={isDeleting}>
                  {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                </button>
              </div>
            </div>
          )}
        </div>

        {!showConfirm && (
          <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginTop: '1rem' }}>
            <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button 
              className="btn" 
              style={{ 
                backgroundColor: 'var(--bg-main)', 
                color: 'var(--color-danger)', 
                border: '1px solid var(--color-danger)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
              onClick={handleDeleteClick}
              disabled={!selectedFileId || uploads.length === 0}
            >
              <Trash2 size={16} /> Delete Selected File
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default DeleteUploadModal;
