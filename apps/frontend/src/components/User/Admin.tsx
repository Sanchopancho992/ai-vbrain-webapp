"use client"
import { useState } from 'react'
import { Tabs, Card, Typography } from 'antd'
import { DatabaseAdmin } from './DatabaseAdmin'
import { Analytics } from './Analytics'

const { Title } = Typography

export function Admin() {
  const [activeTab, setActiveTab] = useState('database')

  const tabItems = [
    {
      key: 'database',
      label: 'Database Admin',
      children: <DatabaseAdmin />
    },
    {
      key: 'analytics',
      label: 'Analytics',
      children: <Analytics />
    }
  ]

  return (
    <div className="p-6 bg-black min-h-screen mx-50">
      <Card className="mb-4">
        <Title level={2}>Admin Panel</Title>
      </Card>
      
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={tabItems}
        size="large"
      />
    </div>
  )
}
