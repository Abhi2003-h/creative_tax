import React, { useState, useEffect } from 'react';
import { Card, Table, Typography, Button, message, Space, Statistic, Row, Col } from 'antd';
import { DollarOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useCompany } from '../../hooks/useCompany';

const { Title, Text } = Typography;

interface StockValuationItem {
  item_id: number;
  item_name: string;
  item_code: string;
  category: string;
  unit: string;
  quantity: number;
  avg_rate: number;
  total_value: number;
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

const StockValuation: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [data, setData] = useState<StockValuationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchStockValuation = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    setLoading(true);
    try {
      const result = await window.api.getStockValuation(userId, companyId);
      setData(result || []);
    } catch (error) {
      console.error('Error fetching stock valuation:', error);
      message.error('Failed to fetch stock valuation');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStockValuation();
  }, [userId, companyId]);

  const calculateTotals = () => {
    return data.reduce(
      (acc, item) => ({
        total_value: acc.total_value + item.total_value,
        total_items: acc.total_items + 1
      }),
      { total_value: 0, total_items: 0 }
    );
  };

  const totals = calculateTotals();

  // Group data by category for summary
  const categoryWiseSummary = data.reduce((acc, item) => {
    const category = item.category || 'Uncategorized';
    if (!acc[category]) {
      acc[category] = { count: 0, value: 0 };
    }
    acc[category].count += 1;
    acc[category].value += item.total_value;
    return acc;
  }, {} as Record<string, { count: number; value: number }>);

  const columns: ColumnsType<StockValuationItem> = [
    {
      title: 'Item Name',
      dataIndex: 'item_name',
      key: 'item_name',
      fixed: 'left',
      width: 200,
      render: (text: string) => <Text strong>{text}</Text>
    },
    {
      title: 'Item Code',
      dataIndex: 'item_code',
      key: 'item_code',
      width: 120
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      width: 150,
      filters: Array.from(new Set(data.map(item => item.category || 'Uncategorized'))).map(cat => ({
        text: cat,
        value: cat
      })),
      onFilter: (value, record) => (record.category || 'Uncategorized') === value
    },
    {
      title: 'Unit',
      dataIndex: 'unit',
      key: 'unit',
      width: 80,
      align: 'center'
    },
    {
      title: 'Quantity',
      dataIndex: 'quantity',
      key: 'quantity',
      align: 'right',
      width: 130,
      render: (value: number) => <Text>{formatQuantity(value)}</Text>
    },
    {
      title: 'Avg Rate',
      dataIndex: 'avg_rate',
      key: 'avg_rate',
      align: 'right',
      width: 130,
      render: (value: number) => formatIndianNumber(value)
    },
    {
      title: 'Total Value',
      dataIndex: 'total_value',
      key: 'total_value',
      align: 'right',
      width: 150,
      render: (value: number) => (
        <Text strong style={{ color: '#52c41a' }}>{formatIndianNumber(value)}</Text>
      ),
      sorter: (a, b) => a.total_value - b.total_value
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3}>Stock Valuation</Title>
            <Button type="primary" onClick={fetchStockValuation} loading={loading}>
              Refresh
            </Button>
          </div>

          <Row gutter={16}>
            <Col span={8}>
              <Card>
                <Statistic
                  title="Total Stock Value"
                  value={totals.total_value}
                  precision={2}
                  valueStyle={{ color: '#3f8600', fontSize: '28px' }}
                  prefix={<DollarOutlined />}
                  suffix="₹"
                  formatter={(value) => formatIndianNumber(Number(value))}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic
                  title="Total Items"
                  value={totals.total_items}
                  valueStyle={{ fontSize: '28px' }}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic
                  title="Average Item Value"
                  value={totals.total_items > 0 ? totals.total_value / totals.total_items : 0}
                  precision={2}
                  valueStyle={{ fontSize: '28px' }}
                  prefix="₹"
                  formatter={(value) => formatIndianNumber(Number(value))}
                />
              </Card>
            </Col>
          </Row>

          {Object.keys(categoryWiseSummary).length > 0 && (
            <Card title="Category-wise Summary" size="small">
              <Row gutter={[16, 16]}>
                {Object.entries(categoryWiseSummary).map(([category, summary]) => (
                  <Col span={8} key={category}>
                    <Card size="small" style={{ backgroundColor: '#fafafa' }}>
                      <Space direction="vertical" size={0} style={{ width: '100%' }}>
                        <Text strong>{category}</Text>
                        <Text type="secondary">{summary.count} items</Text>
                        <Text strong style={{ color: '#52c41a', fontSize: '16px' }}>
                          ₹ {formatIndianNumber(summary.value)}
                        </Text>
                      </Space>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Card>
          )}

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
            summary={() => (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ fontWeight: 'bold', backgroundColor: '#fafafa' }}>
                  <Table.Summary.Cell index={0} colSpan={6}>
                    <Text strong style={{ fontSize: '16px' }}>Total Stock Valuation</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <Text strong style={{ fontSize: '18px', color: '#52c41a' }}>
                      ₹ {formatIndianNumber(totals.total_value)}
                    </Text>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            )}
          />
        </Space>
      </Card>
    </div>
  );
};

export default StockValuation;
