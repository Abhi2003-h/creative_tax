import React, { useState } from 'react';
import {
  Card,
  Steps,
  Button,
  Space,
  message,
  Typography,
  Upload,
  Table,
  Checkbox,
  Row,
  Col,
  Statistic,
  Result,
  Progress,
  Divider,
} from 'antd';
import {
  UploadOutlined,
  CheckCircleOutlined,
  LoadingOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import type { UploadFile } from 'antd/es/upload/interface';
import { useCompany } from '../../hooks/useCompany';
import { useAppStore } from '../../store/app.store';

const { Title, Text } = Typography;
const { Step } = Steps;

interface BDSPreview {
  companyName: string;
  financialYear: string;
  mastersCount: {
    ledgers: number;
    items: number;
    costCenters: number;
    godowns: number;
  };
  transactionsCount: {
    vouchers: number;
    invoices: number;
    bills: number;
  };
  openingBalances: {
    ledgers: number;
    items: number;
  };
}

interface MigrationResult {
  success: boolean;
  migrated: {
    ledgers: number;
    items: number;
    costCenters: number;
    godowns: number;
    vouchers: number;
    invoices: number;
    bills: number;
    openingBalances: number;
  };
  errors: Array<{ type: string; message: string }>;
}

const BusyMigration: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [currentStep, setCurrentStep] = useState(0);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [bdsFilePath, setBdsFilePath] = useState<string>('');
  const [preview, setPreview] = useState<BDSPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [migrationResult, setMigrationResult] = useState<MigrationResult | null>(null);

  const [importOptions, setImportOptions] = useState({
    masters: true,
    transactions: true,
    openingBalances: true,
  });

  const handleFileChange = async (info: any) => {
    let newFileList = [...info.fileList];
    newFileList = newFileList.slice(-1);
    setFileList(newFileList);

    if (newFileList.length > 0) {
      const file = newFileList[0];
      if (file.originFileObj) {
        setBdsFilePath(file.originFileObj.path || '');
      }
    }
  };

  const handlePreview = async () => {
    if (!bdsFilePath) {
      message.warning('Please select a BDS file');
      return;
    }

    try {
      setLoading(true);
      const previewData = await window.api.previewBDS(bdsFilePath);
      setPreview(previewData);
      setCurrentStep(1);
      message.success('BDS file loaded successfully');
    } catch (error) {
      message.error('Failed to preview BDS file');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    if (currentStep === 1) {
      setCurrentStep(2);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleMigrate = async () => {
    if (!bdsFilePath || !preview) {
      message.error('No BDS file loaded');
      return;
    }

    try {
      setMigrating(true);
      setCurrentStep(3);
      setProgress(0);

      const progressInterval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 500);

      const result = await window.api.migrateBDS(
        userId,
        companyId,
        bdsFilePath,
        importOptions
      );

      clearInterval(progressInterval);
      setProgress(100);

      const validation = await window.api.validateMigration(
        userId,
        companyId,
        result
      );

      setMigrationResult(result);
      message.success('Migration completed successfully');
    } catch (error) {
      message.error('Migration failed');
      console.error(error);
    } finally {
      setMigrating(false);
    }
  };

  const handleReset = () => {
    setCurrentStep(0);
    setFileList([]);
    setBdsFilePath('');
    setPreview(null);
    setMigrationResult(null);
    setProgress(0);
    setImportOptions({
      masters: true,
      transactions: true,
      openingBalances: true,
    });
  };

  const previewColumns = [
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
    },
    {
      title: 'Count',
      dataIndex: 'count',
      key: 'count',
      align: 'right' as const,
    },
  ];

  const getPreviewData = () => {
    if (!preview) return [];

    return [
      { category: 'Ledgers', count: preview.mastersCount.ledgers },
      { category: 'Items', count: preview.mastersCount.items },
      { category: 'Cost Centers', count: preview.mastersCount.costCenters },
      { category: 'Godowns', count: preview.mastersCount.godowns },
      { category: 'Vouchers', count: preview.transactionsCount.vouchers },
      { category: 'Invoices', count: preview.transactionsCount.invoices },
      { category: 'Bills', count: preview.transactionsCount.bills },
      { category: 'Ledger Opening Balances', count: preview.openingBalances.ledgers },
      { category: 'Item Opening Balances', count: preview.openingBalances.items },
    ];
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <Card>
            <Space direction="vertical" style={{ width: '100%' }} size="large">
              <div>
                <Text strong>Select Busy BDS File:</Text>
                <Upload
                  fileList={fileList}
                  onChange={handleFileChange}
                  beforeUpload={() => false}
                  accept=".bds"
                  maxCount={1}
                >
                  <Button icon={<UploadOutlined />}>Select BDS File</Button>
                </Upload>
              </div>
              {bdsFilePath && (
                <div>
                  <Text type="secondary">Selected file: </Text>
                  <Text strong>{bdsFilePath}</Text>
                </div>
              )}
              <Button
                type="primary"
                onClick={handlePreview}
                loading={loading}
                disabled={!bdsFilePath}
                size="large"
              >
                Load and Preview
              </Button>
            </Space>
          </Card>
        );

      case 1:
        return (
          <Card>
            <Space direction="vertical" style={{ width: '100%' }} size="large">
              <div>
                <Title level={4}>Company Information</Title>
                <Row gutter={16}>
                  <Col span={12}>
                    <Text strong>Company Name: </Text>
                    <Text>{preview?.companyName}</Text>
                  </Col>
                  <Col span={12}>
                    <Text strong>Financial Year: </Text>
                    <Text>{preview?.financialYear}</Text>
                  </Col>
                </Row>
              </div>

              <Divider />

              <div>
                <Title level={4}>Data Preview</Title>
                <Table
                  dataSource={getPreviewData()}
                  columns={previewColumns}
                  rowKey="category"
                  pagination={false}
                  size="small"
                />
              </div>

              <Space>
                <Button onClick={handleBack}>Back</Button>
                <Button type="primary" onClick={handleNext}>
                  Next
                </Button>
              </Space>
            </Space>
          </Card>
        );

      case 2:
        return (
          <Card>
            <Space direction="vertical" style={{ width: '100%' }} size="large">
              <div>
                <Title level={4}>Select Data to Import</Title>
                <Space direction="vertical">
                  <Checkbox
                    checked={importOptions.masters}
                    onChange={(e) =>
                      setImportOptions({
                        ...importOptions,
                        masters: e.target.checked,
                      })
                    }
                  >
                    <Text strong>Masters</Text>
                    <Text type="secondary">
                      {' '}
                      (Ledgers, Items, Cost Centers, Godowns)
                    </Text>
                  </Checkbox>
                  <Checkbox
                    checked={importOptions.transactions}
                    onChange={(e) =>
                      setImportOptions({
                        ...importOptions,
                        transactions: e.target.checked,
                      })
                    }
                  >
                    <Text strong>Transactions</Text>
                    <Text type="secondary">
                      {' '}
                      (Vouchers, Invoices, Bills)
                    </Text>
                  </Checkbox>
                  <Checkbox
                    checked={importOptions.openingBalances}
                    onChange={(e) =>
                      setImportOptions({
                        ...importOptions,
                        openingBalances: e.target.checked,
                      })
                    }
                  >
                    <Text strong>Opening Balances</Text>
                    <Text type="secondary">
                      {' '}
                      (Ledger and Item Opening Balances)
                    </Text>
                  </Checkbox>
                </Space>
              </div>

              <Space>
                <Button onClick={handleBack}>Back</Button>
                <Button
                  type="primary"
                  onClick={handleMigrate}
                  loading={migrating}
                  icon={<FileTextOutlined />}
                  size="large"
                >
                  Start Migration
                </Button>
              </Space>
            </Space>
          </Card>
        );

      case 3:
        if (migrationResult) {
          return (
            <Result
              status={migrationResult.success ? 'success' : 'warning'}
              title={
                migrationResult.success
                  ? 'Migration Completed Successfully'
                  : 'Migration Completed with Errors'
              }
              subTitle={
                migrationResult.success
                  ? 'All data has been migrated successfully'
                  : 'Some errors occurred during migration'
              }
              extra={[
                <Button type="primary" key="finish" onClick={handleReset}>
                  Start New Migration
                </Button>,
              ]}
            >
              <Card title="Migration Summary">
                <Row gutter={16}>
                  <Col span={8}>
                    <Statistic
                      title="Ledgers"
                      value={migrationResult.migrated.ledgers}
                    />
                  </Col>
                  <Col span={8}>
                    <Statistic
                      title="Items"
                      value={migrationResult.migrated.items}
                    />
                  </Col>
                  <Col span={8}>
                    <Statistic
                      title="Vouchers"
                      value={migrationResult.migrated.vouchers}
                    />
                  </Col>
                </Row>
                <Row gutter={16} style={{ marginTop: '16px' }}>
                  <Col span={8}>
                    <Statistic
                      title="Invoices"
                      value={migrationResult.migrated.invoices}
                    />
                  </Col>
                  <Col span={8}>
                    <Statistic
                      title="Bills"
                      value={migrationResult.migrated.bills}
                    />
                  </Col>
                  <Col span={8}>
                    <Statistic
                      title="Opening Balances"
                      value={migrationResult.migrated.openingBalances}
                    />
                  </Col>
                </Row>

                {migrationResult.errors.length > 0 && (
                  <div style={{ marginTop: '24px' }}>
                    <Title level={5}>Errors:</Title>
                    <ul>
                      {migrationResult.errors.map((error, index) => (
                        <li key={index}>
                          <Text type="danger">
                            [{error.type}] {error.message}
                          </Text>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            </Result>
          );
        }

        return (
          <Card>
            <Space direction="vertical" style={{ width: '100%' }} size="large">
              <div style={{ textAlign: 'center' }}>
                <LoadingOutlined style={{ fontSize: 48, color: '#1890ff' }} />
                <Title level={4} style={{ marginTop: '16px' }}>
                  Migration in Progress
                </Title>
                <Text type="secondary">
                  Please wait while we migrate your data from Busy...
                </Text>
              </div>
              <Progress percent={progress} status="active" />
            </Space>
          </Card>
        );

      default:
        return null;
    }
  };

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>Busy BDS Migration Wizard</Title>

      <Card style={{ marginBottom: '24px' }}>
        <Steps current={currentStep}>
          <Step title="Select File" icon={<UploadOutlined />} />
          <Step title="Preview" icon={<FileTextOutlined />} />
          <Step title="Configure" icon={<CheckCircleOutlined />} />
          <Step title="Migrate" icon={<LoadingOutlined />} />
        </Steps>
      </Card>

      {renderStepContent()}
    </div>
  );
};

export default BusyMigration;
