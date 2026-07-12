"use client"
import { useState, useEffect, useCallback, useRef } from 'react'
import { Select, Table, Card, Typography, message, Spin, Button, Modal, Form, Input } from 'antd'

const { Title } = Typography
const { Option } = Select

export function DatabaseAdmin() {
  const [tables, setTables] = useState<string[]>([])
  const [selectedTable, setSelectedTable] = useState<string>('')
  const [tableData, setTableData] = useState<any[]>([])
  const [columns, setColumns] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [tablesLoading, setTablesLoading] = useState(true)
  const [editModalVisible, setEditModalVisible] = useState(false)
  const [editingUser, setEditingUser] = useState<any>(null)
  const [form] = Form.useForm()
  const [filterOptions, setFilterOptions] = useState<{user_ids: number[], prediction_types: string[]}>({user_ids: [], prediction_types: []})
  const [selectedUserId, setSelectedUserId] = useState<number | undefined>(undefined)
  const [selectedPredictionType, setSelectedPredictionType] = useState<string | undefined>(undefined)
  const [rowCount, setRowCount] = useState<number>(0)
  const debounceTimer = useRef<NodeJS.Timeout | null>(null)

  // Fetch all tables on component mount
  useEffect(() => {
    fetchTables()
  }, [])

  // Fetch table data when selected table changes
  useEffect(() => {
    if (selectedTable) {
      fetchTableData(selectedTable)
      if (selectedTable === 'user_predictions') {
        fetchFilterOptions()
      }
    }
  }, [selectedTable])

  // Debounced fetch for filter changes
  const debouncedFetchTableData = useCallback((tableName: string) => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current)
    }
    
    debounceTimer.current = setTimeout(() => {
      fetchTableData(tableName)
    }, 300) // 300ms delay
  }, [selectedUserId, selectedPredictionType])

  // Fetch filtered data when filters change
  useEffect(() => {
    if (selectedTable === 'user_predictions') {
      debouncedFetchTableData(selectedTable)
    }
  }, [selectedUserId, selectedPredictionType, debouncedFetchTableData])

  const fetchTables = async () => {
    try {
      const response = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + 'api/admin/tables', {
        credentials: 'include'
      })
      if (response.ok) {
        const data = await response.json()
        setTables(data.tables)
      } else {
        message.error('Failed to fetch tables')
      }
    } catch (error) {
      console.error('Error fetching tables:', error)
      message.error('Error fetching tables')
    } finally {
      setTablesLoading(false)
    }
  }

  const fetchTableData = async (tableName: string) => {
    setLoading(true)
    try {
      let url = (process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + `api/admin/table/${tableName}`
      
      // Add query parameters for user_predictions filtering
      if (tableName === 'user_predictions') {
        const params = new URLSearchParams()
        if (selectedUserId) params.append('user_id', selectedUserId.toString())
        if (selectedPredictionType) params.append('prediction_type', selectedPredictionType)
        if (params.toString()) url += `?${params.toString()}`
      }
      
      const response = await fetch(url, {
        credentials: 'include'
      })
      if (response.ok) {
        const data = await response.json()
        setTableData(data.data)
        setRowCount(data.data.length)
        
        // Generate columns from data
        if (data.data.length > 0) {
          const cols = Object.keys(data.data[0])
            .filter(key => key !== 'hashed_password')
            .map(key => ({
              title: key,
              dataIndex: key,
              key: key,
              render: (text: any) => text ? String(text) : ''
            }))
          
          // Add edit button for users table
          if (tableName === 'users') {
            cols.push({
              title: 'Actions',
              key: 'actions',
              render: (_: any, record: any) => (
                <Button 
                  type="primary" 
                  size="small"
                  onClick={() => handleEditUser(record)}
                >
                  Edit
                </Button>
              )
            } as any)
          }
          
          setColumns(cols)
        } else {
          setColumns([])
        }
      } else {
        message.error(`Failed to fetch data for table ${tableName}`)
      }
    } catch (error) {
      console.error('Error fetching table data:', error)
      message.error('Error fetching table data')
    } finally {
      setLoading(false)
    }
  }

  const fetchFilterOptions = async () => {
    try {
      const response = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + 'api/admin/filter-options', {
        credentials: 'include'
      })
      if (response.ok) {
        const data = await response.json()
        setFilterOptions(data)
      }
    } catch (error) {
      console.error('Error fetching filter options:', error)
    }
  }

  const handleEditUser = (user: any) => {
    setEditingUser(user)
    form.setFieldsValue({
      email: user.email,
      access_role: user.access_role
    })
    setEditModalVisible(true)
  }

  const handleUpdateUser = async (values: any) => {
    try {
      const response = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + `api/admin/user/${editingUser.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(values)
      })
      
      if (response.ok) {
        message.success('User updated successfully')
        setEditModalVisible(false)
        form.resetFields()
        // Refresh table data
        fetchTableData(selectedTable)
      } else {
        message.error('Failed to update user')
      }
    } catch (error) {
      console.error('Error updating user:', error)
      message.error('Error updating user')
    }
  }

  return (
    <>
      <Card className="mb-4">
        <div className="mb-4">
          <label className="block mb-2 font-medium">Select Table:</label>
          <Select
            placeholder="Choose a table"
            style={{ width: 300 }}
            value={selectedTable}
            onChange={setSelectedTable}
            loading={tablesLoading}
          >
            {tables.map(table => (
              <Option key={table} value={table}>{table}</Option>
            ))}
          </Select>
        </div>
      </Card>

      {selectedTable && (
        <Card className="transition-all duration-300 ease-in-out mx-10">
          <div className="flex justify-between items-center mb-4">
            <Title level={3}>Table: {selectedTable}</Title>
            <div className="text-lg font-medium transition-all duration-200">Rows: {rowCount}</div>
          </div>
          
          {selectedTable === 'user_predictions' && (
            <div className="mb-4 flex gap-4 transition-all duration-300 ease-in-out">
              <div>
                <label className="block mb-2 font-medium">Filter by User ID:</label>
                <Select
                  placeholder="All users"
                  style={{ width: 200 }}
                  value={selectedUserId}
                  onChange={setSelectedUserId}
                  allowClear
                  loading={loading}
                >
                  <Option value={""}>All</Option>
                  {filterOptions.user_ids.map(id => (
                    <Option key={id} value={id}>{id}</Option>
                  ))}
                </Select>
              </div>
              
              <div>
                <label className="block mb-2 font-medium">Filter by Prediction Type:</label>
                <Select
                  placeholder="All types"
                  style={{ width: 200 }}
                  value={selectedPredictionType}
                  onChange={setSelectedPredictionType}
                  allowClear
                  loading={loading}
                >
                  <Option value={""}>All</Option>
                  {filterOptions.prediction_types.map(type => (
                    <Option key={type} value={type}>{type}</Option>
                  ))}
                </Select>
              </div>
            </div>
          )}
          
          <div className="transition-all duration-300 ease-in-out">
            {loading ? (
              <div className="flex justify-center p-8">
                <Spin size="large" />
              </div>
            ) : (
              <Table
                columns={columns}
                dataSource={tableData}
                rowKey={(record, index) => index || 0}
                scroll={{ x: true }}
                pagination={{ pageSize: 50 }}
                loading={loading}
              />
            )}
          </div>
        </Card>
      )}
      
      <Modal
        title="Edit User"
        open={editModalVisible}
        onCancel={() => {
          setEditModalVisible(false)
          form.resetFields()
        }}
        footer={null}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateUser}
        >
          <Form.Item
            name="email"
            label="Email"
            rules={[{ required: true, type: 'email', message: 'Please enter a valid email' }]}
          >
            <Input />
          </Form.Item>
          
          <Form.Item
            name="access_role"
            label="Role"
          >
            <Select>
              <Option value="admin">Admin</Option>
              <Option value="user">User</Option>
            </Select>
          </Form.Item>
          
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              Confirm
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}