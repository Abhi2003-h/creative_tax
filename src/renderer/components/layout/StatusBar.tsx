import React from 'react';
import { Layout, Space, Typography, Tag } from 'antd';
import { useAppStore } from '../../store/app.store';

const { Footer } = Layout;
const { Text } = Typography;

const StatusBar: React.FC = () => {
  const { licenseStatus, daysRemaining, isSyncing, financialYearStart } = useAppStore();

  const fyLabel = financialYearStart
    ? `FY ${financialYearStart.substring(0, 4)}-${(parseInt(financialYearStart.substring(0, 4)) + 1).toString().slice(-2)}`
    : '';

  return (
    <Footer style={{ padding: '4px 16px', background: '#fafafa', borderTop: '1px solid #f0f0f0', display: 'flex', justifyContent: 'space-between' }}>
      <Space>
        <Text type="secondary" style={{ fontSize: 12 }}>Creative Tax Solution v1.0.0</Text>
        {fyLabel && <Tag color="blue" style={{ fontSize: 11 }}>{fyLabel}</Tag>}
      </Space>
      <Space>
        {isSyncing && <Tag color="processing">Syncing...</Tag>}
        {licenseStatus === 'trial' && <Tag color="warning">Trial: {daysRemaining} days left</Tag>}
        {licenseStatus === 'active' && <Tag color="success">Licensed</Tag>}
        {licenseStatus === 'expired' && <Tag color="error">Expired</Tag>}
      </Space>
    </Footer>
  );
};

export default StatusBar;
