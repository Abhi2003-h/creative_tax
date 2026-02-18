import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Form, Input, Button, message, Typography, Space, Alert } from 'antd';
import { KeyOutlined, CheckCircleOutlined } from '@ant-design/icons';

const { Title, Paragraph } = Typography;

interface LicenseFormValues {
  licenseKey: string;
}

const LicenseActivation: React.FC = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [activationStatus, setActivationStatus] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const handleActivation = async (values: LicenseFormValues) => {
    setLoading(true);
    setActivationStatus(null);

    try {
      const result = await window.api.activateLicense(values.licenseKey);

      if (result.success) {
        setActivationStatus({
          success: true,
          message: result.message || 'License activated successfully!'
        });
        message.success('License activated successfully!');

        // Navigate to login or companies page after a short delay
        setTimeout(() => {
          navigate('/');
        }, 2000);
      } else {
        setActivationStatus({
          success: false,
          message: result.message || 'License activation failed'
        });
        message.error(result.message || 'License activation failed');
      }
    } catch (error) {
      console.error('License activation error:', error);
      const errorMessage = error instanceof Error ? error.message : 'An error occurred during activation';
      setActivationStatus({
        success: false,
        message: errorMessage
      });
      message.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: 24
    }}>
      <Card
        style={{
          width: 500,
          boxShadow: '0 8px 16px rgba(0,0,0,0.1)',
          borderRadius: 8
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <KeyOutlined style={{ fontSize: 48, color: '#1890ff', marginBottom: 16 }} />
          <Title level={2} style={{ marginBottom: 8 }}>License Activation</Title>
          <Paragraph type="secondary">
            Enter your license key to activate Creative Tax Solution
          </Paragraph>
        </div>

        {activationStatus && (
          <Alert
            message={activationStatus.success ? 'Success' : 'Error'}
            description={activationStatus.message}
            type={activationStatus.success ? 'success' : 'error'}
            showIcon
            icon={activationStatus.success ? <CheckCircleOutlined /> : undefined}
            style={{ marginBottom: 24 }}
          />
        )}

        <Form
          form={form}
          name="license-activation"
          onFinish={handleActivation}
          layout="vertical"
          autoComplete="off"
        >
          <Form.Item
            name="licenseKey"
            label="License Key"
            rules={[
              { required: true, message: 'Please enter your license key' },
              { min: 10, message: 'License key must be at least 10 characters' }
            ]}
          >
            <Input
              prefix={<KeyOutlined />}
              placeholder="XXXX-XXXX-XXXX-XXXX"
              size="large"
              disabled={activationStatus?.success}
            />
          </Form.Item>

          <Form.Item>
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                disabled={activationStatus?.success}
                block
                size="large"
              >
                Activate License
              </Button>

              <Button
                type="link"
                onClick={() => navigate('/')}
                block
              >
                Back to Login
              </Button>
            </Space>
          </Form.Item>
        </Form>

        <div style={{ marginTop: 24, padding: 16, background: '#f5f5f5', borderRadius: 4 }}>
          <Paragraph style={{ margin: 0, fontSize: 12 }} type="secondary">
            <strong>Note:</strong> If you don't have a license key, please contact support or visit our website to purchase one.
          </Paragraph>
        </div>
      </Card>
    </div>
  );
};

export default LicenseActivation;
