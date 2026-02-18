import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  Typography,
  message,
  Row,
  Col,
} from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useCompany } from '../../hooks/useCompany';

const { Title } = Typography;
const { Option } = Select;

interface ItemGroup {
  id: string;
  group_name: string;
  parent_group_id?: string;
  hsn_code?: string;
  gst_rate?: number;
  level?: number;
}

const GST_RATES = [0, 5, 12, 18, 28];

const ItemGroups: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [itemGroups, setItemGroups] = useState<ItemGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ItemGroup | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    if (companyId) {
      loadItemGroups();
    }
  }, [companyId]);

  const loadItemGroups = async () => {
    setLoading(true);
    try {
      const result = await window.api.getItemGroups(userId, companyId);
      setItemGroups(result);
    } catch (error) {
      message.error('Failed to load item groups');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingGroup(null);
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleEdit = (record: ItemGroup) => {
    setEditingGroup(record);
    form.setFieldsValue({
      groupName: record.group_name,
      parentGroupId: record.parent_group_id,
      hsnCode: record.hsn_code,
      gstRate: record.gst_rate,
    });
    setIsModalVisible(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (editingGroup) {
        await window.api.updateItemGroup(userId, companyId, editingGroup.id, values);
        message.success('Item group updated successfully');
      } else {
        await window.api.createItemGroup(userId, companyId, values);
        message.success('Item group created successfully');
      }

      setIsModalVisible(false);
      form.resetFields();
      loadItemGroups();
    } catch (error) {
      message.error('Failed to save item group');
      console.error(error);
    }
  };

  const buildHierarchy = (groups: ItemGroup[], parentId: string | null = null, level: number = 0): ItemGroup[] => {
    const result: ItemGroup[] = [];
    const children = groups.filter(g =>
      parentId === null ? !g.parent_group_id : g.parent_group_id === parentId
    );

    children.forEach(child => {
      result.push({ ...child, level });
      result.push(...buildHierarchy(groups, child.id, level + 1));
    });

    return result;
  };

  const hierarchicalGroups = buildHierarchy(itemGroups);

  const parentNameMap = new Map(itemGroups.map(g => [g.id, g.group_name]));

  const columns = [
    {
      title: 'Group Name',
      dataIndex: 'group_name',
      key: 'group_name',
      render: (text: string, record: ItemGroup) => (
        <span style={{ paddingLeft: `${(record.level || 0) * 20}px` }}>
          {(record.level || 0) > 0 && '└─ '}
          {text}
        </span>
      ),
    },
    {
      title: 'Parent Group',
      key: 'parent_group_id',
      render: (_: any, record: ItemGroup) => record.parent_group_id ? (parentNameMap.get(record.parent_group_id) || '-') : '-',
    },
    {
      title: 'HSN Code',
      dataIndex: 'hsn_code',
      key: 'hsn_code',
      render: (text: string) => text || '-',
    },
    {
      title: 'GST Rate',
      dataIndex: 'gst_rate',
      key: 'gst_rate',
      render: (rate: number | undefined) => rate !== undefined && rate !== null ? `${rate}%` : '-',
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: ItemGroup) => (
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
            <Title level={2}>Item Groups</Title>
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleCreate}
            >
              Create Item Group
            </Button>
          </Col>
        </Row>

        <Table
          columns={columns}
          dataSource={hierarchicalGroups}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 20 }}
        />
      </Space>

      <Modal
        title={editingGroup ? 'Edit Item Group' : 'Create Item Group'}
        open={isModalVisible}
        onOk={handleSubmit}
        onCancel={() => {
          setIsModalVisible(false);
          form.resetFields();
        }}
        okText={editingGroup ? 'Update' : 'Create'}
      >
        <Form
          form={form}
          layout="vertical"
        >
          <Form.Item
            label="Group Name"
            name="groupName"
            rules={[{ required: true, message: 'Please enter group name' }]}
          >
            <Input placeholder="Enter group name" />
          </Form.Item>

          <Form.Item
            label="Parent Group"
            name="parentGroupId"
          >
            <Select
              placeholder="Select parent group (optional)"
              allowClear
            >
              {itemGroups
                .filter(g => editingGroup ? g.id !== editingGroup.id : true)
                .map(group => (
                  <Option key={group.id} value={group.id}>
                    {group.group_name}
                  </Option>
                ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="HSN Code"
            name="hsnCode"
          >
            <Input placeholder="Enter HSN code (optional)" />
          </Form.Item>

          <Form.Item
            label="GST Rate"
            name="gstRate"
          >
            <Select placeholder="Select GST rate (optional)" allowClear>
              {GST_RATES.map(rate => (
                <Option key={rate} value={rate}>
                  {rate}%
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ItemGroups;
