import React, { useState, useEffect } from 'react';
import { Card, Table, DatePicker, Space, Typography, Button, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { Dayjs } from 'dayjs';
import { useCompany } from '../../hooks/useCompany';
import ItemSelect from '../../components/common/ItemSelect';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

interface StockLedgerItem {
  id: number;
  date: string;
  voucher_number: string;
  voucher_type: string;
  qty_in: number;
  qty_out: number;
  rate: number;
  balance_qty: number;
  balance_value: number;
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

const formatQuantity = (num: number): string => {
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

const StockLedger: React.FC = () => {
  const { userId, companyId, financialYearStart } = useCompany();
  const [data, setData] = useState<StockLedgerItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | undefined>(undefined);
  const [selectedItemName, setSelectedItemName] = useState<string>('');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs(financialYearStart),
    dayjs()
  ]);

  const fetchStockLedger = async () => {
    if (!userId || !companyId) {
      message.error('User or company not selected');
      return;
    }

    if (!selectedItem) {
      message.warning('Please select an item');
      return;
    }

    setLoading(true);
    try {
      const fromDate = dateRange[0].format('YYYY-MM-DD');
      const toDate = dateRange[1].format('YYYY-MM-DD');

      const result = await window.api.getStockLedger(
        userId,
        companyId,
        selectedItem,
        fromDate,
        toDate
      );
      setData(result || []);
    } catch (error) {
      console.error('Error fetching stock ledger:', error);
      message.error('Failed to fetch stock ledger');
    } finally {
      setLoading(false);
    }
  };

  const handleItemChange = (value: string) => {
    setSelectedItem(value);
  };

  const calculateTotals = () => {
    return data.reduce(
      (acc, item) => ({
        qty_in: acc.qty_in + item.qty_in,
        qty_out: acc.qty_out + item.qty_out
      }),
      { qty_in: 0, qty_out: 0 }
    );
  };

  const totals = calculateTotals();
  const closingQty = data.length > 0 ? data[data.length - 1].balance_qty : 0;
  const closingValue = data.length > 0 ? data[data.length - 1].balance_value : 0;

  const columns: ColumnsType<StockLedgerItem> = [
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
      title: 'Qty In',
      dataIndex: 'qty_in',
      key: 'qty_in',
      align: 'right',
      width: 120,
      render: (value: number) => value > 0 ? (
        <Text style={{ color: '#52c41a' }}>{formatQuantity(value)}</Text>
      ) : '-'
    },
    {
      title: 'Qty Out',
      dataIndex: 'qty_out',
      key: 'qty_out',
      align: 'right',
      width: 120,
      render: (value: number) => value > 0 ? (
        <Text style={{ color: '#ff4d4f' }}>{formatQuantity(value)}</Text>
      ) : '-'
    },
    {
      title: 'Rate',
      dataIndex: 'rate',
      key: 'rate',
      align: 'right',
      width: 120,
      render: (value: number) => formatIndianNumber(value)
    },
    {
      title: 'Balance Qty',
      dataIndex: 'balance_qty',
      key: 'balance_qty',
      align: 'right',
      width: 130,
      render: (value: number) => (
        <Text strong>{formatQuantity(value)}</Text>
      )
    },
    {
      title: 'Balance Value',
      dataIndex: 'balance_value',
      key: 'balance_value',
      align: 'right',
      width: 150,
      render: (value: number) => (
        <Text strong>{formatIndianNumber(value)}</Text>
      )
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3}>Stock Ledger</Title>
          </div>

          <Space size="middle" wrap>
            <ItemSelect
              value={selectedItem}
              onChange={handleItemChange}
              style={{ width: 300 }}
              placeholder="Select an item"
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
              onClick={fetchStockLedger}
              loading={loading}
              disabled={!selectedItem}
            >
              Generate Report
            </Button>
          </Space>

          {selectedItemName && (
            <div>
              <Text strong style={{ fontSize: '16px' }}>Item: </Text>
              <Text style={{ fontSize: '16px' }}>{selectedItemName}</Text>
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
              showTotal: (total) => `Total ${total} transactions`
            }}
            scroll={{ x: 1200, y: 600 }}
            bordered
            summary={() => (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ fontWeight: 'bold', backgroundColor: '#fafafa' }}>
                  <Table.Summary.Cell index={0} colSpan={3}>
                    <Text strong>Total</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <Text strong style={{ color: '#52c41a' }}>{formatQuantity(totals.qty_in)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">
                    <Text strong style={{ color: '#ff4d4f' }}>{formatQuantity(totals.qty_out)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    -
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} align="right">
                    <Text strong>{formatQuantity(closingQty)}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={5} align="right">
                    <Text strong style={{ fontSize: '15px', color: '#52c41a' }}>
                      ₹ {formatIndianNumber(closingValue)}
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

export default StockLedger;
