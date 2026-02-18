import React, { useState, useEffect } from 'react';
import { Card, DatePicker, Space, Typography, Button, message, Divider, Statistic, Row, Col } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useCompany } from '../../hooks/useCompany';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

interface CashFlowItem {
  name: string;
  amount: number;
}

interface CashFlowData {
  openingBalance: number;
  inflows: CashFlowItem[];
  outflows: CashFlowItem[];
  closingBalance: number;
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

const CashFlow: React.FC = () => {
  const { userId, companyId, financialYearStart } = useCompany();
  const [data, setData] = useState<CashFlowData | null>(null);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs(financialYearStart),
    dayjs()
  ]);

  const fetchCashFlow = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    setLoading(true);
    try {
      const fromDate = dateRange[0].format('YYYY-MM-DD');
      const toDate = dateRange[1].format('YYYY-MM-DD');

      const result = await window.api.getCashFlow(userId, companyId, fromDate, toDate);
      setData(result);
    } catch (error) {
      console.error('Error fetching cash flow:', error);
      message.error('Failed to fetch Cash Flow statement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCashFlow();
  }, [userId, companyId]);

  const renderItems = (items: CashFlowItem[], isInflow = true) => {
    return items.map((item, index) => (
      <div
        key={index}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: '12px',
          padding: '8px 12px',
          backgroundColor: '#fafafa',
          borderRadius: '4px'
        }}
      >
        <Text>{item.name}</Text>
        <Text strong style={{ color: isInflow ? '#52c41a' : '#ff4d4f' }}>
          {isInflow ? '+' : '-'} {formatIndianNumber(item.amount)}
        </Text>
      </div>
    ));
  };

  if (!data) {
    return (
      <div style={{ padding: '24px' }}>
        <Card loading={loading}>
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Title level={3}>Cash Flow Statement</Title>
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
                <Button type="primary" onClick={fetchCashFlow} loading={loading}>
                  Generate Report
                </Button>
              </Space>
            </div>
          </Space>
        </Card>
      </div>
    );
  }

  const totalInflows = data.inflows.reduce((sum, item) => sum + item.amount, 0);
  const totalOutflows = data.outflows.reduce((sum, item) => sum + item.amount, 0);
  const netCashFlow = totalInflows - totalOutflows;

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3}>Cash Flow Statement</Title>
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
              <Button type="primary" onClick={fetchCashFlow} loading={loading}>
                Generate Report
              </Button>
            </Space>
          </div>

          <Text type="secondary">
            Period: {dateRange[0].format('DD MMM YYYY')} to {dateRange[1].format('DD MMM YYYY')}
          </Text>

          <Row gutter={16}>
            <Col span={6}>
              <Card>
                <Statistic
                  title="Opening Balance"
                  value={data.openingBalance}
                  precision={2}
                  valueStyle={{ color: data.openingBalance >= 0 ? '#3f8600' : '#cf1322' }}
                  prefix="₹"
                  formatter={(value) => formatIndianNumber(Number(value))}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card>
                <Statistic
                  title="Total Inflows"
                  value={totalInflows}
                  precision={2}
                  valueStyle={{ color: '#3f8600' }}
                  prefix={<ArrowUpOutlined />}
                  suffix="₹"
                  formatter={(value) => formatIndianNumber(Number(value))}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card>
                <Statistic
                  title="Total Outflows"
                  value={totalOutflows}
                  precision={2}
                  valueStyle={{ color: '#cf1322' }}
                  prefix={<ArrowDownOutlined />}
                  suffix="₹"
                  formatter={(value) => formatIndianNumber(Number(value))}
                />
              </Card>
            </Col>
            <Col span={6}>
              <Card>
                <Statistic
                  title="Closing Balance"
                  value={data.closingBalance}
                  precision={2}
                  valueStyle={{ color: data.closingBalance >= 0 ? '#3f8600' : '#cf1322' }}
                  prefix="₹"
                  formatter={(value) => formatIndianNumber(Number(value))}
                />
              </Card>
            </Col>
          </Row>

          <Divider />

          <Row gutter={24}>
            <Col span={12}>
              <Card
                title={
                  <Space>
                    <ArrowUpOutlined style={{ color: '#52c41a' }} />
                    <Text strong>Cash Inflows</Text>
                  </Space>
                }
                bordered={false}
                style={{ backgroundColor: '#f6ffed' }}
              >
                {data.inflows.length > 0 ? (
                  <>
                    {renderItems(data.inflows, true)}
                    <Divider style={{ margin: '16px 0' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#fff' }}>
                      <Text strong style={{ fontSize: '16px' }}>Total Inflows</Text>
                      <Text strong style={{ fontSize: '16px', color: '#52c41a' }}>
                        ₹ {formatIndianNumber(totalInflows)}
                      </Text>
                    </div>
                  </>
                ) : (
                  <Text type="secondary">No cash inflows during this period</Text>
                )}
              </Card>
            </Col>

            <Col span={12}>
              <Card
                title={
                  <Space>
                    <ArrowDownOutlined style={{ color: '#ff4d4f' }} />
                    <Text strong>Cash Outflows</Text>
                  </Space>
                }
                bordered={false}
                style={{ backgroundColor: '#fff1f0' }}
              >
                {data.outflows.length > 0 ? (
                  <>
                    {renderItems(data.outflows, false)}
                    <Divider style={{ margin: '16px 0' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#fff' }}>
                      <Text strong style={{ fontSize: '16px' }}>Total Outflows</Text>
                      <Text strong style={{ fontSize: '16px', color: '#ff4d4f' }}>
                        ₹ {formatIndianNumber(totalOutflows)}
                      </Text>
                    </div>
                  </>
                ) : (
                  <Text type="secondary">No cash outflows during this period</Text>
                )}
              </Card>
            </Col>
          </Row>

          <Card style={{ backgroundColor: '#e6f7ff', marginTop: '16px' }}>
            <Row justify="space-between" align="middle">
              <Col>
                <Text strong style={{ fontSize: '18px' }}>Net Cash Flow</Text>
              </Col>
              <Col>
                <Text
                  strong
                  style={{
                    fontSize: '20px',
                    color: netCashFlow >= 0 ? '#52c41a' : '#ff4d4f'
                  }}
                >
                  {netCashFlow >= 0 ? '+' : '-'} ₹ {formatIndianNumber(Math.abs(netCashFlow))}
                </Text>
              </Col>
            </Row>
          </Card>

          <div style={{ textAlign: 'center', marginTop: '16px' }}>
            <Text type="secondary" style={{ fontSize: '13px' }}>
              Opening Balance ({formatIndianNumber(data.openingBalance)}) +
              Inflows ({formatIndianNumber(totalInflows)}) -
              Outflows ({formatIndianNumber(totalOutflows)}) =
              Closing Balance ({formatIndianNumber(data.closingBalance)})
            </Text>
          </div>
        </Space>
      </Card>
    </div>
  );
};

export default CashFlow;
