import React from 'react';
import { Card, Typography, Result } from 'antd';

const { Title } = Typography;

const GSTR4: React.FC = () => {
  return (
    <Card>
      <Result
        status="info"
        title="GSTR-4 (Composition Scheme)"
        subTitle="This return is applicable for composition scheme taxpayers. Feature will be available for companies registered under Composition scheme."
      />
    </Card>
  );
};

export default GSTR4;
