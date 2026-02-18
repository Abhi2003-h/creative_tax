import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, Row, Col, Typography, Space, Spin, Empty, message, Tag } from 'antd';
import { PlusOutlined, BankOutlined, EnvironmentOutlined, CalendarOutlined } from '@ant-design/icons';
import { useAppStore } from '../store/app.store';

const { Title, Text } = Typography;

interface Company {
  id: string;
  company_name: string;
  gstin?: string;
  state_code?: string;
  last_opened?: string;
  financial_year_start?: string;
  gst_registration_type?: string;
}

const CompanyList: React.FC = () => {
  const navigate = useNavigate();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const userId = useAppStore((state: any) => state.userId);
  const setCompany = useAppStore((state: any) => state.setCompany);

  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    if (!userId) {
      message.error('User not authenticated');
      navigate('/');
      return;
    }

    setLoading(true);
    try {
      const companiesList = await window.api.getCompanyList(userId);
      setCompanies(companiesList || []);
    } catch (error) {
      console.error('Failed to load companies:', error);
      message.error('Failed to load companies');
    } finally {
      setLoading(false);
    }
  };

  const handleCompanyClick = (company: Company) => {
    setCompany({
      id: company.id,
      name: company.company_name,
      stateCode: company.state_code || '',
      financialYearStart: company.financial_year_start || '',
    });
    navigate('/app');
  };

  const handleCreateNew = () => {
    navigate('/company/create');
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Never';
    try {
      return new Date(dateString).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return 'Never';
    }
  };

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh'
      }}>
        <Spin size="large" tip="Loading companies..." />
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f0f2f5',
      padding: 24
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24
        }}>
          <div>
            <Title level={2} style={{ margin: 0 }}>My Companies</Title>
            <Text type="secondary">Select a company to continue or create a new one</Text>
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            size="large"
            onClick={handleCreateNew}
          >
            Create New Company
          </Button>
        </div>

        {companies.length === 0 ? (
          <Card>
            <Empty
              description="No companies found. Create your first company to get started."
            >
              <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateNew}>
                Create Company
              </Button>
            </Empty>
          </Card>
        ) : (
          <Row gutter={[16, 16]}>
            {companies.map((company) => (
              <Col xs={24} sm={12} lg={8} key={company.id}>
                <Card
                  hoverable
                  onClick={() => handleCompanyClick(company)}
                  style={{ height: '100%' }}
                  bodyStyle={{ height: '100%', display: 'flex', flexDirection: 'column' }}
                >
                  <Space direction="vertical" style={{ width: '100%' }} size="middle">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
                        <BankOutlined style={{ fontSize: 24, color: '#1890ff', marginRight: 12 }} />
                        <Title level={4} style={{ margin: 0 }}>
                          {company.company_name}
                        </Title>
                      </div>
                    </div>

                    <div>
                      {company.gstin && (
                        <div style={{ marginBottom: 8 }}>
                          <Text type="secondary">GSTIN: </Text>
                          <Text strong>{company.gstin}</Text>
                        </div>
                      )}

                      <div style={{ marginBottom: 8 }}>
                        <EnvironmentOutlined style={{ marginRight: 8, color: '#52c41a' }} />
                        <Text>{company.state_code}</Text>
                      </div>

                      {company.gst_registration_type && (
                        <div style={{ marginBottom: 8 }}>
                          <Tag color="blue">{company.gst_registration_type}</Tag>
                        </div>
                      )}

                      <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #f0f0f0' }}>
                        <CalendarOutlined style={{ marginRight: 8, color: '#8c8c8c' }} />
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          Last opened: {formatDate(company.last_opened)}
                        </Text>
                      </div>
                    </div>
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </div>
    </div>
  );
};

export default CompanyList;
