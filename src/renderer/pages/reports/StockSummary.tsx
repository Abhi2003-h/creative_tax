import React, { useState, useEffect } from 'react';
import { Card, Table, Typography, Button, message, Space, Tag } from 'antd';
import { WarningOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useCompany } from '../../hooks/useCompany';

const { Title, Text } = Typography;

interface StockSummaryItem {
  item_id: number;
  item_name: string;
  item_code: string;
  hsn_code: string;
  unit: string;
  current_stock: number;
  current_value: number;
  avg_rate: number;
  reorder_level?: number;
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

const formatQuantity = (num: number): string => {
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

const StockSummary: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [data, setData] = useState<StockSummaryItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchStockSummary = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    setLoading(true);
    try {
      const result = await window.api.getStockSummary(userId, companyId);
      setData(result || []);
    } catch (error) {
      console.error('Error fetching stock summary:', error);
      message.error('Failed to fetch stock summary');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStockSummary();
  }, [userId, companyId]);

  const calculateTotals = () => {
    return data.reduce(
      (acc, item) => ({
        current_value: acc.current_value + item.current_value
      }),
      { current_value: 0 }
    );
  };

  const totals = calculateTotals();
  const lowStockCount = data.filter(item =>
    item.reorder_level && item.current_stock < item.reorder_level
  ).length;

  const columns: ColumnsType<StockSummaryItem> = [
    {
      title: 'Item Name',
      dataIndex: 'item_name',
      key: 'item_name',
      fixed: 'left',
      width: 200,
      render: (text: string, record: StockSummaryItem) => (
        <Space direction="vertical" size={0}>
          <Text strong>{text}</Text>
          {record.reorder_level && record.current_stock < record.reorder_level && (
            <Tag color="red" icon={<WarningOutlined />}>Low Stock</Tag>
          )}
        </Space>
      )
    },
    {
      title: 'Item Code',
      dataIndex: 'item_code',
      key: 'item_code',
      width: 120
    },
    {
      title: 'HSN Code',
      dataIndex: 'hsn_code',
      key: 'hsn_code',
      width: 120
    },
    {
      title: 'Unit',
      dataIndex: 'unit',
      key: 'unit',
      width: 80,
      align: 'center'
    },
    {
      title: 'Current Stock',
      dataIndex: 'current_stock',
      key: 'current_stock',
      align: 'right',
      width: 130,
      render: (value: number, record: StockSummaryItem) => (
        <Text
          strong
          style={{
            color: record.reorder_level && value < record.reorder_level ? '#ff4d4f' : 'inherit'
          }}
        >
          {formatQuantity(value)}
        </Text>
      )
    },
    {
      title: 'Avg Rate',
      dataIndex: 'avg_rate',
      key: 'avg_rate',
      align: 'right',
      width: 120,
      render: (value: number) => formatIndianNumber(value)
    },
    {
      title: 'Current Value',
      dataIndex: 'current_value',
      key: 'current_value',
      align: 'right',
      width: 150,
      render: (value: number) => (
        <Text strong>{formatIndianNumber(value)}</Text>
      )
    },
    {
      title: 'Reorder Level',
      dataIndex: 'reorder_level',
      key: 'reorder_level',
      align: 'right',
      width: 120,
      render: (value: number) => value ? formatQuantity(value) : '-'
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3}>Stock Summary</Title>
            <Button type="primary" onClick={fetchStockSummary} loading={loading}>
              Refresh
            </Button>
          </div>

          <Space size="large">
            <Card size="small">
              <Text type="secondary">Total Items</Text>
              <Title level={4} style={{ margin: 0 }}>{data.length}</Title>
            </Card>
            <Card size="small">
              <Text type="secondary">Total Stock Value</Text>
              <Title level={4} style={{ margin: 0, color: '#52c41a' }}>
                ₹ {formatIndianNumber(totals.current_value)}
              </Title>
            </Card>
            {lowStockCount > 0 && (
              <Card size="small" style={{ backgroundColor: '#fff1f0' }}>
                <Text type="danger">Low Stock Items</Text>
                <Title level={4} style={{ margin: 0, color: '#ff4d4f' }}>
                  {lowStockCount}
                </Title>
              </Card>
            )}
          </Space>

          <Table
            columns={columns}
            dataSource={data}
            rowKey="item_id"
            loading={loading}
            pagination={{
              pageSize: 50,
              showSizeChanger: true,
              showTotal: (total) => `Total ${total} items`
            }}
            scroll={{ x: 1200, y: 600 }}
            bordered
            rowClassName={(record) =>
              record.reorder_level && record.current_stock < record.reorder_level
                ? 'low-stock-row'
                : ''
            }
            summary={() => (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ fontWeight: 'bold', backgroundColor: '#fafafa' }}>
                  <Table.Summary.Cell index={0} colSpan={6}>
                    <Text strong>Total Stock Value</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <Text strong style={{ fontSize: '16px', color: '#52c41a' }}>
                      ₹ {formatIndianNumber(totals.current_value)}
                    </Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} />
                </Table.Summary.Row>
              </Table.Summary>
            )}
          />
        </Space>
      </Card>
      <style>{`
        .low-stock-row {
          background-color: #fff1f0;
        }
        .low-stock-row:hover > td {
          background-color: #ffccc7 !important;
        }
      `}</style>
    </div>
  );
};

export default StockSummary;
