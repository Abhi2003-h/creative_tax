import React from 'react';
import { Button, Modal, Typography, Table, Divider, Space, Row, Col } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

interface VoucherPrintProps {
  voucher: any;
  companyInfo?: any;
  visible: boolean;
  onClose: () => void;
}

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

const VoucherPrint: React.FC<VoucherPrintProps> = ({ voucher, companyInfo, visible, onClose }) => {
  if (!voucher) return null;

  const handlePrint = () => {
    window.print();
  };

  const itemColumns = [
    { title: '#', render: (_: any, __: any, idx: number) => idx + 1, width: 40 },
    { title: 'Item', dataIndex: 'item_name' },
    { title: 'HSN', dataIndex: 'hsn_code', width: 80 },
    { title: 'Qty', dataIndex: 'quantity', width: 60, render: (v: number) => v?.toFixed(2) },
    { title: 'Unit', dataIndex: 'unit_symbol', width: 50 },
    { title: 'Rate', dataIndex: 'rate', width: 80, render: (v: number) => formatIndian(v) },
    { title: 'Taxable', dataIndex: 'taxable_amount', width: 100, render: (v: number) => formatIndian(v) },
    { title: 'GST %', dataIndex: 'gst_rate', width: 60 },
    { title: 'Amount', dataIndex: 'line_total', width: 100, render: (v: number) => formatIndian(v) },
  ];

  return (
    <Modal open={visible} onCancel={onClose} width={800} footer={[
      <Button key="print" type="primary" icon={<PrinterOutlined />} onClick={handlePrint}>Print</Button>,
      <Button key="close" onClick={onClose}>Close</Button>,
    ]}>
      <div className="print-area" style={{ padding: 16 }}>
        {companyInfo && (
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <Title level={4}>{companyInfo.company_name}</Title>
            <Text type="secondary">{companyInfo.address_line1} {companyInfo.city} {companyInfo.state} {companyInfo.pincode}</Text>
            <br />
            {companyInfo.gstin && <Text>GSTIN: {companyInfo.gstin}</Text>}
          </div>
        )}

        <Divider />

        <Row justify="space-between">
          <Col><Text strong>{voucher.type_name}</Text></Col>
          <Col><Text>No: {voucher.voucher_number}</Text></Col>
          <Col><Text>Date: {voucher.voucher_date}</Text></Col>
        </Row>

        {voucher.party_name && (
          <Row style={{ marginTop: 8 }}>
            <Col><Text>Party: <Text strong>{voucher.party_name}</Text></Text></Col>
          </Row>
        )}

        <Divider />

        {voucher.items && voucher.items.length > 0 && (
          <Table dataSource={voucher.items} columns={itemColumns} pagination={false} size="small" rowKey="id" />
        )}

        <div style={{ marginTop: 16, textAlign: 'right' }}>
          <Space direction="vertical" align="end">
            <Text>Subtotal: {formatIndian(voucher.taxable_amount)}</Text>
            {voucher.cgst_amount > 0 && <Text>CGST: {formatIndian(voucher.cgst_amount)}</Text>}
            {voucher.sgst_amount > 0 && <Text>SGST: {formatIndian(voucher.sgst_amount)}</Text>}
            {voucher.igst_amount > 0 && <Text>IGST: {formatIndian(voucher.igst_amount)}</Text>}
            {voucher.cess_amount > 0 && <Text>Cess: {formatIndian(voucher.cess_amount)}</Text>}
            {voucher.round_off !== 0 && <Text>Round Off: {formatIndian(voucher.round_off)}</Text>}
            <Title level={5}>Total: {formatIndian(voucher.total_amount)}</Title>
          </Space>
        </div>

        {voucher.narration && (
          <>
            <Divider />
            <Text type="secondary">Narration: {voucher.narration}</Text>
          </>
        )}
      </div>
    </Modal>
  );
};

export default VoucherPrint;
