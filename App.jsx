import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import UploadBills from './components/UploadBills';
import BillsRegister from './components/BillsRegister';
import Analytics from './components/Analytics';
import Trash from './components/Trash';
import { Menu, X, Bell } from 'lucide-react';
import './App.css';

function App() {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Toast helper
  const addToast = (type, title, message) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, type, title, message }]);
    
    // Automatically clear toast after 4 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const renderActiveTab = () => {
    switch (currentTab) {
      case 'dashboard':
        return <Dashboard setCurrentTab={setCurrentTab} addToast={addToast} />;
      case 'upload':
        return <UploadBills addToast={addToast} />;
      case 'bills':
        return <BillsRegister addToast={addToast} />;
      case 'analytics':
        return <Analytics addToast={addToast} />;
      case 'trash':
        return <Trash addToast={addToast} />;
      default:
        return <Dashboard setCurrentTab={setCurrentTab} addToast={addToast} />;
    }
  };

  return (
    <div className="app-container">
      {/* Mobile Top Navbar */}
      <div className="mobile-top-bar">
        <button 
          className="mobile-menu-btn" 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-label="Toggle Menu"
        >
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
        <span className="mobile-logo-text">BillFlow</span>
        <button className="mobile-notify-btn" aria-label="Notifications">
          <Bell size={20} />
        </button>
      </div>

      {/* Sidebar Component */}
      <Sidebar 
        currentTab={currentTab} 
        setCurrentTab={setCurrentTab} 
        isOpen={isMobileMenuOpen} 
        setIsOpen={setIsMobileMenuOpen} 
      />

      {/* Main Panel Viewport */}
      <main className="main-content">
        {renderActiveTab()}
      </main>

      {/* Toast Notification Mount */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            <div className="toast-content">
              <strong style={{ display: 'block', fontSize: '0.875rem', marginBottom: '0.125rem' }}>
                {toast.title}
              </strong>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                {toast.message}
              </span>
            </div>
            <button className="toast-close" onClick={() => removeToast(toast.id)}>
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
