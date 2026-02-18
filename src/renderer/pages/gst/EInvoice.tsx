import React, { useState, useEffect } from 'react';
import { Card, Table, Typography, Tag, Button, Space, message, Modal, Tooltip, Alert } from 'antd';
import { FileTextOutlined, StopOutlined, CheckCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { useCompany } from '../../hooks/useCompany';

const { Title, Text } = Typography;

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

const EInvoice: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [apiConfigured, setApiConfigured] = useState(false);
  const [generating, setGenerating] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !companyId) return;
    loadData();
  }, [userId, companyId]);

  const loadData = async () => {
    if (!userId || !companyId) return;
    setLoading(true);
    try {
      const [data, configured] = await Promise.all([
        window.api.getVouchers(userId, companyId, { voucherTypeCode: 'SALES' }),
        window.api.isGSTAPIConfigured(),
      ]);
      const eligible = data.filter((v: any) => v.gst_invoice_type === 'B2B' || v.party_ledger_id);
      setVouchers(eligible);
      setApiConfigured(configured);
    } catch (err: any) {
      message.error('Failed to load invoices');
    }
    setLoading(false);
  };

  const handleGenerateIRN = async (voucherId: string) => {
    if (!userId || !companyId) return;
    setGenerating(voucherId);
    try {
      const result = await window.api.generateIRN(userId, companyId, voucherId);
      if (result.success) {
        message.success(`IRN generated: ${result.irn?.substring(0, 20)}...`);
        loadData();
      } else {
        message.error(result.error || 'IRN generation failed');
      }
    } catch (err: any) {
      message.error(`Error: ${err.message}`);
    }
    setGenerating(null);
  };

  const handleCancelIRN = (voucherId: string, voucherNumber: string) => {
    if (!userId || !companyId) return;
    Modal.confirm({
      title: 'Cancel E-Invoice IRN?',
      icon: <ExclamationCircleOutlined />,
      content: `This will cancel the IRN for invoice ${voucherNumber}. This action is reported to the GST portal and cannot be undone.`,
      okText: 'Cancel IRN',
      okType: 'danger',
      onOk: async () => {
        try {
          const result = await window.api.cancelIRN(userId, companyId, voucherId, 'Cancelled by user');
          if (result.success) {
            message.success('IRN cancelled successfully');
            loadData();
          } else {
            message.error(result.error || 'Cancel failed');
          }
        } catch (err: any) {
          message.error(`Error: ${err.message}`);
        }
      },
    });
  };

  const columns = [
    { title: 'Invoice No.', dataIndex: 'voucher_number', width: 120 },
    { title: 'Date', dataIndex: 'voucher_date', width: 100 },
    { title: 'Party', dataIndex: 'party_name', ellipsis: true },
    { title: 'GSTIN', dataIndex: 'party_gstin', width: 160, render: (v: string) => v || <Text type="secondary">N/A</Text> },
    { title: 'Amount', dataIndex: 'total_amount', width: 130, align: 'right' as const, render: (v: number) => `₹${formatIndian(v)}` },
    {
      title: 'IRN Status', dataIndex: 'einvoice_irn', width: 130,
      render: (irn: string) => irn
        ? <Tag icon={<CheckCircleOutlined />} color="success">Generated</Tag>
        : <Tag color="default">Pending</Tag>,
    },
    {
      title: 'IRN', dataIndex: 'einvoice_irn', width: 160,
      render: (irn: string) => irn
        ? <Tooltip title={irn}><Text copyable={{ text: irn }} type="secondary">{irn.substring(0, 16)}...</Text></Tooltip>
        : '-',
    },
    {
      title: 'Action', width: 180,
      render: (_: any, record: any) => record.einvoice_irn
        ? <Button size="small" danger icon={<StopOutlined />} onClick={() => handleCancelIRN(record.id, record.voucher_number)}>Cancel IRN</Button>
        : <Button size="small" type="primary" icon={<FileTextOutlined />}
            loading={generating === record.id}
            disabled={!apiConfigured}
            onClick={() => handleGenerateIRN(record.id)}>
            Generate IRN
          </Button>,
    },
  ];

  const generated = vouchers.filter(v => v.einvoice_irn).length;
  const pending = vouchers.length - generated;

  return (
    <Card title={<Title level={4} style={{ margin: 0 }}>E-Invoice</Title>}>
      {!apiConfigured && (
        <Alert
          type="warning" showIcon style={{ marginBottom: 16 }}
          message="GST API Not Configured"
          description="Set GST_EINVOICE_CLIENT_ID, GST_EINVOICE_CLIENT_SECRET, GST_GSTIN, GST_API_USERNAME, and GST_API_PASSWORD in your .env file to enable E-Invoice generation."
        />
      )}
      <Space style={{ marginBottom: 16 }}>
        <Tag color="blue">{vouchers.length} Eligible Invoices</Tag>
        <Tag color="green">{generated} IRN Generated</Tag>
        <Tag color="orange">{pending} Pending</Tag>
      </Space>
      <Table dataSource={vouchers} columns={columns} loading={loading} rowKey="id" size="small" pagination={{ pageSize: 20 }} />
    </Card>
  );
};

export default EInvoice;
