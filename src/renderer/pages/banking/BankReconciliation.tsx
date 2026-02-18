import React, { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Table,
  Statistic,
  Row,
  Col,
  Space,
  Tag,
  message,
  Typography,
  Modal,
} from 'antd';
import { SyncOutlined, CheckOutlined } from '@ant-design/icons';
import LedgerSelect from '../../components/common/LedgerSelect';
import { useCompany } from '../../hooks/useCompany';
import { useAppStore } from '../../store/app.store';

const { Title } = Typography;

interface ReconciliationSummary {
  bankBalance: number;
  booksBalance: number;
  difference: number;
  unreconciledCount: number;
}

interface ReconciliationMatch {
  id: string;
  bankStatementId: string;
  transactionId: string;
  bankDate: string;
  bankDescription: string;
  bookDate: string;
  bookDescription: string;
  amount: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

const BankReconciliation: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [selectedLedger, setSelectedLedger] = useState<string | undefined>(undefined);
  const [summary, setSummary] = useState<ReconciliationSummary | null>(null);
  const [matches, setMatches] = useState<ReconciliationMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  useEffect(() => {
    if (selectedLedger) {
      loadSummary();
    }
  }, [selectedLedger]);

  const loadSummary = async () => {
    if (!selectedLedger) return;

    try {
      setLoading(true);
      const data = await window.api.getBankReconciliationSummary(
        userId,
        companyId,
        selectedLedger
      );
      setSummary(data);
    } catch (error) {
      message.error('Failed to load reconciliation summary');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleAutoReconcile = async () => {
    if (!selectedLedger) {
      message.warning('Please select a bank ledger');
      return;
    }

    try {
      setReconciling(true);
      const results = await window.api.autoReconcile(
        userId,
        companyId,
        selectedLedger
      );
      setMatches(results);
      message.success(`Found ${results.length} potential matches`);
    } catch (error) {
      message.error('Auto reconciliation failed');
      console.error(error);
    } finally {
      setReconciling(false);
    }
  };

  const handleApplyReconciliation = async () => {
    if (matches.length === 0) {
      message.warning('No matches to apply');
      return;
    }

    Modal.confirm({
      title: 'Apply Reconciliation',
      content: `Are you sure you want to apply ${matches.length} reconciliation matches?`,
      onOk: async () => {
        try {
          setLoading(true);
          await window.api.applyReconciliation(
            userId,
            companyId,
            selectedLedger!,
            matches
          );
          message.success('Reconciliation applied successfully');
          setMatches([]);
          loadSummary();
        } catch (error) {
          message.error('Failed to apply reconciliation');
          console.error(error);
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const getConfidenceColor = (confidence: string) => {
    switch (confidence) {
      case 'HIGH':
        return 'green';
      case 'MEDIUM':
        return 'orange';
      case 'LOW':
        return 'red';
      default:
        return 'default';
    }
  };

  const columns = [
    {
      title: 'Bank Date',
      dataIndex: 'bankDate',
      key: 'bankDate',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: 'Bank Description',
      dataIndex: 'bankDescription',
      key: 'bankDescription',
    },
    {
      title: 'Book Date',
      dataIndex: 'bookDate',
      key: 'bookDate',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: 'Book Description',
      dataIndex: 'bookDescription',
      key: 'bookDescription',
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount: number) => `₹${amount.toFixed(2)}`,
      align: 'right' as const,
    },
    {
      title: 'Confidence',
      dataIndex: 'confidence',
      key: 'confidence',
      render: (confidence: string) => (
        <Tag color={getConfidenceColor(confidence)}>{confidence}</Tag>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>Bank Reconciliation</Title>

      <Card style={{ marginBottom: '24px' }}>
        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <div>
            <label style={{ display: 'block', marginBottom: '8px' }}>
              Select Bank Ledger:
            </label>
            <LedgerSelect
              value={selectedLedger}
              onChange={setSelectedLedger}
              filters={{ isBankAccount: true }}
              style={{ width: '100%', maxWidth: '400px' }}
            />
          </div>

          {summary && (
            <Row gutter={16}>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="Bank Balance"
                    value={summary.bankBalance}
                    precision={2}
                    prefix="₹"
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="Books Balance"
                    value={summary.booksBalance}
                    precision={2}
                    prefix="₹"
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="Difference"
                    value={summary.difference}
                    precision={2}
                    prefix="₹"
                    valueStyle={{
                      color: summary.difference !== 0 ? '#cf1322' : '#3f8600',
                    }}
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="Unreconciled Entries"
                    value={summary.unreconciledCount}
                  />
                </Card>
              </Col>
            </Row>
          )}

          <Space>
            <Button
              type="primary"
              icon={<SyncOutlined />}
              onClick={handleAutoReconcile}
              loading={reconciling}
              disabled={!selectedLedger}
            >
              Auto Reconcile
            </Button>
            {matches.length > 0 && (
              <Button
                type="primary"
                icon={<CheckOutlined />}
                onClick={handleApplyReconciliation}
                loading={loading}
              >
                Apply Reconciliation ({matches.length} matches)
              </Button>
            )}
          </Space>
        </Space>
      </Card>

      {matches.length > 0 && (
        <Card title="Reconciliation Matches">
          <Table
            dataSource={matches}
            columns={columns}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            loading={loading}
          />
        </Card>
      )}
    </div>
  );
};

export default BankReconciliation;
