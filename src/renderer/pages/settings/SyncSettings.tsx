import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Table,
  Space,
  message,
  Typography,
  Tag,
  Row,
  Col,
  Statistic,
  Divider,
} from 'antd';
import {
  CloudUploadOutlined,
  CloudDownloadOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useCompany } from '../../hooks/useCompany';
import { useAppStore } from '../../store/app.store';

const { Title, Text } = Typography;

interface SyncHistory {
  id: string;
  syncType: 'UPLOAD' | 'DOWNLOAD' | 'FULL_SYNC';
  status: 'SUCCESS' | 'FAILED' | 'IN_PROGRESS';
  recordsUploaded: number;
  recordsDownloaded: number;
  startedAt: string;
  completedAt?: string;
  errorMessage?: string;
}

const SyncSettings: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [syncConfigured, setSyncConfigured] = useState(false);
  const [syncHistory, setSyncHistory] = useState<SyncHistory[]>([]);
  const [lastSync, setLastSync] = useState<SyncHistory | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    loadSyncStatus();
    loadSyncHistory();
  }, [userId, companyId]);

  const loadSyncStatus = async () => {
    try {
      const configured = await window.api.isSyncConfigured(userId, companyId);
      setSyncConfigured(configured);
    } catch (error) {
      console.error('Failed to check sync status:', error);
    }
  };

  const loadSyncHistory = async () => {
    try {
      setLoading(true);
      const history = await window.api.getSyncHistory(userId, companyId);
      setSyncHistory(history);
      if (history.length > 0) {
        setLastSync(history[0]);
      }
    } catch (error) {
      message.error('Failed to load sync history');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async (syncType: 'UPLOAD' | 'DOWNLOAD' | 'FULL_SYNC') => {
    if (!syncConfigured) {
      message.warning('Sync is not configured. Please configure sync settings first.');
      return;
    }

    try {
      setSyncing(true);
      let result;

      switch (syncType) {
        case 'UPLOAD':
          result = await window.api.syncUpload(userId, companyId);
          message.success(`Uploaded ${result.recordsUploaded} records`);
          break;
        case 'DOWNLOAD':
          result = await window.api.syncDownload(userId, companyId);
          message.success(`Downloaded ${result.recordsDownloaded} records`);
          break;
        case 'FULL_SYNC':
          result = await window.api.syncFull(userId, companyId);
          message.success(
            `Synced ${result.recordsUploaded} up, ${result.recordsDownloaded} down`
          );
          break;
      }

      loadSyncHistory();
    } catch (error) {
      message.error('Sync failed');
      console.error(error);
    } finally {
      setSyncing(false);
    }
  };

  const getSyncTypeTag = (type: string) => {
    const colors = {
      UPLOAD: 'blue',
      DOWNLOAD: 'green',
      FULL_SYNC: 'purple',
    };
    return <Tag color={colors[type as keyof typeof colors] || 'default'}>{type}</Tag>;
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'SUCCESS':
        return <Tag color="success" icon={<CheckCircleOutlined />}>Success</Tag>;
      case 'FAILED':
        return <Tag color="error" icon={<CloseCircleOutlined />}>Failed</Tag>;
      case 'IN_PROGRESS':
        return <Tag color="processing" icon={<SyncOutlined spin />}>In Progress</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  const columns = [
    {
      title: 'Date & Time',
      dataIndex: 'startedAt',
      key: 'startedAt',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: 'Sync Type',
      dataIndex: 'syncType',
      key: 'syncType',
      render: (type: string) => getSyncTypeTag(type),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status),
    },
    {
      title: 'Uploaded',
      dataIndex: 'recordsUploaded',
      key: 'recordsUploaded',
      align: 'right' as const,
    },
    {
      title: 'Downloaded',
      dataIndex: 'recordsDownloaded',
      key: 'recordsDownloaded',
      align: 'right' as const,
    },
    {
      title: 'Duration',
      key: 'duration',
      render: (_: any, record: SyncHistory) => {
        if (!record.completedAt) return '-';
        const duration =
          new Date(record.completedAt).getTime() -
          new Date(record.startedAt).getTime();
        return `${Math.round(duration / 1000)}s`;
      },
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>Sync Settings</Title>

      <Card style={{ marginBottom: '24px' }}>
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <Row gutter={16}>
            <Col span={8}>
              <Card>
                <Statistic
                  title="Sync Status"
                  value={syncConfigured ? 'Configured' : 'Not Configured'}
                  valueStyle={{
                    color: syncConfigured ? '#3f8600' : '#cf1322',
                  }}
                  prefix={
                    syncConfigured ? (
                      <CheckCircleOutlined />
                    ) : (
                      <CloseCircleOutlined />
                    )
                  }
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic
                  title="Last Sync"
                  value={
                    lastSync
                      ? new Date(lastSync.startedAt).toLocaleString()
                      : 'Never'
                  }
                  valueStyle={{ fontSize: '16px' }}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic
                  title="Last Sync Status"
                  value={lastSync?.status || 'N/A'}
                  valueStyle={{
                    color:
                      lastSync?.status === 'SUCCESS' ? '#3f8600' : '#cf1322',
                  }}
                />
              </Card>
            </Col>
          </Row>

          <Divider />

          <div>
            <Text strong style={{ display: 'block', marginBottom: '16px' }}>
              Manual Sync Actions:
            </Text>
            <Space>
              <Button
                type="primary"
                icon={<CloudUploadOutlined />}
                onClick={() => handleSync('UPLOAD')}
                loading={syncing}
                disabled={!syncConfigured}
              >
                Upload
              </Button>
              <Button
                type="primary"
                icon={<CloudDownloadOutlined />}
                onClick={() => handleSync('DOWNLOAD')}
                loading={syncing}
                disabled={!syncConfigured}
              >
                Download
              </Button>
              <Button
                type="primary"
                icon={<SyncOutlined />}
                onClick={() => handleSync('FULL_SYNC')}
                loading={syncing}
                disabled={!syncConfigured}
              >
                Full Sync
              </Button>
            </Space>
          </div>

          {lastSync?.recordsUploaded !== undefined && (
            <Row gutter={16}>
              <Col span={12}>
                <Text type="secondary">Last Upload: </Text>
                <Text strong>{lastSync.recordsUploaded} records</Text>
              </Col>
              <Col span={12}>
                <Text type="secondary">Last Download: </Text>
                <Text strong>{lastSync.recordsDownloaded} records</Text>
              </Col>
            </Row>
          )}
        </Space>
      </Card>

      <Card title="Sync History">
        <Table
          dataSource={syncHistory}
          columns={columns}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          loading={loading}
          locale={{
            emptyText: 'No sync history available',
          }}
          expandable={{
            expandedRowRender: (record) =>
              record.errorMessage ? (
                <div style={{ padding: '8px' }}>
                  <Text type="danger">Error: {record.errorMessage}</Text>
                </div>
              ) : null,
            rowExpandable: (record) => !!record.errorMessage,
          }}
        />
      </Card>
    </div>
  );
};

export default SyncSettings;
