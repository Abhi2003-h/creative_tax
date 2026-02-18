import React, { useEffect, useState } from 'react';
import { Table, InputNumber, Select, Typography, Card } from 'antd';
import { useCompany } from '../../hooks/useCompany';

const { Text } = Typography;

interface BillAllocationProps {
  partyLedgerId: string;
  amount: number;
  allocations: any[];
  onChange: (allocations: any[]) => void;
}

const BillAllocation: React.FC<BillAllocationProps> = ({ partyLedgerId, amount, allocations, onChange }) => {
  const { userId, companyId } = useCompany();
  const [outstandingBills, setOutstandingBills] = useState<any[]>([]);

  useEffect(() => {
    if (!userId || !companyId || !partyLedgerId) return;
    // Load outstanding bills for this party
    window.api.getReceivables(userId, companyId).then((bills: any[]) => {
      const partyBills = bills.filter((b: any) => b.party_ledger_id === partyLedgerId);
      setOutstandingBills(partyBills);
    });
  }, [userId, companyId, partyLedgerId]);

  const handleChange = (index: number, field: string, value: any) => {
    const updated = [...allocations];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated);
  };

  const totalAllocated = allocations.reduce((s, a) => s + (a.billAmount || 0), 0);
  const unallocated = amount - totalAllocated;

  const columns = [
    {
      title: 'Type', dataIndex: 'billType', width: 120,
      render: (_: any, __: any, idx: number) => (
        <Select value={allocations[idx]?.billType} onChange={(v) => handleChange(idx, 'billType', v)} size="small" style={{ width: '100%' }}
          options={[
            { value: 'Against Ref', label: 'Against Ref' },
            { value: 'New Ref', label: 'New Ref' },
            { value: 'Advance', label: 'Advance' },
            { value: 'On Account', label: 'On Account' },
          ]}
        />
      ),
    },
    {
      title: 'Bill Name', dataIndex: 'billName', width: 150,
      render: (_: any, __: any, idx: number) => (
        <Select
          showSearch
          value={allocations[idx]?.billName}
          onChange={(v) => handleChange(idx, 'billName', v)}
          size="small"
          style={{ width: '100%' }}
          options={outstandingBills.map(b => ({
            value: b.bill_name,
            label: `${b.bill_name} (${b.outstanding?.toFixed(2)})`,
          }))}
          allowClear
        />
      ),
    },
    {
      title: 'Amount', dataIndex: 'billAmount', width: 120,
      render: (_: any, __: any, idx: number) => (
        <InputNumber value={allocations[idx]?.billAmount} onChange={(v) => handleChange(idx, 'billAmount', v)} min={0} precision={2} size="small" style={{ width: '100%' }} />
      ),
    },
  ];

  return (
    <Card size="small" title="Bill Allocation" extra={<Text type={unallocated === 0 ? 'success' : 'warning'}>Unallocated: {unallocated.toFixed(2)}</Text>}>
      <Table
        dataSource={allocations.map((a, i) => ({ ...a, key: i }))}
        columns={columns}
        pagination={false}
        size="small"
      />
    </Card>
  );
};

export default BillAllocation;
