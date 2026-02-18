import React, { useEffect, useState } from 'react';
import { Select } from 'antd';
import { useCompany } from '../../hooks/useCompany';

interface LedgerSelectProps {
  value?: string;
  onChange?: (value: string) => void;
  filters?: { groupId?: string; isParty?: boolean; isBankAccount?: boolean };
  placeholder?: string;
  style?: React.CSSProperties;
  disabled?: boolean;
}

const LedgerSelect: React.FC<LedgerSelectProps> = ({ value, onChange, filters, placeholder, style, disabled }) => {
  const { userId, companyId } = useCompany();
  const [ledgers, setLedgers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId || !companyId) return;
    setLoading(true);
    window.api.getLedgers(userId, companyId, filters).then((data: any[]) => {
      setLedgers(data || []);
      setLoading(false);
    }).catch((err: any) => {
      console.error('Failed to load ledgers:', err);
      setLoading(false);
    });
  }, [userId, companyId, filters?.groupId, filters?.isParty, filters?.isBankAccount]);

  return (
    <Select
      showSearch
      value={value}
      onChange={onChange}
      placeholder={placeholder || 'Select Ledger'}
      loading={loading}
      disabled={disabled}
      style={{ width: '100%', ...style }}
      optionFilterProp="label"
      options={ledgers.map(l => ({ value: l.id, label: `${l.ledger_name} (${l.group_name})` }))}
    />
  );
};

export default LedgerSelect;
