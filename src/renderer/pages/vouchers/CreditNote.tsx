import React, { useState, useEffect } from 'react';
import { Card, Table, Space, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import VoucherForm from '../../components/voucher/VoucherForm';
import { useCompany } from '../../hooks/useCompany';

const { Title } = Typography;

interface CreditNoteVoucher {
  voucher_id: number;
  voucher_number: string;
  voucher_date: string;
  party_name: string;
  total_amount: number;
}

const CreditNote: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [vouchers, setVouchers] = useState<CreditNoteVoucher[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const columns: ColumnsType<CreditNoteVoucher> = [
    {
      title: 'Voucher Number',
      dataIndex: 'voucher_number',
      key: 'voucher_number',
    },
    {
      title: 'Date',
      dataIndex: 'voucher_date',
      key: 'voucher_date',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: 'Party Name',
      dataIndex: 'party_name',
      key: 'party_name',
    },
    {
      title: 'Total Amount',
      dataIndex: 'total_amount',
      key: 'total_amount',
      align: 'right',
      render: (amount: number) => `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    },
  ];

  const loadVouchers = async () => {
    if (!userId || !companyId) return;

    setLoading(true);
    try {
      const result = await window.api.getVouchers(userId, companyId, {
        voucherTypeCode: 'CREDIT_NOTE',
        limit: 20,
      });
      setVouchers(result || []);
    } catch (error) {
      message.error('Failed to load credit note vouchers');
      console.error('Error loading credit note vouchers:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVouchers();
  }, [userId, companyId]);

  const handleVoucherSaved = () => {
    message.success('Credit note voucher saved successfully');
    loadVouchers();
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card>
        <Title level={3}>Credit Note Voucher</Title>
        <VoucherForm voucherTypeCode="CREDIT_NOTE" onSave={handleVoucherSaved} />
      </Card>

      <Card title="Recent Credit Note Vouchers">
        <Table
          columns={columns}
          dataSource={vouchers}
          rowKey="voucher_id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>
    </Space>
  );
};

export default CreditNote;
