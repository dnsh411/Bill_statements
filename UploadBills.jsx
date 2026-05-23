import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, RefreshCw, Trash2 } from 'lucide-react';

const normalizeApiData = (res) => {
  if (Array.isArray(res.data)) return res.data;
  if (res.data && Array.isArray(res.data.data)) return res.data.data;
  return [];
};

function UploadBills({ addToast }) {
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  
  const [uploadHistory, setUploadHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fileInputRef = useRef(null);

  const fetchUploadHistory = async () => {
    try {
      setLoadingHistory(true);
      const res = await axios.get('http://localhost:5000/api/uploads?all=true');
      setUploadHistory(normalizeApiData(res));
    } catch (err) {
      console.error(err);
      addToast('error', 'Error', 'Failed to fetch upload history.');
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchUploadHistory();
  }, []);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFile = e.dataTransfer.files[0];
      validateAndSetFile(droppedFile);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (selectedFile) => {
    const validTypes = [
      'text/csv', 
      'application/vnd.ms-excel', 
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    
    if (validTypes.includes(selectedFile.type) || selectedFile.name.endsWith('.csv') || selectedFile.name.endsWith('.xlsx')) {
      setFile(selectedFile);
      setUploadResult(null);
    } else {
      addToast('error', 'Invalid File', 'Please upload a CSV or Excel file.');
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setIsUploading(true);
    setUploadResult(null);

    try {
      const res = await axios.post('http://localhost:5000/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      setUploadResult({
        success: true,
        message: `Successfully processed ${res.data.total_rows || 0} rows.`
      });
      addToast('success', 'Upload Complete', 'File processed and database updated.');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchUploadHistory();
    } catch (err) {
      console.error(err);
      setUploadResult({
        success: false,
        message: err.response?.data?.error || 'An error occurred during file upload.'
      });
      addToast('error', 'Upload Failed', err.response?.data?.error || 'Failed to upload file.');
      fetchUploadHistory(); // It logs failures too
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteHistory = async (id) => {
    if (!window.confirm('Delete this upload log? Warning: All transactions belonging to this file will also be permanently deleted. This action cannot be undone.')) return;
    try {
      await axios.delete(`http://localhost:5000/api/uploads/${id}`);
      addToast('success', 'File deleted successfully', 'Upload file and related transactions deleted.');
      fetchUploadHistory();
    } catch (err) {
      console.error(err.response?.data || err.message);
      addToast('error', 'Error', err.response?.data?.message || 'Failed to delete file.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Upload Transactions & Bills</h1>
          <p>Upload your CSV or Excel statements to automatically update the ledger and inventory.</p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: '800px', margin: '0 auto', padding: '2rem' }}>
        <div 
          className={`upload-zone ${isDragging ? 'drag-active' : ''} ${file ? 'has-file' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv, .xls, .xlsx"
            style={{ display: 'none' }}
          />
          
          {file ? (
            <div className="file-info">
              <FileSpreadsheet size={48} color="var(--primary-color)" />
              <div className="file-name">{file.name}</div>
              <div className="file-size">{(file.size / 1024).toFixed(2)} KB</div>
              <button 
                className="btn btn-secondary" 
                style={{ marginTop: '1rem' }}
                onClick={(e) => {
                  e.stopPropagation();
                  setFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
              >
                Change File
              </button>
            </div>
          ) : (
            <div className="upload-prompt">
              <Upload size={48} color="var(--text-light)" style={{ marginBottom: '1rem' }} />
              <h3>Drag & Drop your file here</h3>
              <p>or click to browse from your computer</p>
              <div style={{ marginTop: '1rem', fontSize: '0.875rem', color: 'var(--text-light)' }}>
                Supported formats: .CSV, .XLSX, .XLS
              </div>
            </div>
          )}
        </div>

        {uploadResult && (
          <div className={`alert alert-${uploadResult.success ? 'success' : 'danger'}`} style={{ marginTop: '1.5rem' }}>
            {uploadResult.success ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
            <span style={{ marginLeft: '0.5rem' }}>{uploadResult.message}</span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '2rem' }}>
          <button 
            className="btn btn-primary" 
            style={{ padding: '0.75rem 2rem', fontSize: '1.1rem' }}
            disabled={!file || isUploading}
            onClick={handleUpload}
          >
            {isUploading ? 'Processing File...' : 'Upload & Process'}
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: '2rem', padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h3>Upload History</h3>
          <button className="btn btn-secondary" onClick={fetchUploadHistory}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
        
        {loadingHistory ? (
          <div className="loading-spinner"></div>
        ) : uploadHistory.length === 0 ? (
          <p style={{ color: 'var(--text-light)' }}>No upload history available.</p>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>File Name</th>
                  <th>Size</th>
                  <th>Records</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {uploadHistory.map(log => (
                  <tr key={log.id}>
                    <td>{new Date(log.uploaded_at).toLocaleString()}</td>
                    <td>{log.file_name}</td>
                    <td>{(log.file_size / 1024).toFixed(2)} KB</td>
                    <td>{log.total_rows}</td>
                    <td>
                      <span className={`badge badge-${(log.status || '').toLowerCase() === 'success' ? 'paid' : 'danger'}`}>
                        {log.status}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-secondary" onClick={() => handleDeleteHistory(log.id)} style={{ padding: '0.3rem', color: 'var(--color-danger)' }} title="Delete Log">
                        <Trash2 size={14} />
                      </button>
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

export default UploadBills;
