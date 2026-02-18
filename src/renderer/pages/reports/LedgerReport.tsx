import React, { useState, useEffect } from 'react';
import { Card, Table, DatePicker, Space, Typography, Button, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { Dayjs } from 'dayjs';
import { useCompany } from '../../hooks/useCompany';
import LedgerSelect from '../../components/common/LedgerSelect';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

interface LedgerReportItem {
  id: number;
  date: string;
  voucher_number: string;
  voucher_type: string;
  contra_ledger: string;
  debit: number;
  credit: number;
  balance: number;
}

const formatIndianNumber = (num: number): string => {
  if (num === 0) return '0.00';
  const absNum = Math.abs(num);
  const formatted = absNum.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return num < 0 ? `(${formatted})` : formatted;
};

const LedgerReport: React.FC = () => {
  const { userId, companyId, financialYearStart } = useCompany();
  const [data, setData] = useState<LedgerReportItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedLedger, setSelectedLedger] = useState<string | undefined>(undefined);
  const [selectedLedgerName, setSelectedLedgerName] = useState<string>('');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs(financialYearStart),
    dayjs()
  ]);

  const fetchLedgerReport = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    if (!selectedLedger) {
      message.warning('Please select a ledger');
      return;
    }

    setLoading(true);
    try {
      const fromDate = dateRange[0].format('YYYY-MM-DD');
      const toDate = dateRange[1].format('YYYY-MM-DD');

      const result = await window.api.getLedgerReport(
        userId,
        companyId,
        selectedLedger,
        fromDate,
        toDate
      );
      setData(result || []);
    } catch (error) {
      console.error('Error fetching ledger report:', error);
      message.error('Failed to fetch ledger report');
    } finally {
      setLoading(false);
    }
  };

  const handleLedgerChange = (value: string) => {
    setSelectedLedger(value);
  };

  const calculateTotals = () => {
    return data.reduce(
      (acc, item) => ({
        debit: acc.debit + item.debit,
        credit: acc.credit + item.credit
      }),
      { debit: 0, credit: 0 }
    );
  };

  const totals = calculateTotals();
  const closingBalance = data.length > 0 ? data[data.length - 1].balance : 0;

  const columns: ColumnsType<LedgerReportItem> = [
    {
      title: 'Date',
      dataIndex: 'date',
      key: 'date',
      width: 120,
      render: (date: string) => dayjs(date).format('DD-MM-YYYY')
    },
    {
      title: 'Voucher Number',
      dataIndex: 'voucher_number',
      key: 'voucher_number',
      width: 150
    },
    {
      title: 'Type',
      dataIndex: 'voucher_type',
      key: 'voucher_type',
      width: 120
    },
    {
      title: 'Particulars',
      dataIndex: 'contra_ledger',
      key: 'contra_ledger',
      width: 250
    },
    {
      title: 'Debit',
      dataIndex: 'debit',
      key: 'debit',
      align: 'right',
      width: 150,
      render: (value: number) => value > 0 ? formatIndianNumber(value) : '-'
    },
    {
      title: 'Credit',
      dataIndex: 'credit',
      key: 'credit',
      align: 'right',
      width: 150,
      render: (value: number) => value > 0 ? formatIndianNumber(value) : '-'
    },
    {
      title: 'Balance',
      dataIndex: 'balance',
      key: 'balance',
      align: 'right',
      width: 150,
      render: (value: number) => (
        <Text strong style={{ color: value >= 0 ? '#52c41a' : '#ff4d4f' }}>
          {formatIndianNumber(Math.abs(value))} {value >= 0 ? 'Dr' : 'Cr'}
        </Text>
      )
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3}>Ledger Report</Title>
          </div>

          <Space size="middle" wrap>
            <LedgerSelect
              value={selectedLedger}
              onChange={handleLedgerChange}
              style={{ width: 300 }}
              placeholder="Select a ledger"
            />
            <RangePicker
              value={dateRange}
              onChange={(dates) => {
                if (dates && dates[0] && dates[1]) {
                  setDateRange([dates[0], dates[1]]);
                }
              }}
              format="DD-MM-YYYY"
            />
            <Button
              type="primary"
              onClick={fetchLedgerReport}
              loading={loading}
              disabled={!selectedLedger}
            >
              Generate Report
            </Button>
          </Space>

          {selectedLedgerName && (
            <div>
              <Text strong style={{ fontSize: '16px' }}>Ledger: </Text>
              <Text style={{ fontSize: '16px' }}>{selectedLedgerName}</Text>
              <br />
              <Text type="secondary">
                Period: {dateRange[0].format('DD MMM YYYY')} to {dateRange[1].format('DD MMM YYYY')}
              </Text>
            </div>
          )}

          <Table
            columns={columns}
            dataSource={data}
            rowKey="id"
            loading={loading}
            pagination={{
              pageSize: 50,
              showSizeChanger: true,
              showTotal: (total) => `Total ${total} entries`
            }}
            scroll={{ x: 1200, y: 600 }}
            bordered
            summary={() => (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ fontWeight: 'bold', backgroundColor: '#fafafa' }}>
                  <Table.Summary.Cell index={0} colSpan={4}>
                    <Text strong>Total</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <Text strong>{formatIndianNumber(totals.debit)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">
                    <Text strong>{formatIndianNumber(totals.credit)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    <Text strong style={{ color: closingBalance >= 0 ? '#52c41a' : '#ff4d4f' }}>
                      {formatIndianNumber(Math.abs(closingBalance))} {closingBalance >= 0 ? 'Dr' : 'Cr'}
                    </Text>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            )}
          />
        </Space>
      </Card>
    </div>
  );
};

export default LedgerReport;
