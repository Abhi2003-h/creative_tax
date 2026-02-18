import React, { useState, useCallback } from 'react';
import { InputNumber } from 'antd';

interface AmountInputProps {
  value?: number;
  onChange?: (value: number | null) => void;
  placeholder?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
}

function formatIndian(val: number | undefined): string {
  if (val === undefined || val === null) return '';
  const isNeg = val < 0;
  const abs = Math.abs(val);
  const parts = abs.toFixed(2).split('.');
  const int = parts[0];
  const dec = parts[1];
  let formatted = '';
  if (int.length <= 3) {
    formatted = int;
  } else {
    formatted = int.substring(int.length - 3);
    let rem = int.substring(0, int.length - 3);
    while (rem.length > 2) {
      formatted = rem.substring(rem.length - 2) + ',' + formatted;
      rem = rem.substring(0, rem.length - 2);
    }
    if (rem.length > 0) formatted = rem + ',' + formatted;
  }
  return (isNeg ? '-' : '') + formatted + '.' + dec;
}

const AmountInput: React.FC<AmountInputProps> = ({ value, onChange, placeholder, disabled, style }) => {
  return (
    <InputNumber
      value={value}
      onChange={onChange}
      placeholder={placeholder || '0.00'}
      disabled={disabled}
      style={{ width: '100%', ...style }}
      formatter={(val) => formatIndian(val as number)}
      parser={(val) => parseFloat((val || '0').replace(/,/g, '')) as any}
      precision={2}
      min={0}
    />
  );
};

export default AmountInput;
