import React, { useState, useEffect } from 'react';
import { Card, Table, Typography, Button, message, Space, Tabs, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useCompany } from '../../hooks/useCompany';

const { Title, Text } = Typography;

interface OutstandingItem {
  party_ledger_id: string;
  party_name: string;
  bill_name: string;
  bill_date: string;
  billed: number;
  received?: number;
  paid?: number;
  outstanding: number;
  age_days: number;
}

const formatIndianNumber = (num: number): string => {
  if (num === 0) return '0.00';
  const absNum = Math.abs(num);
  const formatted = absNum.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return num < 0 ? `(${formatted})` : formatted;
};

const getAgeColor = (days: number): string => {
  if (days > 90) return 'red';
  if (days > 60) return 'orange';
  if (days > 30) return 'yellow';
  return 'green';
};

const getAgeTag = (days: number) => {
  const color = getAgeColor(days);
  let text = '';
  if (days > 90) text = 'Overdue >90 days';
  else if (days > 60) text = 'Overdue >60 days';
  else if (days > 30) text = 'Overdue >30 days';
  else text = `${days} days`;

  return <Tag color={color}>{text}</Tag>;
};

const Outstanding: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [receivables, setReceivables] = useState<OutstandingItem[]>([]);
  const [payables, setPayables] = useState<OutstandingItem[]>([]);
  const [loadingReceivables, setLoadingReceivables] = useState(false);
  const [loadingPayables, setLoadingPayables] = useState(false);
  const [activeTab, setActiveTab] = useState('receivables');

  const fetchReceivables = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    setLoadingReceivables(true);
    try {
      const result = await window.api.getReceivables(userId, companyId);
      setReceivables(result || []);
    } catch (error) {
      console.error('Error fetching receivables:', error);
      message.error('Failed to fetch receivables');
    } finally {
      setLoadingReceivables(false);
    }
  };

  const fetchPayables = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    setLoadingPayables(true);
    try {
      const result = await window.api.getPayables(userId, companyId);
      setPayables(result || []);
    } catch (error) {
      console.error('Error fetching payables:', error);
      message.error('Failed to fetch payables');
    } finally {
      setLoadingPayables(false);
    }
  };

  useEffect(() => {
    fetchReceivables();
    fetchPayables();
  }, [userId, companyId]);

  const calculateTotals = (data: OutstandingItem[], isReceivable: boolean) => {
    return data.reduce(
      (acc, item) => ({
        billed: acc.billed + (item.billed || 0),
        received_paid: acc.received_paid + (isReceivable ? (item.received || 0) : (item.paid || 0)),
        outstanding: acc.outstanding + (item.outstanding || 0)
      }),
      { billed: 0, received_paid: 0, outstanding: 0 }
    );
  };

  const receivablesTotals = calculateTotals(receivables, true);
  const payablesTotals = calculateTotals(payables, false);

  const createColumns = (isReceivable: boolean): ColumnsType<OutstandingItem> => [
    {
      title: 'Party Name',
      dataIndex: 'party_name',
      key: 'party_name',
      fixed: 'left',
      width: 200,
      render: (text: string) => <Text strong>{text}</Text>
    },
    {
      title: 'Bill Name',
      dataIndex: 'bill_name',
      key: 'bill_name',
      width: 150
    },
    {
      title: 'Bill Date',
      dataIndex: 'bill_date',
      key: 'bill_date',
      width: 120,
      render: (date: string) => dayjs(date).format('DD-MM-YYYY'),
      sorter: (a, b) => dayjs(a.bill_date).unix() - dayjs(b.bill_date).unix()
    },
    {
      title: 'Billed Amount',
      dataIndex: 'billed',
      key: 'billed',
      align: 'right',
      width: 150,
      render: (value: number) => formatIndianNumber(value)
    },
    {
      title: isReceivable ? 'Received' : 'Paid',
      dataIndex: 'received_paid',
      key: 'received_paid',
      align: 'right',
      width: 150,
      render: (value: number) => formatIndianNumber(value)
    },
    {
      title: 'Outstanding',
      dataIndex: 'outstanding',
      key: 'outstanding',
      align: 'right',
      width: 150,
      render: (value: number, record: OutstandingItem) => (
        <Text
          strong
          style={{
            color: record.age_days > 90 ? '#ff4d4f' :
                   record.age_days > 60 ? '#fa8c16' :
                   record.age_days > 30 ? '#fadb14' : '#52c41a',
            fontSize: '14px'
          }}
        >
          {formatIndianNumber(value)}
        </Text>
      ),
      sorter: (a, b) => a.outstanding - b.outstanding
    },
    {
      title: 'Age',
      dataIndex: 'age_days',
      key: 'age_days',
      align: 'center',
      width: 150,
      render: (days: number) => getAgeTag(days),
      sorter: (a, b) => a.age_days - b.age_days,
      defaultSortOrder: 'descend'
    }
  ];

  const renderTable = (
    data: OutstandingItem[],
    loading: boolean,
    totals: { billed: number; received_paid: number; outstanding: number },
    isReceivable: boolean
  ) => (
    <Table
      columns={createColumns(isReceivable)}
      dataSource={data}
      rowKey="id"
      loading={loading}
      pagination={{
        pageSize: 50,
        showSizeChanger: true,
        showTotal: (total) => `Total ${total} bills`
      }}
      scroll={{ x: 1200, y: 600 }}
      bordered
      rowClassName={(record) => {
        if (record.age_days > 90) return 'overdue-90';
        if (record.age_days > 60) return 'overdue-60';
        if (record.age_days > 30) return 'overdue-30';
        return '';
      }}
      summary={() => (
        <Table.Summary fixed>
          <Table.Summary.Row style={{ fontWeight: 'bold', backgroundColor: '#fafafa' }}>
            <Table.Summary.Cell index={0} colSpan={3}>
              <Text strong style={{ fontSize: '15px' }}>Total</Text>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={1} align="right">
              <Text strong>{formatIndianNumber(totals.billed)}</Text>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={2} align="right">
              <Text strong>{formatIndianNumber(totals.received_paid)}</Text>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={3} align="right">
              <Text strong style={{ fontSize: '16px', color: '#ff4d4f' }}>
                ₹ {formatIndianNumber(totals.outstanding)}
              </Text>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={4} />
          </Table.Summary.Row>
        </Table.Summary>
      )}
    />
  );

  const agingSummary = (data: OutstandingItem[]) => {
    const aging = {
      current: data.filter(item => item.age_days <= 30).reduce((sum, item) => sum + item.outstanding, 0),
      days30_60: data.filter(item => item.age_days > 30 && item.age_days <= 60).reduce((sum, item) => sum + item.outstanding, 0),
      days60_90: data.filter(item => item.age_days > 60 && item.age_days <= 90).reduce((sum, item) => sum + item.outstanding, 0),
      days90plus: data.filter(item => item.age_days > 90).reduce((sum, item) => sum + item.outstanding, 0)
    };

    return (
      <Space size="large" style={{ marginBottom: '16px' }}>
        <Card size="small">
          <Text type="secondary">0-30 Days</Text>
          <Title level={5} style={{ margin: 0, color: '#52c41a' }}>
            ₹ {formatIndianNumber(aging.current)}
          </Title>
        </Card>
        <Card size="small" style={{ backgroundColor: '#fffbe6' }}>
          <Text type="secondary">31-60 Days</Text>
          <Title level={5} style={{ margin: 0, color: '#fadb14' }}>
            ₹ {formatIndianNumber(aging.days30_60)}
          </Title>
        </Card>
        <Card size="small" style={{ backgroundColor: '#fff7e6' }}>
          <Text type="secondary">61-90 Days</Text>
          <Title level={5} style={{ margin: 0, color: '#fa8c16' }}>
            ₹ {formatIndianNumber(aging.days60_90)}
          </Title>
        </Card>
        <Card size="small" style={{ backgroundColor: '#fff1f0' }}>
          <Text type="danger">90+ Days</Text>
          <Title level={5} style={{ margin: 0, color: '#ff4d4f' }}>
            ₹ {formatIndianNumber(aging.days90plus)}
          </Title>
        </Card>
      </Space>
    );
  };

  const tabItems = [
    {
      key: 'receivables',
      label: (
        <span>
          Receivables
          {receivables.length > 0 && (
            <Tag color="green" style={{ marginLeft: '8px' }}>
              ₹ {formatIndianNumber(receivablesTotals.outstanding)}
            </Tag>
          )}
        </span>
      ),
      children: (
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          {agingSummary(receivables)}
          {renderTable(receivables, loadingReceivables, receivablesTotals, true)}
        </Space>
      )
    },
    {
      key: 'payables',
      label: (
        <span>
          Payables
          {payables.length > 0 && (
            <Tag color="red" style={{ marginLeft: '8px' }}>
              ₹ {formatIndianNumber(payablesTotals.outstanding)}
            </Tag>
          )}
        </span>
      ),
      children: (
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          {agingSummary(payables)}
          {renderTable(payables, loadingPayables, payablesTotals, false)}
        </Space>
      )
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3}>Outstanding Report</Title>
            <Space>
              <Button
                type="primary"
                onClick={activeTab === 'receivables' ? fetchReceivables : fetchPayables}
                loading={activeTab === 'receivables' ? loadingReceivables : loadingPayables}
              >
                Refresh
              </Button>
            </Space>
          </div>

          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={tabItems}
          />
        </Space>
      </Card>
      <style>{`
        .overdue-30 {
          background-color: #fffbe6;
        }
        .overdue-60 {
          background-color: #fff7e6;
        }
        .overdue-90 {
          background-color: #fff1f0;
        }
        .overdue-30:hover > td,
        .overdue-60:hover > td,
        .overdue-90:hover > td {
          background-color: inherit !important;
          filter: brightness(0.95);
        }
      `}</style>
    </div>
  );
};

export default Outstanding;
