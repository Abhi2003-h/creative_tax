import React, { useState, useEffect } from 'react';
import { Card, DatePicker, Space, Typography, Button, message, Row, Col, Divider } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useCompany } from '../../hooks/useCompany';

const { Title, Text } = Typography;

interface BSItem {
  ledgerName: string;
  amount: number;
  subItems?: BSItem[];
}

interface BalanceSheetData {
  liabilities: {
    capitalAccount: BSItem[];
    currentLiabilities: BSItem[];
    loans: BSItem[];
    netProfit: number;
  };
  assets: {
    fixedAssets: BSItem[];
    currentAssets: BSItem[];
    investments: BSItem[];
    closingStock: number;
  };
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

const BalanceSheet: React.FC = () => {
  const { userId, companyId, financialYearStart } = useCompany();
  const [data, setData] = useState<BalanceSheetData | null>(null);
  const [loading, setLoading] = useState(false);
  const [asOfDate, setAsOfDate] = useState<Dayjs>(dayjs());

  const fetchBalanceSheet = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    setLoading(true);
    try {
      const date = asOfDate.format('YYYY-MM-DD');

      const result = await window.api.getBalanceSheet(userId, companyId, date);
      setData(result);
    } catch (error) {
      console.error('Error fetching Balance Sheet:', error);
      message.error('Failed to fetch Balance Sheet');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBalanceSheet();
  }, [userId, companyId]);

  const renderAmount = (amount: number) => (
    <Text strong style={{ fontSize: '14px' }}>
      {formatIndianNumber(amount)}
    </Text>
  );

  const renderItems = (items: BSItem[], indent = 0) => {
    return items.map((item, index) => (
      <div key={index}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', paddingLeft: `${indent * 16}px` }}>
          <Text style={{ fontWeight: indent === 0 ? 'bold' : 'normal' }}>{item.ledgerName}</Text>
          <Text>{formatIndianNumber(item.amount)}</Text>
        </div>
        {item.subItems && item.subItems.length > 0 && renderItems(item.subItems, indent + 1)}
      </div>
    ));
  };

  const calculateTotal = (items: BSItem[]): number => {
    return items.reduce((sum, item) => sum + item.amount, 0);
  };

  if (!data) {
    return (
      <div style={{ padding: '24px' }}>
        <Card loading={loading}>
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Title level={3}>Balance Sheet</Title>
              <Space>
                <DatePicker
                  value={asOfDate}
                  onChange={(date) => {
                    if (date) {
                      setAsOfDate(date);
                    }
                  }}
                  format="DD-MM-YYYY"
                />
                <Button type="primary" onClick={fetchBalanceSheet} loading={loading}>
                  Generate Report
                </Button>
              </Space>
            </div>
          </Space>
        </Card>
      </div>
    );
  }

  const totalLiabilities =
    calculateTotal(data.liabilities.capitalAccount) +
    calculateTotal(data.liabilities.currentLiabilities) +
    calculateTotal(data.liabilities.loans) +
    data.liabilities.netProfit;

  const totalAssets =
    calculateTotal(data.assets.fixedAssets) +
    calculateTotal(data.assets.currentAssets) +
    calculateTotal(data.assets.investments) +
    data.assets.closingStock;

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3}>Balance Sheet</Title>
            <Space>
              <Text>As on:</Text>
              <DatePicker
                value={asOfDate}
                onChange={(date) => {
                  if (date) {
                    setAsOfDate(date);
                  }
                }}
                format="DD-MM-YYYY"
              />
              <Button type="primary" onClick={fetchBalanceSheet} loading={loading}>
                Generate Report
              </Button>
            </Space>
          </div>

          <Text type="secondary">As on {asOfDate.format('DD MMMM YYYY')}</Text>

          <Row gutter={24}>
            <Col span={12}>
              <div style={{ border: '1px solid #d9d9d9', padding: '16px', minHeight: '600px' }}>
                <Title level={4} style={{ marginTop: 0, marginBottom: '16px' }}>Liabilities</Title>

                <div style={{ marginBottom: '16px' }}>
                  <Text strong style={{ fontSize: '15px' }}>Capital Account</Text>
                  <div style={{ marginTop: '8px' }}>
                    {renderItems(data.liabilities.capitalAccount)}
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <Text strong style={{ fontSize: '15px' }}>Current Liabilities</Text>
                  <div style={{ marginTop: '8px' }}>
                    {renderItems(data.liabilities.currentLiabilities)}
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <Text strong style={{ fontSize: '15px' }}>Loans (Liability)</Text>
                  <div style={{ marginTop: '8px' }}>
                    {renderItems(data.liabilities.loans)}
                  </div>
                </div>

                {data.liabilities.netProfit !== 0 && (
                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <Text strong style={{ fontSize: '15px', color: data.liabilities.netProfit > 0 ? '#52c41a' : '#ff4d4f' }}>
                        {data.liabilities.netProfit > 0 ? 'Net Profit' : 'Net Loss'}
                      </Text>
                      <Text strong style={{ color: data.liabilities.netProfit > 0 ? '#52c41a' : '#ff4d4f' }}>
                        {formatIndianNumber(Math.abs(data.liabilities.netProfit))}
                      </Text>
                    </div>
                  </div>
                )}

                <Divider style={{ margin: '16px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', backgroundColor: '#fafafa', padding: '12px', marginLeft: '-16px', marginRight: '-16px' }}>
                  <Text strong style={{ fontSize: '16px' }}>Total Liabilities</Text>
                  <Text strong style={{ fontSize: '16px' }}>{formatIndianNumber(totalLiabilities)}</Text>
                </div>
              </div>
            </Col>

            <Col span={12}>
              <div style={{ border: '1px solid #d9d9d9', padding: '16px', minHeight: '600px' }}>
                <Title level={4} style={{ marginTop: 0, marginBottom: '16px' }}>Assets</Title>

                <div style={{ marginBottom: '16px' }}>
                  <Text strong style={{ fontSize: '15px' }}>Fixed Assets</Text>
                  <div style={{ marginTop: '8px' }}>
                    {renderItems(data.assets.fixedAssets)}
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <Text strong style={{ fontSize: '15px' }}>Current Assets</Text>
                  <div style={{ marginTop: '8px' }}>
                    {renderItems(data.assets.currentAssets)}
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <Text strong style={{ fontSize: '15px' }}>Investments</Text>
                  <div style={{ marginTop: '8px' }}>
                    {renderItems(data.assets.investments)}
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <Text strong style={{ fontSize: '15px' }}>Closing Stock</Text>
                    <Text strong>{formatIndianNumber(data.assets.closingStock)}</Text>
                  </div>
                </div>

                <Divider style={{ margin: '16px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', backgroundColor: '#fafafa', padding: '12px', marginLeft: '-16px', marginRight: '-16px' }}>
                  <Text strong style={{ fontSize: '16px' }}>Total Assets</Text>
                  <Text strong style={{ fontSize: '16px' }}>{formatIndianNumber(totalAssets)}</Text>
                </div>
              </div>
            </Col>
          </Row>

          {Math.abs(totalLiabilities - totalAssets) > 0.01 && (
            <div style={{ textAlign: 'center', marginTop: '16px' }}>
              <Text type="danger" strong style={{ fontSize: '16px' }}>
                Warning: Balance Sheet does not balance! Difference: {formatIndianNumber(totalLiabilities - totalAssets)}
              </Text>
            </div>
          )}
        </Space>
      </Card>
    </div>
  );
};

export default BalanceSheet;
