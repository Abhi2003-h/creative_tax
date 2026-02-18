import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Table,
  Space,
  message,
  Typography,
  Modal,
  Row,
  Col,
  Tag,
} from 'antd';
import {
  CloudDownloadOutlined,
  CloudUploadOutlined,
  ExclamationCircleOutlined,
  FolderOpenOutlined,
} from '@ant-design/icons';
import { useCompany } from '../../hooks/useCompany';
import { useAppStore } from '../../store/app.store';

const { Title, Text } = Typography;
const { confirm } = Modal;

interface Backup {
  id: string;
  filename: string;
  filepath: string;
  fileSize: number;
  createdAt: string;
  companyName: string;
}

const BackupRestore: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [backups, setBackups] = useState<Backup[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadBackups();
  }, [userId, companyId]);

  const loadBackups = async () => {
    try {
      setLoading(true);
      const data = await window.api.listBackups(userId, companyId);
      setBackups(data);
    } catch (error) {
      message.error('Failed to load backups');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBackup = async () => {
    try {
      const result = await window.api.selectDirectory({
        title: 'Select Backup Location',
      });

      if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
        return;
      }

      const directory = result.filePaths[0];

      setCreating(true);
      const backup = await window.api.backupCompany(userId, companyId, directory);
      message.success('Backup created successfully');
      loadBackups();
    } catch (error) {
      message.error('Failed to create backup');
      console.error(error);
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = (backup: Backup) => {
    confirm({
      title: 'Restore Backup',
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>Are you sure you want to restore this backup?</p>
          <p>
            <strong>Warning:</strong> This will replace all current data with the
            backup data. This action cannot be undone.
          </p>
          <p>
            <Text strong>Backup File:</Text> {backup.filename}
          </p>
          <p>
            <Text strong>Created:</Text>{' '}
            {new Date(backup.createdAt).toLocaleString()}
          </p>
        </div>
      ),
      okText: 'Restore',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          setLoading(true);
          await window.api.restoreCompany(userId, companyId, backup.filepath);
          message.success('Backup restored successfully');
          loadBackups();
        } catch (error) {
          message.error('Failed to restore backup');
          console.error(error);
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const columns = [
    {
      title: 'Filename',
      dataIndex: 'filename',
      key: 'filename',
    },
    {
      title: 'Company',
      dataIndex: 'companyName',
      key: 'companyName',
    },
    {
      title: 'File Size',
      dataIndex: 'fileSize',
      key: 'fileSize',
      render: (size: number) => formatFileSize(size),
    },
    {
      title: 'Created Date',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, record: Backup) => (
        <Button
          type="link"
          icon={<CloudUploadOutlined />}
          onClick={() => handleRestore(record)}
        >
          Restore
        </Button>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>Backup & Restore</Title>

      <Card style={{ marginBottom: '24px' }}>
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <Row>
            <Col>
              <Space>
                <Button
                  type="primary"
                  icon={<CloudDownloadOutlined />}
                  onClick={handleCreateBackup}
                  loading={creating}
                  size="large"
                >
                  Create Backup
                </Button>
                <Text type="secondary">
                  Create a backup of your company data
                </Text>
              </Space>
            </Col>
          </Row>
        </Space>
      </Card>

      <Card title="Available Backups">
        <Table
          dataSource={backups}
          columns={columns}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          loading={loading}
          locale={{
            emptyText: 'No backups found. Create your first backup to get started.',
          }}
        />
      </Card>
    </div>
  );
};

export default BackupRestore;
