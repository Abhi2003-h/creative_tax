import React, { useState, useEffect } from 'react';
import {
  Card,
  DatePicker,
  Table,
  Tabs,
  Typography,
  Row,
  Col,
  Statistic,
  Space,
  message,
  Spin,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { Dayjs } from 'dayjs';
import { useCompany } from '../../hooks/useCompany';

const { Title } = Typography;

interface B2BInvoice {
  gstin: string;
  legal_name: string;
  invoice_number: string;
  invoice_date: string;
  invoice_value: number;
  place_of_supply: string;
  reverse_charge: string;
  invoice_type: string;
  taxable_value: number;
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
}

interface B2CLInvoice {
  invoice_number: string;
  invoice_date: string;
  invoice_value: number;
  place_of_supply: string;
  taxable_value: number;
  igst: number;
  cess: number;
}

interface B2CSEntry {
  place_of_supply: string;
  gst_rate: number;
  taxable_value: number;
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
}

interface CDNREntry {
  gstin: string;
  legal_name: string;
  note_number: string;
  note_date: string;
  note_type: string;
  invoice_number: string;
  invoice_date: string;
  pre_gst: string;
  note_value: number;
  taxable_value: number;
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
}

interface CDNUREntry {
  note_number: string;
  note_date: string;
  note_type: string;
  invoice_number: string;
  invoice_date: string;
  note_value: number;
  taxable_value: number;
  igst: number;
  cess: number;
}

interface HSNEntry {
  hsn_code: string;
  description: string;
  uqc: string;
  total_quantity: number;
  total_value: number;
  taxable_value: number;
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
}

interface GSTR1Data {
  b2b: B2BInvoice[];
  b2cl: B2CLInvoice[];
  b2cs: B2CSEntry[];
  cdnr: CDNREntry[];
  cdnur: CDNUREntry[];
  hsn: HSNEntry[];
  totals: {
    taxable_value: number;
    cgst: number;
    sgst: number;
    igst: number;
    cess: number;
    invoice_value: number;
  };
}

const GSTR1: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [returnPeriod, setReturnPeriod] = useState<string>(
    dayjs().format('MMYYYY')
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [data, setData] = useState<GSTR1Data | null>(null);

  useEffect(() => {
    if (userId && companyId) {
      fetchGSTR1Data();
    }
  }, [userId, companyId, returnPeriod]);

  const fetchGSTR1Data = async () => {
    try {
      setLoading(true);
      const result = await window.api.getGSTR1(userId, companyId, returnPeriod);
      setData(result);
    } catch (error) {
      message.error('Failed to fetch GSTR-1 data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleMonthChange = (date: Dayjs | null) => {
    if (date) {
      setReturnPeriod(date.format('MMYYYY'));
    }
  };

  const b2bColumns: ColumnsType<B2BInvoice> = [
    {
      title: 'GSTIN',
      dataIndex: 'gstin',
      key: 'gstin',
      width: 150,
    },
    {
      title: 'Legal Name',
      dataIndex: 'legal_name',
      key: 'legal_name',
      width: 200,
    },
    {
      title: 'Invoice Number',
      dataIndex: 'invoice_number',
      key: 'invoice_number',
      width: 150,
    },
    {
      title: 'Invoice Date',
      dataIndex: 'invoice_date',
      key: 'invoice_date',
      width: 120,
      render: (date: string) => dayjs(date).format('DD-MM-YYYY'),
    },
    {
      title: 'Place of Supply',
      dataIndex: 'place_of_supply',
      key: 'place_of_supply',
      width: 120,
    },
    {
      title: 'Reverse Charge',
      dataIndex: 'reverse_charge',
      key: 'reverse_charge',
      width: 120,
    },
    {
      title: 'Invoice Type',
      dataIndex: 'invoice_type',
      key: 'invoice_type',
      width: 120,
    },
    {
      title: 'Taxable Value',
      dataIndex: 'taxable_value',
      key: 'taxable_value',
      width: 130,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'CGST',
      dataIndex: 'cgst',
      key: 'cgst',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'SGST',
      dataIndex: 'sgst',
      key: 'sgst',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'IGST',
      dataIndex: 'igst',
      key: 'igst',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Cess',
      dataIndex: 'cess',
      key: 'cess',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Invoice Value',
      dataIndex: 'invoice_value',
      key: 'invoice_value',
      width: 130,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
  ];

  const b2clColumns: ColumnsType<B2CLInvoice> = [
    {
      title: 'Invoice Number',
      dataIndex: 'invoice_number',
      key: 'invoice_number',
      width: 150,
    },
    {
      title: 'Invoice Date',
      dataIndex: 'invoice_date',
      key: 'invoice_date',
      width: 120,
      render: (date: string) => dayjs(date).format('DD-MM-YYYY'),
    },
    {
      title: 'Place of Supply',
      dataIndex: 'place_of_supply',
      key: 'place_of_supply',
      width: 150,
    },
    {
      title: 'Taxable Value',
      dataIndex: 'taxable_value',
      key: 'taxable_value',
      width: 150,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'IGST',
      dataIndex: 'igst',
      key: 'igst',
      width: 120,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Cess',
      dataIndex: 'cess',
      key: 'cess',
      width: 120,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Invoice Value',
      dataIndex: 'invoice_value',
      key: 'invoice_value',
      width: 150,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
  ];

  const b2csColumns: ColumnsType<B2CSEntry> = [
    {
      title: 'Place of Supply',
      dataIndex: 'place_of_supply',
      key: 'place_of_supply',
      width: 150,
    },
    {
      title: 'GST Rate (%)',
      dataIndex: 'gst_rate',
      key: 'gst_rate',
      width: 120,
      align: 'right',
    },
    {
      title: 'Taxable Value',
      dataIndex: 'taxable_value',
      key: 'taxable_value',
      width: 150,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'CGST',
      dataIndex: 'cgst',
      key: 'cgst',
      width: 120,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'SGST',
      dataIndex: 'sgst',
      key: 'sgst',
      width: 120,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'IGST',
      dataIndex: 'igst',
      key: 'igst',
      width: 120,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Cess',
      dataIndex: 'cess',
      key: 'cess',
      width: 120,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
  ];

  const cdnrColumns: ColumnsType<CDNREntry> = [
    {
      title: 'GSTIN',
      dataIndex: 'gstin',
      key: 'gstin',
      width: 150,
    },
    {
      title: 'Legal Name',
      dataIndex: 'legal_name',
      key: 'legal_name',
      width: 200,
    },
    {
      title: 'Note Number',
      dataIndex: 'note_number',
      key: 'note_number',
      width: 130,
    },
    {
      title: 'Note Date',
      dataIndex: 'note_date',
      key: 'note_date',
      width: 120,
      render: (date: string) => dayjs(date).format('DD-MM-YYYY'),
    },
    {
      title: 'Note Type',
      dataIndex: 'note_type',
      key: 'note_type',
      width: 100,
    },
    {
      title: 'Invoice Number',
      dataIndex: 'invoice_number',
      key: 'invoice_number',
      width: 150,
    },
    {
      title: 'Invoice Date',
      dataIndex: 'invoice_date',
      key: 'invoice_date',
      width: 120,
      render: (date: string) => dayjs(date).format('DD-MM-YYYY'),
    },
    {
      title: 'Taxable Value',
      dataIndex: 'taxable_value',
      key: 'taxable_value',
      width: 130,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'CGST',
      dataIndex: 'cgst',
      key: 'cgst',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'SGST',
      dataIndex: 'sgst',
      key: 'sgst',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'IGST',
      dataIndex: 'igst',
      key: 'igst',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Cess',
      dataIndex: 'cess',
      key: 'cess',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Note Value',
      dataIndex: 'note_value',
      key: 'note_value',
      width: 130,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
  ];

  const cdnurColumns: ColumnsType<CDNUREntry> = [
    {
      title: 'Note Number',
      dataIndex: 'note_number',
      key: 'note_number',
      width: 150,
    },
    {
      title: 'Note Date',
      dataIndex: 'note_date',
      key: 'note_date',
      width: 120,
      render: (date: string) => dayjs(date).format('DD-MM-YYYY'),
    },
    {
      title: 'Note Type',
      dataIndex: 'note_type',
      key: 'note_type',
      width: 120,
    },
    {
      title: 'Invoice Number',
      dataIndex: 'invoice_number',
      key: 'invoice_number',
      width: 150,
    },
    {
      title: 'Invoice Date',
      dataIndex: 'invoice_date',
      key: 'invoice_date',
      width: 120,
      render: (date: string) => dayjs(date).format('DD-MM-YYYY'),
    },
    {
      title: 'Taxable Value',
      dataIndex: 'taxable_value',
      key: 'taxable_value',
      width: 150,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'IGST',
      dataIndex: 'igst',
      key: 'igst',
      width: 120,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Cess',
      dataIndex: 'cess',
      key: 'cess',
      width: 120,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Note Value',
      dataIndex: 'note_value',
      key: 'note_value',
      width: 150,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
  ];

  const hsnColumns: ColumnsType<HSNEntry> = [
    {
      title: 'HSN Code',
      dataIndex: 'hsn_code',
      key: 'hsn_code',
      width: 120,
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: 200,
    },
    {
      title: 'UQC',
      dataIndex: 'uqc',
      key: 'uqc',
      width: 100,
    },
    {
      title: 'Total Quantity',
      dataIndex: 'total_quantity',
      key: 'total_quantity',
      width: 130,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Total Value',
      dataIndex: 'total_value',
      key: 'total_value',
      width: 130,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Taxable Value',
      dataIndex: 'taxable_value',
      key: 'taxable_value',
      width: 130,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'CGST',
      dataIndex: 'cgst',
      key: 'cgst',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'SGST',
      dataIndex: 'sgst',
      key: 'sgst',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'IGST',
      dataIndex: 'igst',
      key: 'igst',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
    {
      title: 'Cess',
      dataIndex: 'cess',
      key: 'cess',
      width: 100,
      align: 'right',
      render: (value: number) => value.toFixed(2),
    },
  ];

  const tabItems = [
    {
      key: 'b2b',
      label: 'B2B',
      children: (
        <Table
          columns={b2bColumns}
          dataSource={data?.b2b || []}
          rowKey="invoice_number"
          scroll={{ x: 1800 }}
          pagination={{ pageSize: 10 }}
        />
      ),
    },
    {
      key: 'b2cl',
      label: 'B2CL',
      children: (
        <Table
          columns={b2clColumns}
          dataSource={data?.b2cl || []}
          rowKey="invoice_number"
          scroll={{ x: 1000 }}
          pagination={{ pageSize: 10 }}
        />
      ),
    },
    {
      key: 'b2cs',
      label: 'B2CS',
      children: (
        <Table
          columns={b2csColumns}
          dataSource={data?.b2cs || []}
          rowKey={(record) => `${record.place_of_supply}-${record.gst_rate}`}
          scroll={{ x: 900 }}
          pagination={{ pageSize: 10 }}
        />
      ),
    },
    {
      key: 'cdnr',
      label: 'CDNR',
      children: (
        <Table
          columns={cdnrColumns}
          dataSource={data?.cdnr || []}
          rowKey="note_number"
          scroll={{ x: 1800 }}
          pagination={{ pageSize: 10 }}
        />
      ),
    },
    {
      key: 'cdnur',
      label: 'CDNUR',
      children: (
        <Table
          columns={cdnurColumns}
          dataSource={data?.cdnur || []}
          rowKey="note_number"
          scroll={{ x: 1200 }}
          pagination={{ pageSize: 10 }}
        />
      ),
    },
    {
      key: 'hsn',
      label: 'HSN Summary',
      children: (
        <Table
          columns={hsnColumns}
          dataSource={data?.hsn || []}
          rowKey="hsn_code"
          scroll={{ x: 1400 }}
          pagination={{ pageSize: 10 }}
        />
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Card>
          <Row justify="space-between" align="middle">
            <Col>
              <Title level={3}>GSTR-1 Report</Title>
            </Col>
            <Col>
              <Space>
                <span>Return Period:</span>
                <DatePicker
                  picker="month"
                  format="MMYYYY"
                  value={dayjs(returnPeriod, 'MMYYYY')}
                  onChange={handleMonthChange}
                  placeholder="Select Month"
                />
              </Space>
            </Col>
          </Row>
        </Card>

        <Card>
          <Spin spinning={loading}>
            <Tabs items={tabItems} />
          </Spin>
        </Card>

        {data?.totals && (
          <Card title="Totals">
            <Row gutter={16}>
              <Col xs={24} sm={12} md={8} lg={4}>
                <Statistic
                  title="Total Taxable Value"
                  value={data.totals.taxable_value}
                  precision={2}
                  prefix="₹"
                />
              </Col>
              <Col xs={24} sm={12} md={8} lg={4}>
                <Statistic
                  title="CGST"
                  value={data.totals.cgst}
                  precision={2}
                  prefix="₹"
                />
              </Col>
              <Col xs={24} sm={12} md={8} lg={4}>
                <Statistic
                  title="SGST"
                  value={data.totals.sgst}
                  precision={2}
                  prefix="₹"
                />
              </Col>
              <Col xs={24} sm={12} md={8} lg={4}>
                <Statistic
                  title="IGST"
                  value={data.totals.igst}
                  precision={2}
                  prefix="₹"
                />
              </Col>
              <Col xs={24} sm={12} md={8} lg={4}>
                <Statistic
                  title="Cess"
                  value={data.totals.cess}
                  precision={2}
                  prefix="₹"
                />
              </Col>
              <Col xs={24} sm={12} md={8} lg={4}>
                <Statistic
                  title="Total Invoice Value"
                  value={data.totals.invoice_value}
                  precision={2}
                  prefix="₹"
                />
              </Col>
            </Row>
          </Card>
        )}
      </Space>
    </div>
  );
};

export default GSTR1;
