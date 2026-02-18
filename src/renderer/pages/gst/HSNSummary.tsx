import React, { useState, useEffect } from 'react';
import { Card, Table, Select, Space, Typography, Row, Col, Statistic } from 'antd';
import { useCompany } from '../../hooks/useCompany';

const { Title } = Typography;

function formatIndian(num: number): string {
  if (!num) return '0.00';
  const abs = Math.abs(num);
  const parts = abs.toFixed(2).split('.');
  const int = parts[0];
  const dec = parts[1];
  let formatted = '';
  if (int.length <= 3) { formatted = int; } else {
    formatted = int.substring(int.length - 3);
    let rem = int.substring(0, int.length - 3);
    while (rem.length > 2) { formatted = rem.substring(rem.length - 2) + ',' + formatted; rem = rem.substring(0, rem.length - 2); }
    if (rem.length > 0) formatted = rem + ',' + formatted;
  }
  return (num < 0 ? '-' : '') + formatted + '.' + dec;
}

const HSNSummary: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState<string>('sales');
  const [dateRange, setDateRange] = useState<[string, string]>([
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    new Date().toISOString().split('T')[0],
  ]);

  const loadData = async () => {
    if (!userId || !companyId) return;
    setLoading(true);
    try {
      const result = await window.api.getHSNSummary(userId, companyId, dateRange[0], dateRange[1], type);
      setData(result);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [userId, companyId, dateRange, type]);

  const columns = [
    { title: 'HSN Code', dataIndex: 'hsn_code', width: 100 },
    { title: 'GST Rate', dataIndex: 'gst_rate', width: 80, render: (v: number) => `${v}%` },
    { title: 'UQC', dataIndex: 'unit_symbol', width: 60 },
    { title: 'Total Qty', dataIndex: 'total_quantity', width: 100, align: 'right' as const, render: (v: number) => v?.toFixed(2) },
    { title: 'Taxable Value', dataIndex: 'taxable_value', width: 130, align: 'right' as const, render: (v: number) => formatIndian(v) },
    { title: 'CGST', dataIndex: 'cgst_amount', width: 100, align: 'right' as const, render: (v: number) => formatIndian(v) },
    { title: 'SGST', dataIndex: 'sgst_amount', width: 100, align: 'right' as const, render: (v: number) => formatIndian(v) },
    { title: 'IGST', dataIndex: 'igst_amount', width: 100, align: 'right' as const, render: (v: number) => formatIndian(v) },
    { title: 'Cess', dataIndex: 'cess_amount', width: 100, align: 'right' as const, render: (v: number) => formatIndian(v) },
    { title: 'Total Value', dataIndex: 'total_value', width: 130, align: 'right' as const, render: (v: number) => formatIndian(v) },
  ];

  const totalTaxable = data.reduce((s, r) => s + (r.taxable_value || 0), 0);
  const totalValue = data.reduce((s, r) => s + (r.total_value || 0), 0);

  return (
    <Card title={<Title level={4}>HSN-wise Summary</Title>} extra={
      <Space>
        <Select value={type} onChange={setType} style={{ width: 120 }}
          options={[{ value: 'sales', label: 'Sales' }, { value: 'purchase', label: 'Purchase' }]} />
        <input type="date" value={dateRange[0]} onChange={(e) => setDateRange([e.target.value, dateRange[1]])} />
        <span>to</span>
        <input type="date" value={dateRange[1]} onChange={(e) => setDateRange([dateRange[0], e.target.value])} />
      </Space>
    }>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}><Statistic title="Total Taxable" value={totalTaxable} precision={2} prefix="₹" /></Col>
        <Col span={8}><Statistic title="Total Invoice Value" value={totalValue} precision={2} prefix="₹" /></Col>
        <Col span={8}><Statistic title="HSN Codes" value={data.length} /></Col>
      </Row>
      <Table dataSource={data} columns={columns} loading={loading} rowKey={(r) => `${r.hsn_code}-${r.gst_rate}`} size="small"
        pagination={false} scroll={{ x: 1100 }}
        summary={(pageData) => {
          const totals = pageData.reduce((acc, r) => ({
            taxable: acc.taxable + (r.taxable_value || 0),
            cgst: acc.cgst + (r.cgst_amount || 0),
            sgst: acc.sgst + (r.sgst_amount || 0),
            igst: acc.igst + (r.igst_amount || 0),
            cess: acc.cess + (r.cess_amount || 0),
            total: acc.total + (r.total_value || 0),
          }), { taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, total: 0 });
          return (
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={4}><strong>Total</strong></Table.Summary.Cell>
              <Table.Summary.Cell index={4} align="right"><strong>{formatIndian(totals.taxable)}</strong></Table.Summary.Cell>
              <Table.Summary.Cell index={5} align="right"><strong>{formatIndian(totals.cgst)}</strong></Table.Summary.Cell>
              <Table.Summary.Cell index={6} align="right"><strong>{formatIndian(totals.sgst)}</strong></Table.Summary.Cell>
              <Table.Summary.Cell index={7} align="right"><strong>{formatIndian(totals.igst)}</strong></Table.Summary.Cell>
              <Table.Summary.Cell index={8} align="right"><strong>{formatIndian(totals.cess)}</strong></Table.Summary.Cell>
              <Table.Summary.Cell index={9} align="right"><strong>{formatIndian(totals.total)}</strong></Table.Summary.Cell>
            </Table.Summary.Row>
          );
        }}
      />
    </Card>
  );
};

export default HSNSummary;
