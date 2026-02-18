import React from 'react';
import { Layout, Button, Space, Typography, Badge, Dropdown, Alert } from 'antd';
import { UserOutlined, LogoutOutlined, SwapOutlined, SyncOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/app.store';
import type { MenuProps } from 'antd';

const { Header: AntHeader } = Layout;
const { Text } = Typography;

const Header: React.FC = () => {
  const navigate = useNavigate();
  const { companyName, fullName, licenseStatus, daysRemaining, isSyncing, logout, setCompany } = useAppStore();

  const userMenuItems: MenuProps['items'] = [
    { key: 'switch', icon: <SwapOutlined />, label: 'Switch Company', onClick: () => { setCompany(null); navigate('/companies'); } },
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined />, label: 'Logout', onClick: () => { logout(); navigate('/login'); } },
  ];

  const handleSync = async () => {
    const { userId, companyId } = useAppStore.getState();
    if (!userId || !companyId) return;
    useAppStore.getState().setSyncing(true);
    try {
      await window.api.fullSync(userId, companyId);
    } finally {
      useAppStore.getState().setSyncing(false);
    }
  };

  return (
    <AntHeader style={{ background: '#fff', padding: '0 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f0f0f0' }}>
      <Space>
        <Text strong style={{ fontSize: 16 }}>{companyName || 'No Company Selected'}</Text>
      </Space>

      <Space>
        {licenseStatus === 'trial' && daysRemaining <= 2 && (
          <Alert message={`Trial expires in ${daysRemaining} day(s)`} type="warning" banner style={{ padding: '2px 12px' }} />
        )}
        <Button icon={<SyncOutlined spin={isSyncing} />} onClick={handleSync} disabled={isSyncing}>
          {isSyncing ? 'Syncing...' : 'Sync'}
        </Button>
        <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
          <Button icon={<UserOutlined />}>{fullName || 'User'}</Button>
        </Dropdown>
      </Space>
    </AntHeader>
  );
};

export default Header;
