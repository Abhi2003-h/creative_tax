import React from 'react';
import { Layout, Menu } from 'antd';
import {
  DashboardOutlined, BookOutlined, ShoppingCartOutlined, DollarOutlined,
  BarChartOutlined, FileTextOutlined, BankOutlined, SettingOutlined,
  AppstoreOutlined, UnorderedListOutlined, SwapOutlined, FileSearchOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import type { MenuProps } from 'antd';

const { Sider } = Layout;

type MenuItem = Required<MenuProps>['items'][number];

const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = React.useState(false);

  const items: MenuItem[] = [
    { key: '/app', icon: <DashboardOutlined />, label: 'Dashboard' },
    {
      key: 'masters', icon: <BookOutlined />, label: 'Masters',
      children: [
        { key: '/app/ledgers', label: 'Ledgers' },
        { key: '/app/account-groups', label: 'Account Groups' },
        { key: '/app/items', label: 'Items' },
        { key: '/app/item-groups', label: 'Item Groups' },
        { key: '/app/units', label: 'Units' },
      ],
    },
    {
      key: 'vouchers', icon: <ShoppingCartOutlined />, label: 'Vouchers',
      children: [
        { key: '/app/sales', label: 'Sales (F8)' },
        { key: '/app/purchase', label: 'Purchase (F9)' },
        { key: '/app/payment', label: 'Payment (F5)' },
        { key: '/app/receipt', label: 'Receipt (F6)' },
        { key: '/app/contra', label: 'Contra (F4)' },
        { key: '/app/journal', label: 'Journal (F7)' },
        { key: '/app/debit-note', label: 'Debit Note' },
        { key: '/app/credit-note', label: 'Credit Note' },
        { key: '/app/daybook', label: 'Day Book (Ctrl+A)' },
      ],
    },
    {
      key: 'reports', icon: <BarChartOutlined />, label: 'Reports',
      children: [
        { key: '/app/trial-balance', label: 'Trial Balance' },
        { key: '/app/profit-loss', label: 'Profit & Loss' },
        { key: '/app/balance-sheet', label: 'Balance Sheet' },
        { key: '/app/cash-flow', label: 'Cash Flow' },
        { key: '/app/ledger-report', label: 'Ledger Report' },
        { key: '/app/outstanding', label: 'Outstanding' },
      ],
    },
    {
      key: 'inventory', icon: <AppstoreOutlined />, label: 'Inventory',
      children: [
        { key: '/app/stock-summary', label: 'Stock Summary' },
        { key: '/app/stock-ledger', label: 'Stock Ledger' },
        { key: '/app/stock-valuation', label: 'Stock Valuation' },
      ],
    },
    {
      key: 'gst', icon: <FileTextOutlined />, label: 'GST',
      children: [
        { key: '/app/gstr1', label: 'GSTR-1' },
        { key: '/app/gstr3b', label: 'GSTR-3B' },
        { key: '/app/gst-reconciliation', label: 'Reconciliation' },
        { key: '/app/hsn-summary', label: 'HSN Summary' },
        { key: '/app/e-invoice', label: 'E-Invoice' },
        { key: '/app/e-way-bill', label: 'E-Way Bill' },
      ],
    },
    {
      key: 'banking', icon: <BankOutlined />, label: 'Banking',
      children: [
        { key: '/app/bank-reconciliation', label: 'Bank Reconciliation' },
        { key: '/app/statement-import', label: 'Statement Import' },
      ],
    },
    {
      key: 'settings', icon: <SettingOutlined />, label: 'Settings',
      children: [
        { key: '/app/company-settings', label: 'Company Settings' },
        { key: '/app/backup-restore', label: 'Backup & Restore' },
        { key: '/app/sync-settings', label: 'Sync Settings' },
        { key: '/app/busy-migration', label: 'Busy Migration' },
      ],
    },
  ];

  const onClick: MenuProps['onClick'] = (e) => {
    // Only navigate for actual route paths, not parent menu keys like "masters", "vouchers"
    if (e.key.startsWith('/')) {
      navigate(e.key);
    }
  };

  return (
    <Sider
      collapsible
      collapsed={collapsed}
      onCollapse={setCollapsed}
      width={220}
      style={{ background: '#001529' }}
    >
      <div style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold', fontSize: collapsed ? 14 : 16 }}>
        {collapsed ? 'CTS' : 'Creative Tax'}
      </div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[location.pathname]}
        defaultOpenKeys={['vouchers', 'reports']}
        items={items}
        onClick={onClick}
      />
    </Sider>
  );
};

export default Sidebar;
