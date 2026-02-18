import React, { useEffect, useState } from 'react';
import { Card, Row, Col, Typography, Statistic, Table, Tag, Spin, message, Empty } from 'antd';
import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  DollarOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { useAppStore } from '../store/app.store';

const { Title, Text } = Typography;

interface DashboardMetrics {
  totalReceivables: number;
  totalPayables: number;
  recentVouchers: any[];
}

const Dashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalReceivables: 0,
    totalPayables: 0,
    recentVouchers: [],
  });
  const companyId = useAppStore((state: any) => state.companyId);
  const userId = useAppStore((state: any) => state.userId);

  useEffect(() => {
    loadDashboardData();
  }, [companyId]);

  const loadDashboardData = async () => {
    if (!companyId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Load dashboard metrics from various report APIs
      const [receivablesArr, payablesArr, vouchers] = await Promise.all([
        window.api.getReceivables(userId, companyId).catch(() => []),
        window.api.getPayables(userId, companyId).catch(() => []),
        window.api.getVouchers(userId, companyId).catch(() => []),
      ]);

      // Sum outstanding amounts from receivables/payables arrays
      const totalReceivables = (receivablesArr || []).reduce((sum: number, r: any) => sum + (r.outstanding || 0), 0);
      const totalPayables = (payablesArr || []).reduce((sum: number, p: any) => sum + (p.outstanding || 0), 0);

      // Take the most recent 10 vouchers
      const recentVouchers = (vouchers || []).slice(0, 10);

      setMetrics({
        totalReceivables,
        totalPayables,
        recentVouchers,
      });
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      message.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const voucherColumns = [
    {
      title: 'Date',
      dataIndex: 'voucher_date',
      key: 'voucher_date',
      render: (date: string) => date ? new Date(date).toLocaleDateString('en-IN') : '-'
    },
    {
      title: 'Voucher No',
      dataIndex: 'voucher_number',
      key: 'voucher_number'
    },
    {
      title: 'Type',
      dataIndex: 'type_name',
      key: 'type_name',
      render: (type: string) => (
        <Tag color={
          type === 'Sales' ? 'green' :
          type === 'Purchase' ? 'orange' :
          type === 'Payment' ? 'red' :
          type === 'Receipt' ? 'blue' :
          'default'
        }>
          {type}
        </Tag>
      )
    },
    {
      title: 'Party',
      dataIndex: 'party_name',
      key: 'party_name'
    },
    {
      title: 'Amount',
      dataIndex: 'total_amount',
      key: 'total_amount',
      align: 'right' as const,
      render: (amount: number) => amount ? `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₹0.00'
    }
  ];

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  if (!companyId) {
    return (
      <div style={{ padding: 24 }}>
        <Empty
          description="No company selected. Please select a company from the company list."
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh'
      }}>
        <Spin size="large" tip="Loading dashboard..." />
      </div>
    );
  }

  return (
    <div style={{ padding: 24, background: '#f0f2f5', minHeight: '100vh' }}>
      <Title level={2} style={{ marginBottom: 24 }}>
        Dashboard
      </Title>

      {/* Key Metrics */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={8}>
          <Card>
            <Statistic
              title="Total Receivables"
              value={metrics.totalReceivables}
              precision={2}
              valueStyle={{ color: '#3f8600' }}
              prefix={<ArrowUpOutlined />}
              suffix="₹"
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={8}>
          <Card>
            <Statistic
              title="Total Payables"
              value={metrics.totalPayables}
              precision={2}
              valueStyle={{ color: '#cf1322' }}
              prefix={<ArrowDownOutlined />}
              suffix="₹"
            />
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={8}>
          <Card>
            <Statistic
              title="Net Position"
              value={metrics.totalReceivables - metrics.totalPayables}
              precision={2}
              valueStyle={{
                color: (metrics.totalReceivables - metrics.totalPayables) >= 0 ? '#3f8600' : '#cf1322'
              }}
              prefix={<DollarOutlined />}
              suffix="₹"
            />
          </Card>
        </Col>
      </Row>

      {/* Recent Vouchers */}
      <Row gutter={[16, 16]}>
        <Col xs={24}>
          <Card
            title={
              <span>
                <FileTextOutlined style={{ marginRight: 8 }} />
                Recent Vouchers
              </span>
            }
          >
            {metrics.recentVouchers.length > 0 ? (
              <Table
                columns={voucherColumns}
                dataSource={metrics.recentVouchers}
                rowKey="id"
                pagination={{ pageSize: 10 }}
              />
            ) : (
              <Empty description="No recent vouchers found" />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
