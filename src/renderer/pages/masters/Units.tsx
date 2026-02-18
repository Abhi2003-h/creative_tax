import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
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

interface Unit {
  id: string;
  unit_name: string;
  symbol: string;
  decimal_places: number;
}

const Units: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();

  useEffect(() => {
    if (companyId) {
      loadUnits();
    }
  }, [companyId]);

  const loadUnits = async () => {
    setLoading(true);
    try {
      const result = await window.api.getUnits(userId, companyId);
      setUnits(result);
    } catch (error) {
      message.error('Failed to load units');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingUnit(null);
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleEdit = (record: Unit) => {
    setEditingUnit(record);
    form.setFieldsValue({
      unitName: record.unit_name,
      symbol: record.symbol,
      decimalPlaces: record.decimal_places,
    });
    setIsModalVisible(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (editingUnit) {
        await window.api.updateUnit(userId, companyId, editingUnit.id, values);
        message.success('Unit updated successfully');
      } else {
        await window.api.createUnit(userId, companyId, values);
        message.success('Unit created successfully');
      }

      setIsModalVisible(false);
      form.resetFields();
      loadUnits();
    } catch (error) {
      message.error('Failed to save unit');
      console.error(error);
    }
  };

  const filteredUnits = units.filter(unit =>
    unit.unit_name.toLowerCase().includes(searchText.toLowerCase()) ||
    unit.symbol.toLowerCase().includes(searchText.toLowerCase())
  );

  const columns = [
    {
      title: 'Unit Name',
      dataIndex: 'unit_name',
      key: 'unit_name',
      sorter: (a: Unit, b: Unit) => a.unit_name.localeCompare(b.unit_name),
    },
    {
      title: 'Symbol',
      dataIndex: 'symbol',
      key: 'symbol',
      width: 150,
    },
    {
      title: 'Decimal Places',
      dataIndex: 'decimal_places',
      key: 'decimal_places',
      align: 'center' as const,
      width: 150,
    },
    {
      title: 'Action',
      key: 'action',
      width: 120,
      render: (_: any, record: Unit) => (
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
            <Title level={2}>Units</Title>
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleCreate}
            >
              Create Unit
            </Button>
          </Col>
        </Row>

        <Input
          placeholder="Search units..."
          prefix={<SearchOutlined />}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{ maxWidth: 400 }}
        />

        <Table
          columns={columns}
          dataSource={filteredUnits}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 10 }}
        />
      </Space>

      <Modal
        title={editingUnit ? 'Edit Unit' : 'Create Unit'}
        open={isModalVisible}
        onOk={handleSubmit}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
        }}
        okText={editingUnit ? 'Update' : 'Create'}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            decimalPlaces: 2,
          }}
        >
          <Form.Item
            label="Unit Name"
            name="unitName"
            rules={[{ required: true, message: 'Please enter unit name' }]}
          >
            <Input placeholder="Enter unit name (e.g., Pieces, Kilograms)" />
          </Form.Item>

          <Form.Item
            label="Symbol"
            name="symbol"
            rules={[{ required: true, message: 'Please enter symbol' }]}
          >
            <Input placeholder="Enter symbol (e.g., Pcs, Kg)" />
          </Form.Item>

          <Form.Item
            label="Decimal Places"
            name="decimalPlaces"
            rules={[{ required: true, message: 'Please enter decimal places' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              max={4}
              precision={0}
              placeholder="Number of decimal places"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Units;
