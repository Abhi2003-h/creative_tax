import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Typography,
  Row,
  Col,
  Space,
  message,
  Upload,
  Button,
  DatePicker,
  Tag,
  Spin,
} from 'antd';
import {
  UploadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { UploadProps } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useCompany } from '../../hooks/useCompany';

const { Title, Text } = Typography;

interface ReconciliationEntry {
  id: string;
  supplier_gstin: string;
  supplier_name: string;
  invoice_number: string;
  invoice_date: string;
  invoice_value: number;
  reconciliation_status: 'Matched' | 'Missing in Books' | 'Amount Mismatch' | 'Pending';
  system_value?: number;
  difference?: number;
}

const Reconciliation: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [selectedMonth, setSelectedMonth] = useState<string>(
    dayjs().format('MMYYYY')
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [reconciling, setReconciling] = useState<boolean>(false);
  const [data, setData] = useState<ReconciliationEntry[]>([]);
  const [fileUploaded, setFileUploaded] = useState<boolean>(false);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');

  const handleMonthChange = (date: Dayjs | null) => {
    if (date) {
      setSelectedMonth(date.format('MMYYYY'));
      setData([]);
      setFileUploaded(false);
      setUploadedFileName('');
    }
  };

  const uploadProps: UploadProps = {
    accept: '.json',
    maxCount: 1,
    beforeUpload: async (file) => {
      const isJSON = file.type === 'application/json' || file.name.endsWith('.json');
      if (!isJSON) {
        message.error('You can only upload JSON files!');
        return Upload.LIST_IGNORE;
      }

      try {
        setLoading(true);
        const reader = new FileReader();

        reader.onload = async (e) => {
          try {
            const content = e.target?.result as string;
            const jsonData = JSON.parse(content);

            await window.api.importGSTR2Data(
              userId,
              companyId,
              selectedMonth,
              jsonData
            );

            message.success('GSTR-2A data imported successfully');
            setFileUploaded(true);
            setUploadedFileName(file.name);
          } catch (error) {
            message.error('Failed to import GSTR-2A data');
            console.error(error);
          } finally {
            setLoading(false);
          }
        };

        reader.onerror = () => {
          message.error('Failed to read file');
          setLoading(false);
        };

        reader.readAsText(file);
      } catch (error) {
        message.error('Failed to process file');
        setLoading(false);
      }

      return false;
    },
  };

  const handleReconcile = async () => {
    if (!fileUploaded) {
      message.warning('Please upload GSTR-2A data first');
      return;
    }

    try {
      setReconciling(true);
      const result = await window.api.reconcileGSTR2(
        userId,
        companyId,
        selectedMonth
      );
      setData(result);
      message.success('Reconciliation completed successfully');
    } catch (error) {
      message.error('Failed to perform reconciliation');
      console.error(error);
    } finally {
      setReconciling(false);
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'Matched':
        return (
          <Tag icon={<CheckCircleOutlined />} color="success">
            Matched
          </Tag>
        );
      case 'Missing in Books':
        return (
          <Tag icon={<CloseCircleOutlined />} color="error">
            Missing in Books
          </Tag>
        );
      case 'Amount Mismatch':
        return (
          <Tag icon={<WarningOutlined />} color="warning">
            Amount Mismatch
          </Tag>
        );
      case 'Pending':
        return (
          <Tag color="default">
            Pending
          </Tag>
        );
      default:
        return <Tag>{status}</Tag>;
    }
  };

  const columns: ColumnsType<ReconciliationEntry> = [
    {
      title: 'Supplier GSTIN',
      dataIndex: 'supplier_gstin',
      key: 'supplier_gstin',
      width: 150,
      fixed: 'left',
    },
    {
      title: 'Supplier Name',
      dataIndex: 'supplier_name',
      key: 'supplier_name',
      width: 200,
      fixed: 'left',
    },
    {
      title: 'Invoice Number',
      dataIndex: 'invoice_number',
      key: 'invoice_number',
      width: 150,
    },
    {
      title: 'Invoice Date',
      dataIndex: 'invoice_date',
      key: 'invoice_date',
      width: 120,
      render: (date: string) => dayjs(date).format('DD-MM-YYYY'),
    },
    {
      title: 'GSTR-2A Value',
      dataIndex: 'invoice_value',
      key: 'invoice_value',
      width: 150,
      align: 'right',
      render: (value: number) => `₹ ${value.toFixed(2)}`,
    },
    {
      title: 'Books Value',
      dataIndex: 'system_value',
      key: 'system_value',
      width: 150,
      align: 'right',
      render: (value?: number) => value ? `₹ ${value.toFixed(2)}` : '-',
    },
    {
      title: 'Difference',
      dataIndex: 'difference',
      key: 'difference',
      width: 130,
      align: 'right',
      render: (value?: number) => {
        if (value === undefined || value === null) return '-';
        const color = value === 0 ? 'inherit' : value > 0 ? 'red' : 'green';
        return (
          <Text style={{ color }}>
            {value !== 0 ? `₹ ${Math.abs(value).toFixed(2)}` : '₹ 0.00'}
          </Text>
        );
      },
    },
    {
      title: 'Reconciliation Status',
      dataIndex: 'reconciliation_status',
      key: 'reconciliation_status',
      width: 180,
      fixed: 'right',
      render: (status: string) => getStatusTag(status),
      filters: [
        { text: 'Matched', value: 'Matched' },
        { text: 'Missing in Books', value: 'Missing in Books' },
        { text: 'Amount Mismatch', value: 'Amount Mismatch' },
        { text: 'Pending', value: 'Pending' },
      ],
      onFilter: (value, record) => record.reconciliation_status === value,
    },
  ];

  const getStatusCounts = () => {
    const counts = {
      matched: 0,
      missing: 0,
      mismatch: 0,
      pending: 0,
    };

    data.forEach((entry) => {
      switch (entry.reconciliation_status) {
        case 'Matched':
          counts.matched++;
          break;
        case 'Missing in Books':
          counts.missing++;
          break;
        case 'Amount Mismatch':
          counts.mismatch++;
          break;
        case 'Pending':
          counts.pending++;
          break;
      }
    });

    return counts;
  };

  const statusCounts = data.length > 0 ? getStatusCounts() : null;

  return (
    <div style={{ padding: 24 }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Card>
          <Title level={3}>GST 2A/2B Reconciliation</Title>
        </Card>

        <Card>
          <Row gutter={16} align="middle">
            <Col xs={24} sm={8}>
              <Space>
                <Text strong>Return Period:</Text>
                <DatePicker
                  picker="month"
                  format="MMYYYY"
                  value={dayjs(selectedMonth, 'MMYYYY')}
                  onChange={handleMonthChange}
                  placeholder="Select Month"
                />
              </Space>
            </Col>
            <Col xs={24} sm={8}>
              <Upload {...uploadProps}>
                <Button icon={<UploadOutlined />} loading={loading}>
                  Upload GSTR-2A JSON
                </Button>
              </Upload>
              {uploadedFileName && (
                <Text type="success" style={{ marginLeft: 8 }}>
                  {uploadedFileName}
                </Text>
              )}
            </Col>
            <Col xs={24} sm={8}>
              <Button
                type="primary"
                onClick={handleReconcile}
                loading={reconciling}
                disabled={!fileUploaded}
              >
                Reconcile
              </Button>
            </Col>
          </Row>
        </Card>

        {statusCounts && (
          <Card>
            <Row gutter={16}>
              <Col xs={24} sm={6}>
                <Card bordered={false} style={{ background: '#f6ffed' }}>
                  <div style={{ textAlign: 'center' }}>
                    <Text type="success" style={{ fontSize: 24, fontWeight: 'bold' }}>
                      {statusCounts.matched}
                    </Text>
                    <br />
                    <Text>Matched</Text>
                  </div>
                </Card>
              </Col>
              <Col xs={24} sm={6}>
                <Card bordered={false} style={{ background: '#fff1f0' }}>
                  <div style={{ textAlign: 'center' }}>
                    <Text type="danger" style={{ fontSize: 24, fontWeight: 'bold' }}>
                      {statusCounts.missing}
                    </Text>
                    <br />
                    <Text>Missing in Books</Text>
                  </div>
                </Card>
              </Col>
              <Col xs={24} sm={6}>
                <Card bordered={false} style={{ background: '#fffbe6' }}>
                  <div style={{ textAlign: 'center' }}>
                    <Text type="warning" style={{ fontSize: 24, fontWeight: 'bold' }}>
                      {statusCounts.mismatch}
                    </Text>
                    <br />
                    <Text>Amount Mismatch</Text>
                  </div>
                </Card>
              </Col>
              <Col xs={24} sm={6}>
                <Card bordered={false} style={{ background: '#fafafa' }}>
                  <div style={{ textAlign: 'center' }}>
                    <Text style={{ fontSize: 24, fontWeight: 'bold' }}>
                      {statusCounts.pending}
                    </Text>
                    <br />
                    <Text>Pending</Text>
                  </div>
                </Card>
              </Col>
            </Row>
          </Card>
        )}

        <Card>
          <Spin spinning={reconciling}>
            <Table
              columns={columns}
              dataSource={data}
              rowKey="id"
              scroll={{ x: 1400 }}
              pagination={{ pageSize: 20 }}
            />
          </Spin>
        </Card>
      </Space>
    </div>
  );
};

export default Reconciliation;
