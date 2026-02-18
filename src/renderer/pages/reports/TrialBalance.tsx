import React, { useState, useEffect } from 'react';
import { Card, Table, DatePicker, Space, Typography, Button, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { Dayjs } from 'dayjs';
import { useCompany } from '../../hooks/useCompany';

const { RangePicker } = DatePicker;
const { Title } = Typography;

interface TrialBalanceRaw {
  ledgerId: string;
  ledgerName: string;
  groupName: string;
  nature: string;
  openingBalance: number;
  openingBalanceType: string;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  closingBalanceType: string;
}

interface TrialBalanceItem {
  ledgerId: string;
  ledgerName: string;
  groupName: string;
  nature: string;
  opening_debit: number;
  opening_credit: number;
  total_debit: number;
  total_credit: number;
  closing_debit: number;
  closing_credit: number;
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

const TrialBalance: React.FC = () => {
  const { userId, companyId, financialYearStart } = useCompany();
  const [data, setData] = useState<TrialBalanceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs(financialYearStart),
    dayjs()
  ]);

  const fetchTrialBalance = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    setLoading(true);
    try {
      const fromDate = dateRange[0].format('YYYY-MM-DD');
      const toDate = dateRange[1].format('YYYY-MM-DD');

      const rawResult: TrialBalanceRaw[] = await window.api.getTrialBalance(userId, companyId, fromDate, toDate);
      // Convert backend format (balance + type) to separate debit/credit columns
      const mapped: TrialBalanceItem[] = (rawResult || []).map(row => ({
        ledgerId: row.ledgerId,
        ledgerName: row.ledgerName,
        groupName: row.groupName,
        nature: row.nature,
        opening_debit: row.openingBalanceType === 'Dr' ? row.openingBalance : 0,
        opening_credit: row.openingBalanceType === 'Cr' ? row.openingBalance : 0,
        total_debit: row.totalDebit,
        total_credit: row.totalCredit,
        closing_debit: row.closingBalanceType === 'Dr' ? row.closingBalance : 0,
        closing_credit: row.closingBalanceType === 'Cr' ? row.closingBalance : 0,
      }));
      setData(mapped);
    } catch (error) {
      console.error('Error fetching trial balance:', error);
      message.error('Failed to fetch trial balance data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrialBalance();
  }, [userId, companyId]);

  const calculateTotals = () => {
    return data.reduce(
      (acc, item) => ({
        opening_debit: acc.opening_debit + item.opening_debit,
        opening_credit: acc.opening_credit + item.opening_credit,
        total_debit: acc.total_debit + item.total_debit,
        total_credit: acc.total_credit + item.total_credit,
        closing_debit: acc.closing_debit + item.closing_debit,
        closing_credit: acc.closing_credit + item.closing_credit
      }),
      {
        opening_debit: 0,
        opening_credit: 0,
        total_debit: 0,
        total_credit: 0,
        closing_debit: 0,
        closing_credit: 0
      }
    );
  };

  const totals = calculateTotals();

  const columns: ColumnsType<TrialBalanceItem> = [
    {
      title: 'Ledger Name',
      dataIndex: 'ledgerName',
      key: 'ledgerName',
      fixed: 'left',
      width: 200
    },
    {
      title: 'Group',
      dataIndex: 'groupName',
      key: 'groupName',
      width: 150
    },
    {
      title: 'Nature',
      dataIndex: 'nature',
      key: 'nature',
      width: 100
    },
    {
      title: 'Opening Balance',
      children: [
        {
          title: 'Debit',
          dataIndex: 'opening_debit',
          key: 'opening_debit',
          align: 'right',
          width: 120,
          render: (value: number) => formatIndianNumber(value)
        },
        {
          title: 'Credit',
          dataIndex: 'opening_credit',
          key: 'opening_credit',
          align: 'right',
          width: 120,
          render: (value: number) => formatIndianNumber(value)
        }
      ]
    },
    {
      title: 'Total Debit',
      dataIndex: 'total_debit',
      key: 'total_debit',
      align: 'right',
      width: 120,
      render: (value: number) => formatIndianNumber(value)
    },
    {
      title: 'Total Credit',
      dataIndex: 'total_credit',
      key: 'total_credit',
      align: 'right',
      width: 120,
      render: (value: number) => formatIndianNumber(value)
    },
    {
      title: 'Closing Balance',
      children: [
        {
          title: 'Debit',
          dataIndex: 'closing_debit',
          key: 'closing_debit',
          align: 'right',
          width: 120,
          render: (value: number) => formatIndianNumber(value)
        },
        {
          title: 'Credit',
          dataIndex: 'closing_credit',
          key: 'closing_credit',
          align: 'right',
          width: 120,
          render: (value: number) => formatIndianNumber(value)
        }
      ]
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3}>Trial Balance</Title>
            <Space>
              <RangePicker
                value={dateRange}
                onChange={(dates) => {
                  if (dates && dates[0] && dates[1]) {
                    setDateRange([dates[0], dates[1]]);
                  }
                }}
                format="DD-MM-YYYY"
              />
              <Button type="primary" onClick={fetchTrialBalance} loading={loading}>
                Generate Report
              </Button>
            </Space>
          </div>

          <Table
            columns={columns}
            dataSource={data}
            rowKey="ledgerId"
            loading={loading}
            pagination={false}
            scroll={{ x: 1200, y: 600 }}
            bordered
            summary={() => (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ fontWeight: 'bold', backgroundColor: '#fafafa' }}>
                  <Table.Summary.Cell index={0} colSpan={3}>
                    Total
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    {formatIndianNumber(totals.opening_debit)}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">
                    {formatIndianNumber(totals.opening_credit)}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    {formatIndianNumber(totals.total_debit)}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} align="right">
                    {formatIndianNumber(totals.total_credit)}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={5} align="right">
                    {formatIndianNumber(totals.closing_debit)}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={6} align="right">
                    {formatIndianNumber(totals.closing_credit)}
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

export default TrialBalance;
