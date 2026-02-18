import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Table,
  Select,
  Upload,
  Space,
  message,
  Typography,
  Row,
  Col,
  Result,
} from 'antd';
import { UploadOutlined, CheckCircleOutlined } from '@ant-design/icons';
import type { UploadFile } from 'antd/es/upload/interface';
import LedgerSelect from '../../components/common/LedgerSelect';
import { useCompany } from '../../hooks/useCompany';
import { useAppStore } from '../../store/app.store';

const { Title } = Typography;
const { Option } = Select;

interface BankFormat {
  id: string;
  name: string;
  code: string;
}

interface ParsedRow {
  date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
  reference: string;
}

const StatementImport: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [selectedLedger, setSelectedLedger] = useState<string | undefined>(undefined);
  const [selectedFormat, setSelectedFormat] = useState<string | null>(null);
  const [bankFormats, setBankFormats] = useState<BankFormat[]>([]);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [previewData, setPreviewData] = useState<ParsedRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  useEffect(() => {
    loadBankFormats();
  }, []);

  const loadBankFormats = async () => {
    try {
      const formats = await window.api.getBankFormats();
      setBankFormats(formats);
    } catch (error) {
      message.error('Failed to load bank formats');
      console.error(error);
    }
  };

  const handleFileChange = async (info: any) => {
    let newFileList = [...info.fileList];
    newFileList = newFileList.slice(-1);
    setFileList(newFileList);

    if (newFileList.length > 0 && selectedFormat) {
      const file = newFileList[0].originFileObj;
      if (file) {
        await parseFile(file);
      }
    }
  };

  const parseFile = async (file: File) => {
    if (!selectedFormat) {
      message.warning('Please select a bank format');
      return;
    }

    try {
      setLoading(true);
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const result = await window.api.parseBankStatement(
        selectedFormat,
        buffer,
        file.name
      );

      setPreviewData(result);
      message.success(`Parsed ${result.length} rows`);
    } catch (error) {
      message.error('Failed to parse file');
      console.error(error);
      setPreviewData([]);
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!selectedLedger) {
      message.warning('Please select a bank ledger');
      return;
    }

    if (previewData.length === 0) {
      message.warning('No data to import');
      return;
    }

    try {
      setImporting(true);
      const result = await window.api.importBankStatement(
        userId,
        companyId,
        selectedLedger,
        previewData
      );

      setImportedCount(result.importedCount);
      message.success(`Successfully imported ${result.importedCount} transactions`);
      setPreviewData([]);
      setFileList([]);
    } catch (error) {
      message.error('Failed to import bank statement');
      console.error(error);
    } finally {
      setImporting(false);
    }
  };

  const handleFormatChange = (value: string) => {
    setSelectedFormat(value);
    if (fileList.length > 0 && fileList[0].originFileObj) {
      parseFile(fileList[0].originFileObj);
    }
  };

  const handleReset = () => {
    setImportedCount(null);
    setPreviewData([]);
    setFileList([]);
    setSelectedLedger(undefined);
    setSelectedFormat(null);
  };

  const columns = [
    {
      title: 'Date',
      dataIndex: 'date',
      key: 'date',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: 'Reference',
      dataIndex: 'reference',
      key: 'reference',
    },
    {
      title: 'Debit',
      dataIndex: 'debit',
      key: 'debit',
      render: (amount: number) => amount > 0 ? `₹${amount.toFixed(2)}` : '-',
      align: 'right' as const,
    },
    {
      title: 'Credit',
      dataIndex: 'credit',
      key: 'credit',
      render: (amount: number) => amount > 0 ? `₹${amount.toFixed(2)}` : '-',
      align: 'right' as const,
    },
    {
      title: 'Balance',
      dataIndex: 'balance',
      key: 'balance',
      render: (amount: number) => `₹${amount.toFixed(2)}`,
      align: 'right' as const,
    },
  ];

  if (importedCount !== null) {
    return (
      <div style={{ padding: '24px' }}>
        <Result
          status="success"
          title="Bank Statement Imported Successfully"
          subTitle={`Successfully imported ${importedCount} transactions into the selected bank ledger.`}
          extra={[
            <Button type="primary" key="another" onClick={handleReset}>
              Import Another Statement
            </Button>,
          ]}
        />
      </div>
    );
  }

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>Bank Statement Import</Title>

      <Card style={{ marginBottom: '24px' }}>
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <Row gutter={16}>
            <Col span={12}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px' }}>
                  Select Bank Ledger:
                </label>
                <LedgerSelect
                  value={selectedLedger}
                  onChange={setSelectedLedger}
                  filters={{ isBankAccount: true }}
                  style={{ width: '100%' }}
                />
              </div>
            </Col>
            <Col span={12}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px' }}>
                  Bank Format:
                </label>
                <Select
                  value={selectedFormat}
                  onChange={handleFormatChange}
                  style={{ width: '100%' }}
                  placeholder="Select bank format"
                >
                  {bankFormats.map((format) => (
                    <Option key={format.id} value={format.code}>
                      {format.name}
                    </Option>
                  ))}
                </Select>
              </div>
            </Col>
          </Row>

          <div>
            <label style={{ display: 'block', marginBottom: '8px' }}>
              Upload Statement (CSV/Excel):
            </label>
            <Upload
              fileList={fileList}
              onChange={handleFileChange}
              beforeUpload={() => false}
              accept=".csv,.xls,.xlsx"
              maxCount={1}
            >
              <Button icon={<UploadOutlined />} disabled={!selectedFormat}>
                Select File
              </Button>
            </Upload>
          </div>

          {previewData.length > 0 && (
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              onClick={handleImport}
              loading={importing}
              disabled={!selectedLedger}
              size="large"
            >
              Import {previewData.length} Transactions
            </Button>
          )}
        </Space>
      </Card>

      {previewData.length > 0 && (
        <Card title="Preview - Parsed Data">
          <Table
            dataSource={previewData}
            columns={columns}
            rowKey={(record, index) => index?.toString() || '0'}
            pagination={{ pageSize: 10 }}
            loading={loading}
            scroll={{ x: true }}
          />
        </Card>
      )}
    </div>
  );
};

export default StatementImport;
