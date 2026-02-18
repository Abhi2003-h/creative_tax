import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Form, Input, Button, message, Typography, Space, Switch, DatePicker, Select } from 'antd';
import { BankOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useAppStore } from '../store/app.store';
import StateSelect from '../components/common/StateSelect';
import dayjs from 'dayjs';

const { Title, Paragraph } = Typography;

interface CompanyFormValues {
  companyName: string;
  gstin?: string;
  state: string;
  financialYearStart: any;
  gstRegistrationType: string;
  enableInventory: boolean;
}

const CompanyCreate: React.FC = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const userId = useAppStore((state: any) => state.userId);

  const handleSubmit = async (values: CompanyFormValues) => {
    if (!userId) {
      message.error('User not authenticated');
      navigate('/');
      return;
    }

    setLoading(true);
    try {
      const companyInput = {
        companyName: values.companyName,
        gstin: values.gstin || null,
        state: values.state,
        stateCode: values.state,
        financialYearStart: values.financialYearStart
          ? dayjs(values.financialYearStart).format('YYYY-MM-DD')
          : dayjs().startOf('year').format('YYYY-MM-DD'),
        gstRegistrationType: values.gstRegistrationType,
        enableInventory: values.enableInventory || false
      };

      const result = await window.api.createCompany(userId, companyInput);

      if (result) {
        message.success('Company created successfully!');
        navigate('/companies');
      } else {
        message.error('Failed to create company');
      }
    } catch (error) {
      console.error('Company creation error:', error);
      message.error('An error occurred while creating the company');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    navigate('/companies');
  };

  const validateGSTIN = (_: any, value: string) => {
    if (!value) {
      return Promise.resolve();
    }
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    if (gstinRegex.test(value)) {
      return Promise.resolve();
    }
    return Promise.reject(new Error('Invalid GSTIN format'));
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f0f2f5',
      padding: 24
    }}>
      <div style={{ maxWidth: 800, margin: '0 auto' }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={handleCancel}
          style={{ marginBottom: 16 }}
        >
          Back to Companies
        </Button>

        <Card
          style={{
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            borderRadius: 8
          }}
        >
          <div style={{ marginBottom: 24 }}>
            <BankOutlined style={{ fontSize: 36, color: '#1890ff', marginBottom: 12 }} />
            <Title level={2} style={{ marginBottom: 8 }}>Create New Company</Title>
            <Paragraph type="secondary">
              Fill in the details below to create a new company profile
            </Paragraph>
          </div>

          <Form
            form={form}
            name="company-create"
            onFinish={handleSubmit}
            layout="vertical"
            autoComplete="off"
            initialValues={{
              gstRegistrationType: 'Regular',
              enableInventory: false,
              financialYearStart: dayjs().startOf('year')
            }}
          >
            <Form.Item
              name="companyName"
              label="Company Name"
              rules={[
                { required: true, message: 'Please enter company name' },
                { min: 3, message: 'Company name must be at least 3 characters' }
              ]}
            >
              <Input
                placeholder="Enter company name"
                size="large"
              />
            </Form.Item>

            <Form.Item
              name="gstin"
              label="GSTIN"
              rules={[
                { validator: validateGSTIN }
              ]}
              extra="Optional. Enter 15-character GSTIN if registered for GST"
            >
              <Input
                placeholder="22AAAAA0000A1Z5"
                size="large"
                maxLength={15}
                style={{ textTransform: 'uppercase' }}
              />
            </Form.Item>

            <Form.Item
              name="state"
              label="State"
              rules={[{ required: true, message: 'Please select state' }]}
            >
              <StateSelect />
            </Form.Item>

            <Form.Item
              name="financialYearStart"
              label="Financial Year Start"
              rules={[{ required: true, message: 'Please select financial year start date' }]}
            >
              <DatePicker
                format="DD-MM-YYYY"
                size="large"
                style={{ width: '100%' }}
                placeholder="Select financial year start date"
              />
            </Form.Item>

            <Form.Item
              name="gstRegistrationType"
              label="GST Registration Type"
              rules={[{ required: true, message: 'Please select GST registration type' }]}
            >
              <Select
                size="large"
                placeholder="Select GST registration type"
                options={[
                  { value: 'Regular', label: 'Regular' },
                  { value: 'Composition', label: 'Composition' },
                  { value: 'Unregistered', label: 'Unregistered' },
                ]}
              />
            </Form.Item>

            <Form.Item
              name="enableInventory"
              label="Enable Inventory Management"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0, marginTop: 32 }}>
              <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                <Button onClick={handleCancel} size="large">
                  Cancel
                </Button>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={loading}
                  size="large"
                >
                  Create Company
                </Button>
              </Space>
            </Form.Item>
          </Form>
        </Card>
      </div>
    </div>
  );
};

export default CompanyCreate;
