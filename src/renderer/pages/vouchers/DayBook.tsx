import React, { useState, useEffect } from 'react';
import { Card, Table, Space, Typography, DatePicker, message, Button } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useCompany } from '../../hooks/useCompany';
import dayjs, { Dayjs } from 'dayjs';

const { Title } = Typography;
const { RangePicker } = DatePicker;

interface DayBookEntry {
  voucher_id: number;
  voucher_date: string;
  type_name: string;
  voucher_number: string;
  party_name: string;
  total_amount: number;
}

const DayBook: React.FC = () => {
  const { userId, companyId } = useCompany();
  const [entries, setEntries] = useState<DayBookEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Default to current month
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().startOf('month'),
    dayjs().endOf('month'),
  ]);

  const columns: ColumnsType<DayBookEntry> = [
    {
      title: 'Date',
      dataIndex: 'voucher_date',
      key: 'voucher_date',
      render: (date: string) => new Date(date).toLocaleDateString(),
      sorter: (a, b) => new Date(a.voucher_date).getTime() - new Date(b.voucher_date).getTime(),
    },
    {
      title: 'Voucher Type',
      dataIndex: 'type_name',
      key: 'type_name',
    },
    {
      title: 'Voucher Number',
      dataIndex: 'voucher_number',
      key: 'voucher_number',
    },
    {
      title: 'Party Name',
      dataIndex: 'party_name',
      key: 'party_name',
    },
    {
      title: 'Total Amount',
      dataIndex: 'total_amount',
      key: 'total_amount',
      align: 'right',
      render: (amount: number) => `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    },
  ];

  const loadDayBook = async () => {
    if (!userId || !companyId || !dateRange) return;

    setLoading(true);
    try {
      const fromDate = dateRange[0].format('YYYY-MM-DD');
      const toDate = dateRange[1].format('YYYY-MM-DD');

      const result = await window.api.getDayBook(userId, companyId, fromDate, toDate);
      setEntries(result || []);
    } catch (error) {
      message.error('Failed to load day book entries');
      console.error('Error loading day book:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDayBook();
  }, [userId, companyId]);

  const handleDateRangeChange = (dates: null | [Dayjs | null, Dayjs | null]) => {
    if (dates && dates[0] && dates[1]) {
      setDateRange([dates[0], dates[1]]);
    }
  };

  const handleRefresh = () => {
    loadDayBook();
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card>
        <Title level={3}>Day Book</Title>
        <Space size="middle">
          <RangePicker
            value={dateRange}
            onChange={handleDateRangeChange}
            format="DD/MM/YYYY"
          />
          <Button type="primary" onClick={handleRefresh}>
            View
          </Button>
        </Space>
      </Card>

      <Card title={`Day Book Entries (${dateRange[0].format('DD/MM/YYYY')} - ${dateRange[1].format('DD/MM/YYYY')})`}>
        <Table
          columns={columns}
          dataSource={entries}
          rowKey="voucher_id"
          loading={loading}
          pagination={{ pageSize: 20 }}
          summary={(pageData) => {
            const total = pageData.reduce((sum, record) => sum + record.total_amount, 0);
            return (
              <Table.Summary fixed>
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0} colSpan={4}>
                    <strong>Total</strong>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <strong>₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            );
          }}
        />
      </Card>
    </Space>
  );
};

export default DayBook;
