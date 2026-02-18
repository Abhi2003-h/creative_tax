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

interface Item {
  id: string;
  item_name: string;
  item_code: string;
  item_group_id: string;
  group_name?: string;
  hsn_code?: string;
  gst_rate: number;
  unit_id: string;
  unit_symbol?: string;
  purchase_rate: number;
  sales_rate: number;
  opening_stock: number;
  opening_value: number;
}

interface ItemGroup {
  id: string;
  group_name: string;
}

interface Unit {
  id: string;
  unit_name: string;
  symbol: string;
}

const GST_RATES = [0, 5, 12, 18, 28];

const Items: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [items, setItems] = useState<Item[]>([]);
  const [itemGroups, setItemGroups] = useState<ItemGroup[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();

  useEffect(() => {
    if (companyId) {
      loadItems();
      loadItemGroups();
      loadUnits();
    }
  }, [companyId]);

  const loadItems = async () => {
    setLoading(true);
    try {
      const result = await window.api.getItems(userId, companyId);
      setItems(result);
    } catch (error) {
      message.error('Failed to load items');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const loadItemGroups = async () => {
    try {
      const result = await window.api.getItemGroups(userId, companyId);
      setItemGroups(result);
    } catch (error) {
      message.error('Failed to load item groups');
      console.error(error);
    }
  };

  const loadUnits = async () => {
    try {
      const result = await window.api.getUnits(userId, companyId);
      setUnits(result);
    } catch (error) {
      message.error('Failed to load units');
      console.error(error);
    }
  };

  const handleCreate = () => {
    setEditingItem(null);
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleEdit = (record: Item) => {
    setEditingItem(record);
    form.setFieldsValue({
      itemName: record.item_name,
      itemCode: record.item_code,
      itemGroupId: record.item_group_id,
      hsnCode: record.hsn_code,
      gstRate: record.gst_rate,
      unitId: record.unit_id,
      purchaseRate: record.purchase_rate,
      salesRate: record.sales_rate,
      openingStock: record.opening_stock,
      openingValue: record.opening_value,
    });
    setIsModalVisible(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (editingItem) {
        await window.api.updateItem(userId, companyId, editingItem.id, values);
        message.success('Item updated successfully');
      } else {
        await window.api.createItem(userId, companyId, values);
        message.success('Item created successfully');
      }

      setIsModalVisible(false);
      form.resetFields();
      loadItems();
    } catch (error) {
      message.error('Failed to save item');
      console.error(error);
    }
  };

  const filteredItems = items.filter(item =>
    item.item_name.toLowerCase().includes(searchText.toLowerCase()) ||
    (item.item_code || '').toLowerCase().includes(searchText.toLowerCase()) ||
    item.hsn_code?.toLowerCase().includes(searchText.toLowerCase())
  );

  const columns = [
    {
      title: 'Item Code',
      dataIndex: 'item_code',
      key: 'item_code',
      width: 120,
    },
    {
      title: 'Item Name',
      dataIndex: 'item_name',
      key: 'item_name',
      sorter: (a: Item, b: Item) => a.item_name.localeCompare(b.item_name),
    },
    {
      title: 'Item Group',
      dataIndex: 'group_name',
      key: 'group_name',
    },
    {
      title: 'HSN Code',
      dataIndex: 'hsn_code',
      key: 'hsn_code',
      width: 100,
    },
    {
      title: 'GST Rate',
      dataIndex: 'gst_rate',
      key: 'gst_rate',
      render: (rate: number) => `${rate}%`,
      width: 100,
    },
    {
      title: 'Unit',
      dataIndex: 'unit_symbol',
      key: 'unit_symbol',
      width: 80,
    },
    {
      title: 'Purchase Rate',
      dataIndex: 'purchase_rate',
      key: 'purchase_rate',
      render: (value: number) => (value || 0).toFixed(2),
      align: 'right' as const,
      width: 120,
    },
    {
      title: 'Sales Rate',
      dataIndex: 'sales_rate',
      key: 'sales_rate',
      render: (value: number) => (value || 0).toFixed(2),
      align: 'right' as const,
      width: 120,
    },
    {
      title: 'Opening Stock',
      dataIndex: 'opening_stock',
      key: 'opening_stock',
      align: 'right' as const,
      width: 120,
    },
    {
      title: 'Action',
      key: 'action',
      fixed: 'right' as const,
      width: 100,
      render: (_: any, record: Item) => (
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
            <Title level={2}>Items</Title>
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleCreate}
            >
              Create Item
            </Button>
          </Col>
        </Row>

        <Input
          placeholder="Search items by name, code, or HSN..."
          prefix={<SearchOutlined />}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{ maxWidth: 400 }}
        />

        <Table
          columns={columns}
          dataSource={filteredItems}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1200 }}
        />
      </Space>

      <Modal
        title={editingItem ? 'Edit Item' : 'Create Item'}
        open={isModalVisible}
        onOk={handleSubmit}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
        }}
        width={800}
        okText={editingItem ? 'Update' : 'Create'}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            gstRate: 18,
            purchaseRate: 0,
            salesRate: 0,
            openingStock: 0,
            openingValue: 0,
          }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="Item Name"
                name="itemName"
                rules={[{ required: true, message: 'Please enter item name' }]}
              >
                <Input placeholder="Enter item name" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Item Code"
                name="itemCode"
                rules={[{ required: true, message: 'Please enter item code' }]}
              >
                <Input placeholder="Enter item code" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="Item Group"
                name="itemGroupId"
                rules={[{ required: true, message: 'Please select item group' }]}
              >
                <Select placeholder="Select item group">
                  {itemGroups.map(group => (
                    <Option key={group.id} value={group.id}>
                      {group.group_name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Unit"
                name="unitId"
                rules={[{ required: true, message: 'Please select unit' }]}
              >
                <Select placeholder="Select unit">
                  {units.map(unit => (
                    <Option key={unit.id} value={unit.id}>
                      {unit.unit_name} ({unit.symbol})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="HSN Code"
                name="hsnCode"
              >
                <Input placeholder="Enter HSN code" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="GST Rate"
                name="gstRate"
                rules={[{ required: true, message: 'Please select GST rate' }]}
              >
                <Select placeholder="Select GST rate">
                  {GST_RATES.map(rate => (
                    <Option key={rate} value={rate}>
                      {rate}%
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="Purchase Rate"
                name="purchaseRate"
                rules={[{ required: true, message: 'Please enter purchase rate' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  precision={2}
                  placeholder="0.00"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Sales Rate"
                name="salesRate"
                rules={[{ required: true, message: 'Please enter sales rate' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  precision={2}
                  placeholder="0.00"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="Opening Stock"
                name="openingStock"
                rules={[{ required: true, message: 'Please enter opening stock' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  precision={2}
                  placeholder="0.00"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="Opening Value"
                name="openingValue"
                rules={[{ required: true, message: 'Please enter opening value' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  precision={2}
                  placeholder="0.00"
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
};

export default Items;
