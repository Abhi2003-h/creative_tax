import React, { useState, useEffect } from 'react';
import { Card, Table, Typography, Tag, Button, Space, message, Modal, Form, Input, Select, InputNumber, Alert } from 'antd';
import { CarOutlined, StopOutlined, CheckCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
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

const EWayBill: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [apiConfigured, setApiConfigured] = useState(false);
  const [generating, setGenerating] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState<any>(null);
  const [form] = Form.useForm();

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
      const eligible = data.filter((v: any) => v.total_amount > 50000);
      setVouchers(eligible);
      setApiConfigured(configured);
    } catch (err: any) {
      message.error('Failed to load invoices');
    }
    setLoading(false);
  };

  const openGenerateModal = (record: any) => {
    setSelectedVoucher(record);
    form.resetFields();
    form.setFieldsValue({
      transportMode: 'Road',
      distanceKm: 0,
      vehicleNumber: record.vehicle_number || '',
      transporterName: record.transporter_name || '',
      transporterId: record.transporter_id || '',
    });
    setModalVisible(true);
  };

  const handleGenerate = async () => {
    if (!userId || !companyId || !selectedVoucher) return;
    try {
      const values = await form.validateFields();
      setGenerating(selectedVoucher.id);
      setModalVisible(false);

      const result = await window.api.generateEWB(userId, companyId, selectedVoucher.id, {
        transportMode: values.transportMode,
        vehicleNumber: values.vehicleNumber || '',
        transporterName: values.transporterName || '',
        transporterId: values.transporterId || '',
        distanceKm: values.distanceKm || 0,
      });

      if (result.success) {
        message.success(`E-Way Bill generated: ${result.ewbNumber}`);
        loadData();
      } else {
        message.error(result.error || 'E-Way Bill generation failed');
      }
    } catch (err: any) {
      if (err.errorFields) return; // Form validation error
      message.error(`Error: ${err.message}`);
    }
    setGenerating(null);
  };

  const handleCancel = (voucherId: string, voucherNumber: string) => {
    if (!userId || !companyId) return;
    Modal.confirm({
      title: 'Cancel E-Way Bill?',
      icon: <ExclamationCircleOutlined />,
      content: `This will cancel the E-Way Bill for invoice ${voucherNumber}. This action is reported to the NIC portal.`,
      okText: 'Cancel E-Way Bill',
      okType: 'danger',
      onOk: async () => {
        try {
          const result = await window.api.cancelEWB(userId, companyId, voucherId, 'Cancelled by user');
          if (result.success) {
            message.success('E-Way Bill cancelled');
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
    { title: 'Amount', dataIndex: 'total_amount', width: 130, align: 'right' as const, render: (v: number) => `₹${formatIndian(v)}` },
    { title: 'Vehicle', dataIndex: 'vehicle_number', width: 120, render: (v: string) => v || '-' },
    {
      title: 'E-Way Bill', dataIndex: 'eway_bill_number', width: 150,
      render: (ewb: string, record: any) => ewb
        ? <Space direction="vertical" size={0}>
            <Tag icon={<CheckCircleOutlined />} color="success">{ewb}</Tag>
            {record.eway_bill_valid_upto && <Text type="secondary" style={{ fontSize: 11 }}>Valid: {record.eway_bill_valid_upto}</Text>}
          </Space>
        : <Tag color="default">Not Generated</Tag>,
    },
    {
      title: 'Action', width: 180,
      render: (_: any, record: any) => record.eway_bill_number
        ? <Button size="small" danger icon={<StopOutlined />} onClick={() => handleCancel(record.id, record.voucher_number)}>Cancel</Button>
        : <Button size="small" type="primary" icon={<CarOutlined />}
            loading={generating === record.id}
            disabled={!apiConfigured}
            onClick={() => openGenerateModal(record)}>
            Generate EWB
          </Button>,
    },
  ];

  const generated = vouchers.filter(v => v.eway_bill_number).length;
  const pending = vouchers.length - generated;

  return (
    <Card title={<Title level={4} style={{ margin: 0 }}>E-Way Bill</Title>}>
      {!apiConfigured && (
        <Alert
          type="warning" showIcon style={{ marginBottom: 16 }}
          message="GST API Not Configured"
          description="Set GST API credentials in your .env file to enable E-Way Bill generation. Required: GST_EINVOICE_CLIENT_ID, GST_EINVOICE_CLIENT_SECRET, GST_GSTIN, GST_API_USERNAME, GST_API_PASSWORD."
        />
      )}
      <Space style={{ marginBottom: 16 }}>
        <Tag color="blue">{vouchers.length} Eligible ({'>'}Rs. 50,000)</Tag>
        <Tag color="green">{generated} Generated</Tag>
        <Tag color="orange">{pending} Pending</Tag>
      </Space>
      <Table dataSource={vouchers} columns={columns} loading={loading} rowKey="id" size="small" pagination={{ pageSize: 20 }} />

      <Modal
        title={`Generate E-Way Bill — ${selectedVoucher?.voucher_number || ''}`}
        open={modalVisible}
        onOk={handleGenerate}
        onCancel={() => setModalVisible(false)}
        okText="Generate E-Way Bill"
        width={500}
      >
        <Form form={form} layout="vertical" size="small">
          <Form.Item name="transportMode" label="Transport Mode" rules={[{ required: true }]}>
            <Select>
              <Select.Option value="Road">Road</Select.Option>
              <Select.Option value="Rail">Rail</Select.Option>
              <Select.Option value="Air">Air</Select.Option>
              <Select.Option value="Ship">Ship</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="vehicleNumber" label="Vehicle Number">
            <Input placeholder="e.g. KA01AB1234" style={{ textTransform: 'uppercase' }} />
          </Form.Item>
          <Form.Item name="transporterName" label="Transporter Name">
            <Input placeholder="Transport company name" />
          </Form.Item>
          <Form.Item name="transporterId" label="Transporter GSTIN">
            <Input placeholder="15-digit GSTIN (optional)" maxLength={15} />
          </Form.Item>
          <Form.Item name="distanceKm" label="Approximate Distance (KM)" rules={[{ required: true }]}>
            <InputNumber min={0} max={4000} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};

export default EWayBill;
