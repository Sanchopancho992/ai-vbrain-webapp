"use client"
import { useState, useEffect } from 'react'
import { Card, Typography, message, Spin } from 'antd'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

const { Title } = Typography

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D']

export function Analytics() {
  const [predictionTypesData, setPredictionTypesData] = useState<any[]>([])
  const [durationData, setDurationData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAnalyticsData()
  }, [])

  const fetchAnalyticsData = async () => {
    try {
      const response = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + 'api/admin/analytics', {
        credentials: 'include'
      })
      if (response.ok) {
        const data = await response.json()
        setPredictionTypesData(data.prediction_types)
        setDurationData(data.average_durations)
      } else {
        message.error('Failed to fetch analytics data')
      }
    } catch (error) {
      console.error('Error fetching analytics data:', error)
      message.error('Error fetching analytics data')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center p-8">
        <Spin size="large" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <Title level={3}>Prediction Types Distribution</Title>
        <ResponsiveContainer width="100%" height={400}>
          <PieChart>
            <Pie
              data={predictionTypesData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`}
              outerRadius={120}
              fill="#8884d8"
              dataKey="count"
            >
              {predictionTypesData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </Card>

      <Card>
        <Title level={3}>Average Prediction Duration by Type</Title>
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={durationData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="prediction_type" />
            <YAxis label={{ value: 'Duration (seconds)', angle: -90, position: 'insideLeft' }} />
            <Tooltip formatter={(value) => [`${value}s`, 'Average Duration']} />
            <Legend />
            <Bar dataKey="avg_duration" fill="#8884d8" />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  )
}