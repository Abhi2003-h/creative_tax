import React, { useState, useEffect } from 'react';
import { Card, DatePicker, Space, Typography, Button, message, Row, Col, Divider } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useCompany } from '../../hooks/useCompany';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

interface PLItem {
  ledgerName: string;
  amount: number;
}

interface ProfitLossData {
  tradingAccount: {
    revenue: PLItem[];
    openingStock: number;
    purchases: PLItem[];
    directExpenses: PLItem[];
    closingStock: number;
    grossProfit: number;
  };
  profitLossAccount: {
    indirectIncomes: PLItem[];
    indirectExpenses: PLItem[];
    netProfit: number;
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

const ProfitLoss: React.FC = () => {
  const { userId, companyId, financialYearStart } = useCompany();
  const [data, setData] = useState<ProfitLossData | null>(null);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs(financialYearStart),
    dayjs()
  ]);

  const fetchProfitLoss = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    setLoading(true);
    try {
      const fromDate = dateRange[0].format('YYYY-MM-DD');
      const toDate = dateRange[1].format('YYYY-MM-DD');

      const result = await window.api.getProfitAndLoss(userId, companyId, fromDate, toDate);
      setData(result);
    } catch (error) {
      console.error('Error fetching P&L:', error);
      message.error('Failed to fetch Profit & Loss statement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfitLoss();
  }, [userId, companyId]);

  const renderAmount = (amount: number, isCredit = false) => (
    <Text strong style={{ fontSize: '14px' }}>
      {formatIndianNumber(amount)}
    </Text>
  );

  const renderItems = (items: PLItem[]) => {
    return items.map((item, index) => (
      <div key={index} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <Text style={{ paddingLeft: '16px' }}>{item.ledgerName}</Text>
        <Text>{formatIndianNumber(item.amount)}</Text>
      </div>
    ));
  };

  if (!data) {
    return (
      <div style={{ padding: '24px' }}>
        <Card loading={loading}>
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Title level={3}>Profit & Loss Statement</Title>
              <Space>
                <RangePicker
                  value={dateRange}
                  onChange={(dates) => {
                    if (dates && dates[0] && dates[1]) {
                      setDateRange([dates[0], dates[1]]);
                    }
                  }}
                  format="DD-MM-YYYY"
                />
                <Button type="primary" onClick={fetchProfitLoss} loading={loading}>
                  Generate Report
                </Button>
              </Space>
            </div>
          </Space>
        </Card>
      </div>
    );
  }

  const tradingCreditTotal = data.tradingAccount.revenue.reduce((sum, item) => sum + item.amount, 0) + data.tradingAccount.closingStock;
  const tradingDebitTotal = data.tradingAccount.openingStock +
    data.tradingAccount.purchases.reduce((sum, item) => sum + item.amount, 0) +
    data.tradingAccount.directExpenses.reduce((sum, item) => sum + item.amount, 0) +
    data.tradingAccount.grossProfit;

