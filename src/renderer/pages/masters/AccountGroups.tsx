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
  Tag,
} from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useCompany } from '../../hooks/useCompany';

const { Title } = Typography;
const { Option } = Select;

interface AccountGroup {
  id: string;
  group_name: string;
  parent_group_id?: string;
  nature: 'Asset' | 'Liability' | 'Income' | 'Expense';
  level?: number;
}

const AccountGroups: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [accountGroups, setAccountGroups] = useState<AccountGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingGroup, setEditingGroup] = useState<AccountGroup | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    if (companyId) {
      loadAccountGroups();
    }
  }, [companyId]);

  const loadAccountGroups = async () => {
    setLoading(true);
    try {
      const result = await window.api.getAccountGroups(userId, companyId);
      setAccountGroups(result);
    } catch (error) {
      message.error('Failed to load account groups');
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

  const handleEdit = (record: AccountGroup) => {
    setEditingGroup(record);
    form.setFieldsValue({
      groupName: record.group_name,
      parentGroupId: record.parent_group_id,
      nature: record.nature,
    });
    setIsModalVisible(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (editingGroup) {
        await window.api.updateAccountGroup(userId, companyId, editingGroup.id, values);
        message.success('Account group updated successfully');
      } else {
        await window.api.createAccountGroup(userId, companyId, values);
        message.success('Account group created successfully');
      }

      setIsModalVisible(false);
      form.resetFields();
      loadAccountGroups();
    } catch (error) {
      message.error('Failed to save account group');
      console.error(error);
    }
  };

  const getNatureColor = (nature: string) => {
    switch (nature) {
      case 'Asset':
        return 'blue';
      case 'Liability':
        return 'red';
      case 'Income':
        return 'green';
      case 'Expense':
        return 'orange';
      default:
        return 'default';
    }
  };

  const buildHierarchy = (groups: AccountGroup[], parentId: string | null = null, level: number = 0): AccountGroup[] => {
    const result: AccountGroup[] = [];
    const children = groups.filter(g =>
      parentId === null ? !g.parent_group_id : g.parent_group_id === parentId
    );

    children.forEach(child => {
      result.push({ ...child, level });
      result.push(...buildHierarchy(groups, child.id, level + 1));
    });

    return result;
  };

  const hierarchicalGroups = buildHierarchy(accountGroups);

  const parentNameMap = new Map(accountGroups.map(g => [g.id, g.group_name]));

  const columns = [
    {
      title: 'Group Name',
      dataIndex: 'group_name',
      key: 'group_name',
      render: (text: string, record: AccountGroup) => (
        <span style={{ paddingLeft: `${(record.level || 0) * 20}px` }}>
          {(record.level || 0) > 0 && '└─ '}
          {text}
        </span>
      ),
    },
    {
      title: 'Parent Group',
      key: 'parent_group_id',
      render: (_: any, record: AccountGroup) => record.parent_group_id ? (parentNameMap.get(record.parent_group_id) || '-') : '-',
    },
    {
      title: 'Nature',
      dataIndex: 'nature',
      key: 'nature',
      render: (nature: string) => (
        <Tag color={getNatureColor(nature)}>{nature}</Tag>
      ),
      filters: [
        { text: 'Asset', value: 'Asset' },
        { text: 'Liability', value: 'Liability' },
        { text: 'Income', value: 'Income' },
        { text: 'Expense', value: 'Expense' },
      ],
      onFilter: (value: any, record: AccountGroup) => record.nature === value,
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: AccountGroup) => (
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
            <Title level={2}>Account Groups</Title>
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleCreate}
            >
              Create Account Group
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
        title={editingGroup ? 'Edit Account Group' : 'Create Account Group'}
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
              {accountGroups
                .filter(g => editingGroup ? g.id !== editingGroup.id : true)
                .map(group => (
                  <Option key={group.id} value={group.id}>
                    {group.group_name}
                  </Option>
                ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="Nature"
            name="nature"
            rules={[{ required: true, message: 'Please select nature' }]}
          >
            <Select placeholder="Select nature">
              <Option value="Asset">Asset</Option>
              <Option value="Liability">Liability</Option>
              <Option value="Income">Income</Option>
              <Option value="Expense">Expense</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default AccountGroups;
