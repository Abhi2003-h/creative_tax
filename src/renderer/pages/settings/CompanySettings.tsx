import React, { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Select,
  message,
  Typography,
  Space,
  Row,
  Col,
} from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import StateSelect from '../../components/common/StateSelect';
import { useCompany } from '../../hooks/useCompany';
import { useAppStore } from '../../store/app.store';

const { Title } = Typography;
const { Option } = Select;
const { TextArea } = Input;

interface CompanyInfo {
  companyName: string;
  gstin?: string;
  pan?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  phone?: string;
  email?: string;
  website?: string;
  gstRegistrationType?: string;
}

const CompanySettings: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadCompanyInfo();
  }, [userId, companyId]);

  const loadCompanyInfo = async () => {
    try {
      setLoading(true);
      const data = await window.api.getCompanyInfo(userId, companyId);
      form.setFieldsValue(data);
    } catch (error) {
      message.error('Failed to load company information');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (values: CompanyInfo) => {
    try {
      setSaving(true);
      await window.api.updateCompanyInfo(userId, companyId, values);
      message.success('Company information updated successfully');
    } catch (error) {
      message.error('Failed to update company information');
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>Company Settings</Title>

      <Card loading={loading}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
          autoComplete="off"
        >
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                label="Company Name"
                name="companyName"
                rules={[
                  { required: true, message: 'Please enter company name' },
                ]}
              >
                <Input placeholder="Enter company name" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="GSTIN"
                name="gstin"
                rules={[
                  {
                    pattern: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
                    message: 'Invalid GSTIN format',
                  },
                ]}
              >
                <Input placeholder="Enter GSTIN" maxLength={15} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="PAN"
                name="pan"
                rules={[
                  {
                    pattern: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
                    message: 'Invalid PAN format',
                  },
                ]}
              >
                <Input placeholder="Enter PAN" maxLength={10} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="GST Registration Type"
                name="gstRegistrationType"
              >
                <Select placeholder="Select GST registration type">
                  <Option value="REGULAR">Regular</Option>
                  <Option value="COMPOSITION">Composition</Option>
                  <Option value="UNREGISTERED">Unregistered</Option>
                  <Option value="SEZ">SEZ</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Email" name="email">
                <Input type="email" placeholder="Enter email" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item label="Address" name="address">
                <TextArea
                  rows={3}
                  placeholder="Enter complete address"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="City" name="city">
                <Input placeholder="Enter city" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="State" name="state">
                <StateSelect
                  value={form.getFieldValue('state')}
                  onChange={(value) => form.setFieldsValue({ state: value })}
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="Pincode"
                name="pincode"
                rules={[
                  {
                    pattern: /^[0-9]{6}$/,
                    message: 'Invalid pincode',
                  },
                ]}
              >
                <Input placeholder="Enter pincode" maxLength={6} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Phone" name="phone">
                <Input placeholder="Enter phone number" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Website" name="website">
                <Input placeholder="Enter website URL" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item>
            <Space>
              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
                loading={saving}
                size="large"
              >
                Save Changes
              </Button>
              <Button onClick={() => form.resetFields()}>Reset</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default CompanySettings;
