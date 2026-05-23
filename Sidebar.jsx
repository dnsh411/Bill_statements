import React from 'react';
import { 
  LayoutDashboard, 
  UploadCloud, 
  FileText, 
  Boxes, 
  LineChart, 
  Trash2,
  Receipt
} from 'lucide-react';

function Sidebar({ currentTab, setCurrentTab, isOpen, setIsOpen }) {
  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard },
    { id: 'upload', name: 'Upload Bills', icon: UploadCloud },
    { id: 'bills', name: 'Bills Register', icon: FileText },
    { id: 'analytics', name: 'Analytics', icon: LineChart },
    { id: 'trash', name: 'Trash Bin', icon: Trash2 }
  ];

  const handleItemClick = (id) => {
    setCurrentTab(id);
    setIsOpen(false); // Close sidebar on mobile after clicking
  };

  return (
    <div className={`sidebar ${isOpen ? 'open' : ''}`}>
      <div className="sidebar-logo">
        <Receipt className="sidebar-logo-icon" size={28} />
        <span>BillFlow</span>
      </div>

      <nav className="sidebar-menu">
        {menuItems.map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`sidebar-item ${currentTab === item.id ? 'active' : ''}`}
              onClick={() => handleItemClick(item.id)}
            >
              <Icon size={20} />
              <span>{item.name}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <p>BillFlow Admin v1.0.0</p>
        <p style={{ marginTop: '4px', opacity: 0.6 }}>© 2026 Enterprise Inc.</p>
      </div>
    </div>
  );
}

export default Sidebar;
