import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Space,
  Typography,
  message,
  Row,
  Col,
} from 'antd';
import { PlusOutlined, EditOutlined, SearchOutlined } from '@ant-design/icons';
import { useCompany } from '../../hooks/useCompany';

const { Title } = Typography;
const { Option } = Select;

interface Ledger {
  id: string;
  ledger_name: string;
  account_group_id: string;
  group_name?: string;
  opening_balance: number;
  opening_balance_type: 'Dr' | 'Cr';
  gstin?: string;
  address?: string;
  city?: string;
  state?: string;
  phone?: string;
  email?: string;
}

interface AccountGroup {
  id: string;
  group_name: string;
  nature: string;
}

const Ledgers: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [accountGroups, setAccountGroups] = useState<AccountGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingLedger, setEditingLedger] = useState<Ledger | null>(null);
  const [searchText, setSearchText] = useState('');
  const [showPartyFields, setShowPartyFields] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    if (companyId) {
      loadLedgers();
      loadAccountGroups();
    }
  }, [companyId]);

  const loadLedgers = async () => {
    setLoading(true);
    try {
      const result = await window.api.getLedgers(userId, companyId);
      setLedgers(result);
    } catch (error) {
      message.error('Failed to load ledgers');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const loadAccountGroups = async () => {
    try {
      const result = await window.api.getAccountGroups(userId, companyId);
      setAccountGroups(result);
    } catch (error) {
      message.error('Failed to load account groups');
      console.error(error);
    }
  };

  const handleCreate = () => {
    setEditingLedger(null);
    setShowPartyFields(false);
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleEdit = (record: Ledger) => {
    setEditingLedger(record);
    form.setFieldsValue({
      ledgerName: record.ledger_name,
      accountGroupId: record.account_group_id,
      openingBalance: record.opening_balance,
      openingBalanceType: record.opening_balance_type,
      gstin: record.gstin,
      address: record.address,
      city: record.city,
      state: record.state,
      phone: record.phone,
      email: record.email,
    });

    // Check if the selected group requires party fields
    const group = accountGroups.find(g => g.id === record.account_group_id);
    const needsPartyFields = group?.group_name === 'Sundry Debtors' ||
                            group?.group_name === 'Sundry Creditors';
    setShowPartyFields(needsPartyFields);

    setIsModalVisible(true);
  };

  const handleAccountGroupChange = (value: string) => {
    const group = accountGroups.find(g => g.id === value);
    const needsPartyFields = group?.group_name === 'Sundry Debtors' ||
                            group?.group_name === 'Sundry Creditors';
    setShowPartyFields(needsPartyFields);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (editingLedger) {
        await window.api.updateLedger(userId, companyId, editingLedger.id, values);
        message.success('Ledger updated successfully');
      } else {
        await window.api.createLedger(userId, companyId, values);
        message.success('Ledger created successfully');
      }

      setIsModalVisible(false);
      form.resetFields();
      loadLedgers();
    } catch (error) {
      message.error('Failed to save ledger');
      console.error(error);
    }
  };

  const filteredLedgers = ledgers.filter(ledger =>
    ledger.ledger_name.toLowerCase().includes(searchText.toLowerCase()) ||
    ledger.group_name?.toLowerCase().includes(searchText.toLowerCase())
  );

  const columns = [
    {
      title: 'Ledger Name',
      dataIndex: 'ledger_name',
      key: 'ledger_name',
      sorter: (a: Ledger, b: Ledger) => a.ledger_name.localeCompare(b.ledger_name),
    },
    {
      title: 'Account Group',
      dataIndex: 'group_name',
      key: 'group_name',
    },
    {
      title: 'Opening Balance',
      key: 'opening_balance',
      render: (record: Ledger) => (
        <span>
          {(record.opening_balance || 0).toFixed(2)} {record.opening_balance_type}
        </span>
      ),
      align: 'right' as const,
    },
    {
      title: 'GSTIN',
      dataIndex: 'gstin',
      key: 'gstin',
    },
    {
      title: 'City',
      dataIndex: 'city',
      key: 'city',
    },
    {
      title: 'Phone',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: Ledger) => (
        <Button
          type="link"
          icon={<EditOutlined />}
          onClick={() => handleEdit(record)}
        >
          Edit
        </Button>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Row justify="space-between" align="middle">
          <Col>
            <Title level={2}>Ledgers</Title>
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleCreate}
            >
              Create Ledger
            </Button>
          </Col>
        </Row>

        <Input
          placeholder="Search ledgers..."
          prefix={<SearchOutlined />}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{ maxWidth: 400 }}
        />

        <Table
          columns={columns}
          dataSource={filteredLedgers}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 10 }}
        />
      </Space>

      <Modal
        title={editingLedger ? 'Edit Ledger' : 'Create Ledger'}
        open={isModalVisible}
        onOk={handleSubmit}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
        }}
        width={700}
        okText={editingLedger ? 'Update' : 'Create'}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            openingBalance: 0,
            openingBalanceType: 'Dr',
          }}
        >
          <Form.Item
            label="Ledger Name"
            name="ledgerName"
            rules={[{ required: true, message: 'Please enter ledger name' }]}
          >
            <Input placeholder="Enter ledger name" />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="Account Group"
                name="accountGroupId"
                rules={[{ required: true, message: 'Please select account group' }]}
              >
                <Select
                  placeholder="Select account group"
                  onChange={handleAccountGroupChange}
                >
                  {accountGroups.map(group => (
                    <Option key={group.id} value={group.id}>
                      {group.group_name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Opening Balance Type"
                name="openingBalanceType"
                rules={[{ required: true }]}
              >
                <Select>
                  <Option value="Dr">Debit (Dr)</Option>
                  <Option value="Cr">Credit (Cr)</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Opening Balance"
            name="openingBalance"
            rules={[{ required: true, message: 'Please enter opening balance' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              precision={2}
              placeholder="0.00"
            />
          </Form.Item>

          {showPartyFields && (
            <>
              <Title level={5} style={{ marginTop: 16, marginBottom: 16 }}>
                Party Details
              </Title>

              <Form.Item
                label="GSTIN"
                name="gstin"
              >
                <Input placeholder="Enter GSTIN" />
              </Form.Item>

              <Form.Item
                label="Address"
                name="address"
              >
                <Input.TextArea rows={2} placeholder="Enter address" />
              </Form.Item>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    label="City"
                    name="city"
                  >
                    <Input placeholder="Enter city" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    label="State"
                    name="state"
                  >
                    <Input placeholder="Enter state" />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    label="Phone"
                    name="phone"
                  >
                    <Input placeholder="Enter phone number" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    label="Email"
                    name="email"
                    rules={[{ type: 'email', message: 'Please enter valid email' }]}
                  >
                    <Input placeholder="Enter email" />
                  </Form.Item>
                </Col>
              </Row>
            </>
          )}
        </Form>
      </Modal>
    </div>
  );
};

export default Ledgers;