  const plCreditTotal = data.tradingAccount.grossProfit +
    data.profitLossAccount.indirectIncomes.reduce((sum, item) => sum + item.amount, 0);
  const plDebitTotal = data.profitLossAccount.indirectExpenses.reduce((sum, item) => sum + item.amount, 0) +
    data.profitLossAccount.netProfit;

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3}>Profit & Loss Statement</Title>
            <Space>
              <RangePicker
                value={dateRange}
                onChange={(dates) => {
                  if (dates && dates[0] && dates[1]) {
                    setDateRange([dates[0], dates[1]]);
                  }
                }}
                format="DD-MM-YYYY"
              />
              <Button type="primary" onClick={fetchProfitLoss} loading={loading}>
                Generate Report
              </Button>
            </Space>
          </div>

          <Divider orientation="left">Trading Account</Divider>
          <Row gutter={24}>
            <Col span={12}>
              <div style={{ border: '1px solid #d9d9d9', padding: '16px', minHeight: '400px' }}>
                <Title level={5} style={{ marginTop: 0 }}>Expenditure (Dr)</Title>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <Text strong>Opening Stock</Text>
                  <Text>{formatIndianNumber(data.tradingAccount.openingStock)}</Text>
                </div>

                <div style={{ marginBottom: '12px' }}>
                  <Text strong>Purchases</Text>
                  {renderItems(data.tradingAccount.purchases)}
                </div>

                <div style={{ marginBottom: '12px' }}>
                  <Text strong>Direct Expenses</Text>
                  {renderItems(data.tradingAccount.directExpenses)}
                </div>

                {data.tradingAccount.grossProfit > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16px', paddingTop: '8px', borderTop: '1px solid #d9d9d9' }}>
                    <Text strong style={{ color: '#52c41a' }}>Gross Profit c/f</Text>
                    {renderAmount(data.tradingAccount.grossProfit)}
                  </div>
                )}

                <Divider style={{ margin: '12px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text strong>Total</Text>
                  {renderAmount(tradingDebitTotal)}
                </div>
              </div>
            </Col>

            <Col span={12}>
              <div style={{ border: '1px solid #d9d9d9', padding: '16px', minHeight: '400px' }}>
                <Title level={5} style={{ marginTop: 0 }}>Income (Cr)</Title>

                <div style={{ marginBottom: '12px' }}>
                  <Text strong>Revenue/Sales</Text>
                  {renderItems(data.tradingAccount.revenue)}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <Text strong>Closing Stock</Text>
                  <Text>{formatIndianNumber(data.tradingAccount.closingStock)}</Text>
                </div>

                {data.tradingAccount.grossProfit < 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16px', paddingTop: '8px', borderTop: '1px solid #d9d9d9' }}>
                    <Text strong style={{ color: '#ff4d4f' }}>Gross Loss c/f</Text>
                    {renderAmount(Math.abs(data.tradingAccount.grossProfit))}
                  </div>
                )}

                <Divider style={{ margin: '12px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text strong>Total</Text>
                  {renderAmount(tradingCreditTotal)}
                </div>
              </div>
            </Col>
          </Row>

          <Divider orientation="left">Profit & Loss Account</Divider>
          <Row gutter={24}>
            <Col span={12}>
              <div style={{ border: '1px solid #d9d9d9', padding: '16px', minHeight: '400px' }}>
                <Title level={5} style={{ marginTop: 0 }}>Expenditure (Dr)</Title>

                <div style={{ marginBottom: '12px' }}>
                  <Text strong>Indirect Expenses</Text>
                  {renderItems(data.profitLossAccount.indirectExpenses)}
                </div>

                {data.profitLossAccount.netProfit > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16px', paddingTop: '8px', borderTop: '1px solid #d9d9d9' }}>
                    <Text strong style={{ color: '#52c41a', fontSize: '16px' }}>Net Profit</Text>
                    <Text strong style={{ color: '#52c41a', fontSize: '16px' }}>{formatIndianNumber(data.profitLossAccount.netProfit)}</Text>
                  </div>
                )}

                <Divider style={{ margin: '12px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text strong>Total</Text>
                  {renderAmount(plDebitTotal)}
                </div>
              </div>
            </Col>

            <Col span={12}>
              <div style={{ border: '1px solid #d9d9d9', padding: '16px', minHeight: '400px' }}>
                <Title level={5} style={{ marginTop: 0 }}>Income (Cr)</Title>

                {data.tradingAccount.grossProfit > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <Text strong style={{ color: '#52c41a' }}>Gross Profit b/f</Text>
                    <Text>{formatIndianNumber(data.tradingAccount.grossProfit)}</Text>
                  </div>
                )}

                {data.tradingAccount.grossProfit < 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <Text strong style={{ color: '#ff4d4f' }}>Gross Loss b/f</Text>
                    <Text>{formatIndianNumber(Math.abs(data.tradingAccount.grossProfit))}</Text>
                  </div>
                )}

                <div style={{ marginBottom: '12px' }}>
                  <Text strong>Indirect Income</Text>
                  {renderItems(data.profitLossAccount.indirectIncomes)}
                </div>

                {data.profitLossAccount.netProfit < 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '16px', paddingTop: '8px', borderTop: '1px solid #d9d9d9' }}>
                    <Text strong style={{ color: '#ff4d4f', fontSize: '16px' }}>Net Loss</Text>
                    <Text strong style={{ color: '#ff4d4f', fontSize: '16px' }}>{formatIndianNumber(Math.abs(data.profitLossAccount.netProfit))}</Text>
                  </div>
                )}

                <Divider style={{ margin: '12px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text strong>Total</Text>
                  {renderAmount(plCreditTotal)}
                </div>
              </div>
            </Col>
          </Row>
        </Space>
      </Card>
    </div>
  );
};

export default ProfitLoss;
