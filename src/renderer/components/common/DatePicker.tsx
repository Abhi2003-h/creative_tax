import React from 'react';
import { DatePicker as AntDatePicker } from 'antd';
import type { DatePickerProps } from 'antd';

const DatePicker: React.FC<DatePickerProps> = (props) => {
  return <AntDatePicker format="DD/MM/YYYY" {...props} style={{ width: '100%', ...props.style }} />;
};

export default DatePicker;
