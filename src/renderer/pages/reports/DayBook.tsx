import React, { useState, useEffect } from 'react';
import { Card, Table, DatePicker, Space, Typography, Tag } from 'antd';
import { useCompany } from '../../hooks/useCompany';

const { Title } = Typography;
const { RangePicker } = DatePicker;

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

const DayBookReport: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState<[string, string]>([
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    new Date().toISOString().split('T')[0],
  ]);

  const loadData = async () => {
    if (!userId || !companyId) return;
    setLoading(true);
    try {
      const result = await window.api.getDayBook(userId, companyId, dateRange[0], dateRange[1]);
      setData(result);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [userId, companyId, dateRange]);

  const columns = [
    { title: 'Date', dataIndex: 'voucher_date', width: 100 },
    { title: 'Type', dataIndex: 'type_name', width: 100, render: (v: string) => <Tag>{v}</Tag> },
    { title: 'Voucher No.', dataIndex: 'voucher_number', width: 120 },
    { title: 'Party', dataIndex: 'party_name', ellipsis: true },
    { title: 'Amount', dataIndex: 'total_amount', width: 130, align: 'right' as const, render: (v: number) => formatIndian(v) },
    { title: 'Narration', dataIndex: 'narration', ellipsis: true },
  ];

  return (
    <Card title={<Title level={4}>Day Book</Title>} extra={
      <Space>
        <input type="date" value={dateRange[0]} onChange={(e) => setDateRange([e.target.value, dateRange[1]])} />
        <span>to</span>
        <input type="date" value={dateRange[1]} onChange={(e) => setDateRange([dateRange[0], e.target.value])} />
      </Space>
    }>
      <Table dataSource={data} columns={columns} loading={loading} rowKey="id" size="small"
        pagination={{ pageSize: 50 }}
        summary={(pageData) => {
          const total = pageData.reduce((s, r) => s + (r.total_amount || 0), 0);
          return <Table.Summary.Row><Table.Summary.Cell index={0} colSpan={4}><strong>Total</strong></Table.Summary.Cell><Table.Summary.Cell index={4} align="right"><strong>{formatIndian(total)}</strong></Table.Summary.Cell><Table.Summary.Cell index={5} /></Table.Summary.Row>;
        }}
      />
    </Card>
  );
};

export default DayBookReport;
