import React from 'react';
import { Table, InputNumber, Select, Input, Button } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import ItemSelect from '../common/ItemSelect';

interface VoucherItemGridProps {
  items: any[];
  onChange: (items: any[]) => void;
  disabled?: boolean;
}

const GST_RATES = [0, 5, 12, 18, 28];

const VoucherItemGrid: React.FC<VoucherItemGridProps> = ({ items, onChange, disabled }) => {
  const handleChange = (index: number, field: string, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated);
  };

  const handleRemove = (index: number) => {
    if (items.length <= 1) return;
    onChange(items.filter((_, i) => i !== index));
  };

  const columns = [
    {
      title: '#', width: 40, render: (_: any, __: any, idx: number) => idx + 1,
    },
    {
      title: 'Item', dataIndex: 'itemId', width: 200,
      render: (_: any, __: any, idx: number) => (
        <ItemSelect value={items[idx]?.itemId} onChange={(v) => handleChange(idx, 'itemId', v)} disabled={disabled} />
      ),
    },
    {
      title: 'HSN', width: 100,
      render: (_: any, __: any, idx: number) => (
        <Input value={items[idx]?.hsnCode} onChange={(e) => handleChange(idx, 'hsnCode', e.target.value)} disabled={disabled} size="small" />
      ),
    },
    {
      title: 'Qty', width: 80,
      render: (_: any, __: any, idx: number) => (
        <InputNumber value={items[idx]?.quantity} onChange={(v) => handleChange(idx, 'quantity', v)} min={0.001} disabled={disabled} size="small" style={{ width: '100%' }} />
      ),
    },
    {
      title: 'Rate', width: 100,
      render: (_: any, __: any, idx: number) => (
        <InputNumber value={items[idx]?.rate} onChange={(v) => handleChange(idx, 'rate', v)} min={0} precision={2} disabled={disabled} size="small" style={{ width: '100%' }} />
      ),
    },
    {
      title: 'Disc %', width: 70,
      render: (_: any, __: any, idx: number) => (
        <InputNumber value={items[idx]?.discountPercent} onChange={(v) => handleChange(idx, 'discountPercent', v)} min={0} max={100} disabled={disabled} size="small" style={{ width: '100%' }} />
      ),
    },
    {
      title: 'GST %', width: 80,
      render: (_: any, __: any, idx: number) => (
        <Select value={items[idx]?.gstRate} onChange={(v) => handleChange(idx, 'gstRate', v)} disabled={disabled} size="small" style={{ width: '100%' }}
          options={GST_RATES.map(r => ({ value: r, label: `${r}%` }))} />
      ),
    },
    {
      title: 'Amount', width: 110,
      render: (_: any, __: any, idx: number) => {
        const qty = items[idx]?.quantity || 0;
        const rate = items[idx]?.rate || 0;
        const disc = items[idx]?.discountPercent || 0;
        const taxable = qty * rate * (1 - disc / 100);
        const gst = items[idx]?.gstRate || 0;
        const total = taxable * (1 + gst / 100);
        return <span style={{ fontWeight: 500 }}>{total.toFixed(2)}</span>;
      },
    },
    {
      title: '', width: 40,
      render: (_: any, __: any, idx: number) => (
        <Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleRemove(idx)} disabled={disabled || items.length <= 1} size="small" />
      ),
    },
  ];

  return (
    <Table
      dataSource={items.map((item, i) => ({ ...item, key: i }))}
      columns={columns}
      pagination={false}
      size="small"
      scroll={{ y: 300 }}
    />
  );
};

export default VoucherItemGrid;
