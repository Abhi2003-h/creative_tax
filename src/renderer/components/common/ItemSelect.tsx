import React, { useEffect, useState } from 'react';
import { Select } from 'antd';
import { useCompany } from '../../hooks/useCompany';

interface ItemSelectProps {
  value?: string;
  onChange?: (value: string, item?: any) => void;
  placeholder?: string;
  style?: React.CSSProperties;
  disabled?: boolean;
}

const ItemSelect: React.FC<ItemSelectProps> = ({ value, onChange, placeholder, style, disabled }) => {
  const { userId, companyId } = useCompany();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId || !companyId) return;
    setLoading(true);
    window.api.getItems(userId, companyId).then((data: any[]) => {
      setItems(data || []);
      setLoading(false);
    }).catch((err: any) => {
      console.error('Failed to load items:', err);
      setLoading(false);
    });
  }, [userId, companyId]);

  const handleChange = (val: string) => {
    const selectedItem = items.find(i => i.id === val);
    onChange?.(val, selectedItem);
  };

  return (
    <Select
      showSearch
      value={value}
      onChange={handleChange}
      placeholder={placeholder || 'Select Item'}
      loading={loading}
      disabled={disabled}
      style={{ width: '100%', ...style }}
      optionFilterProp="label"
      options={items.map(i => ({ value: i.id, label: `${i.item_name} (${i.hsn_code})` }))}
    />
  );
};

export default ItemSelect;
