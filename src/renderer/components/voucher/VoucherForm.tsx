import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Space, Table, message, Card, Row, Col, InputNumber, Select, Divider } from 'antd';
import { PlusOutlined, DeleteOutlined, SaveOutlined } from '@ant-design/icons';
import { useCompany } from '../../hooks/useCompany';
import LedgerSelect from '../common/LedgerSelect';
import ItemSelect from '../common/ItemSelect';
import AmountInput from '../common/AmountInput';

interface VoucherFormProps {
  voucherTypeCode: string;
  onSave?: (voucherId: string) => void;
}

const VoucherForm: React.FC<VoucherFormProps> = ({ voucherTypeCode, onSave }) => {
  const { userId, companyId } = useCompany();
  const [form] = Form.useForm();
  const [voucherType, setVoucherType] = useState<any>(null);
  const [items, setItems] = useState<any[]>([{ key: 1 }]);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([{ key: 1 }]);
  const [saving, setSaving] = useState(false);

  const isStockVoucher = ['SALES', 'PURCHASE', 'CREDIT_NOTE', 'DEBIT_NOTE'].includes(voucherTypeCode);
  const isManualEntry = ['PAYMENT', 'RECEIPT', 'CONTRA', 'JOURNAL'].includes(voucherTypeCode);

  useEffect(() => {
    if (!userId || !companyId) return;
    window.api.getVoucherTypes(userId, companyId).then((types: any[]) => {
      const vt = types.find((t: any) => t.type_code === voucherTypeCode);
      setVoucherType(vt);
    }).catch((err: any) => {
      console.error('Failed to load voucher types:', err);
    });
  }, [userId, companyId, voucherTypeCode]);

  const handleItemChange = (index: number, field: string, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };

    // Auto-fill when item is selected
    if (field === 'itemId' && value) {
      window.api.getItemById(userId, companyId, value).then((item: any) => {
        if (item) {
          newItems[index] = {
            ...newItems[index],
            hsnCode: item.hsn_code,
            gstRate: item.gst_rate,
            cessRate: item.cess_rate || 0,
            unitId: item.unit_id,
            rate: voucherTypeCode === 'SALES' ? item.sales_rate : item.purchase_rate,
          };
          setItems([...newItems]);
        }
      });
    }

    setItems(newItems);
  };

  const addItem = () => {
    setItems([...items, { key: items.length + 1 }]);
  };

  const removeItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleLedgerEntryChange = (index: number, field: string, value: any) => {
    const newEntries = [...ledgerEntries];
    newEntries[index] = { ...newEntries[index], [field]: value };
    setLedgerEntries(newEntries);
  };

  const addLedgerEntry = () => {
    setLedgerEntries([...ledgerEntries, { key: ledgerEntries.length + 1 }]);
  };

  const removeLedgerEntry = (index: number) => {
    if (ledgerEntries.length <= 1) return;
    setLedgerEntries(ledgerEntries.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!userId || !companyId || !voucherType) return;
    try {
      const values = await form.validateFields();
      setSaving(true);

      const input: any = {
        voucherTypeId: voucherType.id,
        voucherDate: values.voucherDate || new Date().toISOString().split('T')[0],
        partyLedgerId: values.partyLedgerId,
        referenceNumber: values.referenceNumber,
        narration: values.narration,
        placeOfSupply: values.placeOfSupply,
      };

      if (isStockVoucher) {
        input.items = items.filter(i => i.itemId).map(i => ({
          itemId: i.itemId,
          quantity: i.quantity || 1,
          unitId: i.unitId,
          rate: i.rate || 0,
          discountPercent: i.discountPercent || 0,
          hsnCode: i.hsnCode || '',
          gstRate: i.gstRate || 0,
          cessRate: i.cessRate || 0,
        }));
      }

      if (isManualEntry) {
        input.manualLedgerEntries = ledgerEntries.filter(e => e.ledgerId).map(e => ({
          ledgerId: e.ledgerId,
          debitAmount: e.debitAmount || 0,
          creditAmount: e.creditAmount || 0,
        }));
      }

      const voucherId = await window.api.saveVoucher(userId, companyId, input);
      message.success('Voucher saved successfully');
      form.resetFields();
      setItems([{ key: 1 }]);
      setLedgerEntries([{ key: 1 }]);
      onSave?.(voucherId);
    } catch (err: any) {
      message.error(err.message || 'Failed to save voucher');
    } finally {
      setSaving(false);
    }
  };

  const itemColumns = [
    {
      title: 'Item', dataIndex: 'itemId', width: 200,
      render: (_: any, __: any, idx: number) => (
        <ItemSelect value={items[idx]?.itemId} onChange={(v) => handleItemChange(idx, 'itemId', v)} />
      ),
    },
    {
      title: 'HSN', dataIndex: 'hsnCode', width: 100,
      render: (_: any, __: any, idx: number) => (
        <Input value={items[idx]?.hsnCode} onChange={(e) => handleItemChange(idx, 'hsnCode', e.target.value)} />
      ),
    },
    {
      title: 'Qty', dataIndex: 'quantity', width: 80,
      render: (_: any, __: any, idx: number) => (
        <InputNumber value={items[idx]?.quantity} onChange={(v) => handleItemChange(idx, 'quantity', v)} min={0.01} style={{ width: '100%' }} />
      ),
    },
    {
      title: 'Rate', dataIndex: 'rate', width: 100,
      render: (_: any, __: any, idx: number) => (
        <InputNumber value={items[idx]?.rate} onChange={(v) => handleItemChange(idx, 'rate', v)} min={0} precision={2} style={{ width: '100%' }} />
      ),
    },
    {
      title: 'GST %', dataIndex: 'gstRate', width: 80,
      render: (_: any, __: any, idx: number) => (
        <Select value={items[idx]?.gstRate} onChange={(v) => handleItemChange(idx, 'gstRate', v)} style={{ width: '100%' }}
          options={[0, 5, 12, 18, 28].map(r => ({ value: r, label: `${r}%` }))} />
      ),
    },
    {
      title: 'Amount', width: 120,
      render: (_: any, __: any, idx: number) => {
        const qty = items[idx]?.quantity || 0;
        const rate = items[idx]?.rate || 0;
        return <span>{(qty * rate).toFixed(2)}</span>;
      },
    },
    {
      title: '', width: 40,
      render: (_: any, __: any, idx: number) => (
        <Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeItem(idx)} disabled={items.length <= 1} />
      ),
    },
  ];

  const ledgerColumns = [
    {
      title: 'Ledger', dataIndex: 'ledgerId', width: 250,
      render: (_: any, __: any, idx: number) => (
        <LedgerSelect value={ledgerEntries[idx]?.ledgerId} onChange={(v) => handleLedgerEntryChange(idx, 'ledgerId', v)} />
      ),
    },
    {
      title: 'Debit', dataIndex: 'debitAmount', width: 150,
      render: (_: any, __: any, idx: number) => (
        <AmountInput value={ledgerEntries[idx]?.debitAmount} onChange={(v) => handleLedgerEntryChange(idx, 'debitAmount', v)} />
      ),
    },
    {
      title: 'Credit', dataIndex: 'creditAmount', width: 150,
      render: (_: any, __: any, idx: number) => (
        <AmountInput value={ledgerEntries[idx]?.creditAmount} onChange={(v) => handleLedgerEntryChange(idx, 'creditAmount', v)} />
      ),
    },
    {
      title: '', width: 40,
      render: (_: any, __: any, idx: number) => (
        <Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeLedgerEntry(idx)} disabled={ledgerEntries.length <= 1} />
      ),
    },
  ];

  return (
    <Card title={`${voucherType?.type_name || voucherTypeCode} Voucher`}>
      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col span={6}>
            <Form.Item label="Date" name="voucherDate" rules={[{ required: true }]}>
              <Input type="date" />
            </Form.Item>
          </Col>
          {!isManualEntry && (
            <Col span={8}>
              <Form.Item label="Party" name="partyLedgerId">
                <LedgerSelect filters={{ isParty: true }} />
              </Form.Item>
            </Col>
          )}
          <Col span={6}>
            <Form.Item label="Reference No." name="referenceNumber">
              <Input />
            </Form.Item>
          </Col>
        </Row>

        {isStockVoucher && (
          <>
            <Divider orientation="left">Items</Divider>
            <Table
              dataSource={items}
              columns={itemColumns}
              pagination={false}
              size="small"
              rowKey="key"
              footer={() => (
                <Button type="dashed" onClick={addItem} icon={<PlusOutlined />} block>Add Item</Button>
              )}
            />
          </>
        )}

        {isManualEntry && (
          <>
            <Divider orientation="left">Ledger Entries</Divider>
            <Table
              dataSource={ledgerEntries}
              columns={ledgerColumns}
              pagination={false}
              size="small"
              rowKey="key"
              footer={() => (
                <Button type="dashed" onClick={addLedgerEntry} icon={<PlusOutlined />} block>Add Entry</Button>
              )}
            />
          </>
        )}

        <Form.Item label="Narration" name="narration" style={{ marginTop: 16 }}>
          <Input.TextArea rows={2} />
        </Form.Item>

        <Space>
          <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={saving}>
            Save Voucher
          </Button>
        </Space>
      </Form>
    </Card>
  );
};

export default VoucherForm;
