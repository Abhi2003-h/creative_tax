import React, { useState, useEffect } from 'react';
import {
  Card,
  DatePicker,
  Table,
  Typography,
  Row,
  Col,
  Space,
  message,
  Spin,
  Button,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { Dayjs } from 'dayjs';
import { useCompany } from '../../hooks/useCompany';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

interface Table31Entry {
  description: string;
  taxable_value: number;
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
}

interface Table4Entry {
  description: string;
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
}

interface Table6Entry {
  description: string;
  tax_payable: number;
}

interface GSTR3BData {
  table_3_1: Table31Entry[];
  table_4: Table4Entry[];
  table_6: Table6Entry[];
  summary: {
    total_outward_taxable: number;
    total_outward_cgst: number;
    total_outward_sgst: number;
    total_outward_igst: number;
    total_outward_cess: number;
    total_itc_igst: number;
    total_itc_cgst: number;
    total_itc_sgst: number;
    total_itc_cess: number;
    net_tax_payable: number;
  };
}

const GSTR3B: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().startOf('month'),
    dayjs().endOf('month'),
  ]);
  const [loading, setLoading] = useState<boolean>(false);
  const [data, setData] = useState<GSTR3BData | null>(null);

  useEffect(() => {
    if (userId && companyId) {
      fetchGSTR3BData();
    }
  }, [userId, companyId]);

  const fetchGSTR3BData = async () => {
    try {
      setLoading(true);
      const [fromDate, toDate] = dateRange;
      const result = await window.api.getGSTR3B(
        userId,
        companyId,
        fromDate.format('YYYY-MM-DD'),
        toDate.format('YYYY-MM-DD')
      );
      setData(result);
    } catch (error) {
      message.error('Failed to fetch GSTR-3B data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDateRangeChange = (dates: null | [Dayjs | null, Dayjs | null]) => {
    if (dates && dates[0] && dates[1]) {
      setDateRange([dates[0], dates[1]]);
    }
  };

  const handleGenerate = () => {
    fetchGSTR3BData();
  };

  const table31Columns: ColumnsType<Table31Entry> = [
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: 400,
    },
    {
      title: 'Taxable Value',
      dataIndex: 'taxable_value',
      key: 'taxable_value',
      width: 150,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
    {
      title: 'CGST',
      dataIndex: 'cgst',
      key: 'cgst',
      width: 120,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
    {
      title: 'SGST',
      dataIndex: 'sgst',
      key: 'sgst',
      width: 120,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
    {
      title: 'IGST',
      dataIndex: 'igst',
      key: 'igst',
      width: 120,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
    {
      title: 'Cess',
      dataIndex: 'cess',
      key: 'cess',
      width: 120,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
  ];

  const table4Columns: ColumnsType<Table4Entry> = [
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: 400,
    },
    {
      title: 'IGST',
      dataIndex: 'igst',
      key: 'igst',
      width: 150,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
    {
      title: 'CGST',
      dataIndex: 'cgst',
      key: 'cgst',
      width: 150,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
    {
      title: 'SGST',
      dataIndex: 'sgst',
      key: 'sgst',
      width: 150,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
    {
      title: 'Cess',
      dataIndex: 'cess',
      key: 'cess',
      width: 150,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
  ];

  const table6Columns: ColumnsType<Table6Entry> = [
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: 500,
    },
    {
      title: 'Tax Payable',
      dataIndex: 'tax_payable',
      key: 'tax_payable',
      width: 200,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
  ];

  const summaryData = data?.summary;

  return (
    <div style={{ padding: 24 }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Card>
          <Row justify="space-between" align="middle">
            <Col>
              <Title level={3}>GSTR-3B Summary</Title>
            </Col>
            <Col>
              <Space>
                <RangePicker
                  value={dateRange}
                  onChange={handleDateRangeChange}
                  format="DD-MM-YYYY"
                />
                <Button type="primary" onClick={handleGenerate}>
                  Generate
                </Button>
              </Space>
            </Col>
          </Row>
        </Card>

        <Spin spinning={loading}>
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <Card title="Table 3.1 - Outward Taxable Supplies" bordered={false}>
              <Table
                columns={table31Columns}
                dataSource={data?.table_3_1 || []}
                rowKey="description"
                pagination={false}
                scroll={{ x: 1000 }}
              />
              {summaryData && (
                <div
                  style={{
                    marginTop: 16,
                    padding: 16,
                    background: '#f5f5f5',
                    borderRadius: 4,
                  }}
                >
                  <Row gutter={16}>
                    <Col span={8}>
                      <Text strong>Total Taxable Value: </Text>
                      <Text>₹ {summaryData.total_outward_taxable.toFixed(2)}</Text>
                    </Col>
                    <Col span={4}>
                      <Text strong>CGST: </Text>
                      <Text>₹ {summaryData.total_outward_cgst.toFixed(2)}</Text>
                    </Col>
                    <Col span={4}>
                      <Text strong>SGST: </Text>
                      <Text>₹ {summaryData.total_outward_sgst.toFixed(2)}</Text>
                    </Col>
                    <Col span={4}>
                      <Text strong>IGST: </Text>
                      <Text>₹ {summaryData.total_outward_igst.toFixed(2)}</Text>
                    </Col>
                    <Col span={4}>
                      <Text strong>Cess: </Text>
                      <Text>₹ {summaryData.total_outward_cess.toFixed(2)}</Text>
                    </Col>
                  </Row>
                </div>
              )}
            </Card>

            <Card
              title="Table 4 - Eligible Input Tax Credit (ITC)"
              bordered={false}
            >
              <Table
                columns={table4Columns}
                dataSource={data?.table_4 || []}
                rowKey="description"
                pagination={false}
                scroll={{ x: 900 }}
              />
              {summaryData && (
                <div
                  style={{
                    marginTop: 16,
                    padding: 16,
                    background: '#f5f5f5',
                    borderRadius: 4,
                  }}
                >
                  <Row gutter={16}>
                    <Col span={6}>
                      <Text strong>Total ITC IGST: </Text>
                      <Text>₹ {summaryData.total_itc_igst.toFixed(2)}</Text>
                    </Col>
                    <Col span={6}>
                      <Text strong>Total ITC CGST: </Text>
                      <Text>₹ {summaryData.total_itc_cgst.toFixed(2)}</Text>
                    </Col>
                    <Col span={6}>
                      <Text strong>Total ITC SGST: </Text>
                      <Text>₹ {summaryData.total_itc_sgst.toFixed(2)}</Text>
                    </Col>
                    <Col span={6}>
                      <Text strong>Total ITC Cess: </Text>
                      <Text>₹ {summaryData.total_itc_cess.toFixed(2)}</Text>
                    </Col>
                  </Row>
                </div>
              )}
            </Card>

            <Card title="Table 6 - Payment of Tax" bordered={false}>
              <Table
                columns={table6Columns}
                dataSource={data?.table_6 || []}
                rowKey="description"
                pagination={false}
                scroll={{ x: 700 }}
              />
              {summaryData && (
                <div
                  style={{
                    marginTop: 16,
                    padding: 16,
                    background: '#e6f7ff',
                    borderRadius: 4,
                    border: '1px solid #91d5ff',
                  }}
                >
                  <Row justify="center">
                    <Col>
                      <Text strong style={{ fontSize: 18 }}>
                        Net Tax Payable:{' '}
                      </Text>
                      <Text style={{ fontSize: 18, color: '#1890ff' }}>
                        ₹ {summaryData.net_tax_payable.toFixed(2)}
                      </Text>
                    </Col>
                  </Row>
                </div>
              )}
            </Card>
          </Space>
        </Spin>
      </Space>
    </div>
  );
};

export default GSTR3B;
