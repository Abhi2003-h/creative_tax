import React from 'react';
import { Layout } from 'antd';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import StatusBar from './StatusBar';
import ErrorBoundary from '../common/ErrorBoundary';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';

const { Content } = Layout;

const AppLayout: React.FC = () => {
  useKeyboardShortcuts();

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sidebar />
      <Layout>
        <Header />
        <Content style={{ margin: '16px', padding: '16px', background: '#fff', borderRadius: 4, overflow: 'auto' }}>
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </Content>
        <StatusBar />
      </Layout>
    </Layout>
  );
};

export default AppLayout;
