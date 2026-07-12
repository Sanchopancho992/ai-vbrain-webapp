"use client";
import { Form, Input, Button, message, Typography } from "antd";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AntdThemeProvider from "@/app/AntdThemeProvider";
import { EyeInvisibleOutlined, EyeTwoTone } from '@ant-design/icons'

const { Title, Text } = Typography


interface RegisterFormProps {
  onSwitchToLogInAction?: () => void
}

export default function RegisterForm({onSwitchToLogInAction= ()=> {}}:RegisterFormProps) {
  const [form] = Form.useForm();
  const [clientReady, setClientReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setClientReady(true);
  }, []);

  const onFinish = async (values: any) => {
    setIsLoading(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/'}api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Error ${res.status}`);
      }
      const { access_token } = await res.json();
      message.success('Registration successful!');
      form.resetFields();
      router.push("/scanner")
    } catch (error) {
      console.error("Registration error:", error);
      message.error(`Registration failed: ${error}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AntdThemeProvider>
      <div className = "bg-black h-screen w-screen justify-center content-center">
        <div 
          className="animate-fade-in"
          style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '16px', 
            alignItems: 'center',
            animation: 'fade-in 0.8s ease-out, scale-in 0.6s ease-out 0.2s both'
          }}
        >
          <img 
            src="/images/logo.png" 
            alt="Logo" 
            className="transition-all duration-700 ease-out"
            style={{ 
              width: '480px', 
              borderRadius: '16px',
              objectFit: 'cover',
              marginBottom: '16px',
              animation: 'scale-in 0.5s ease-out 0.4s both, fade-in 0.6s ease-out 0.3s both'
            }} 
          />  
          {/* Custom glassmorphism container replacing Ant Design Card */}
          <div 
            className="w-full max-w-[480px] bg-card/20 backdrop-blur-xl border border-primary/20 shadow-glow rounded-lg p-6"
            style={{
              background: 'linear-gradient(135deg, rgba(60, 67, 107, 0.25), rgba(220, 255, 157, 0.1))',
              backdropFilter: 'blur(20px)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(220, 255, 157, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.15)',
              animation: 'fade-in 0.8s ease-out 0.6s both, scale-in 0.6s ease-out 0.7s both'
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <Title level={2} className="bg-gradient-primary bg-clip-text text-transparent mb-2">
                Create account
              </Title>
              <Text type="secondary">
                Join us today and start your journey
              </Text>
            </div>
            
            <Form
            form={form}
            layout="vertical"
            onFinish={onFinish}
            requiredMark={false}
            style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
            >
            <Form.Item
                name="email"
                label={<Text>Email</Text>}
                rules={[
                { required: true, message: 'Please input your email!' },
                { type: 'email', message: 'Please enter a valid email!' }
                ]}
            >
                <Input
                placeholder="you@example.com" 
                size="large"
                />
            </Form.Item>
            
            <Form.Item
            name="password"
            label={<Text>Password</Text>}
            rules={[
              { required: true, message: 'Please input your password!' },
              { min: 6, message: 'Password must be at least 6 characters long!' }
            ]}
          >
            <Input.Password
              placeholder="Create a password"
              size="large"
              iconRender={(visible) => (visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />)}
            />
          </Form.Item>
          
          <Form.Item
            name="confirmPassword"
            label={<Text>Confirm Password</Text>}
            dependencies={['password']}
            rules={[
              { required: true, message: 'Please confirm your password!' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve()
                  }
                  return Promise.reject(new Error('The passwords do not match!'))
                },
              }),
            ]}
          >
            <Input.Password
              placeholder="Confirm your password"
              size="large"
              iconRender={(visible) => (visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />)}
            />
          </Form.Item>
            
            <Form.Item shouldUpdate style={{ marginBottom: 0, marginTop: '8px' }}>
                {() => (
                <Button
                type="primary"
                htmlType="submit"
                loading={isLoading}
                size="large"
                disabled={
                    !clientReady ||
                    !form.isFieldsTouched(true) ||
                    !!form.getFieldsError().filter(({ errors }) => errors.length)
                        .length
                }
                block
                >
                {isLoading ? 'Creating Account...' : 'Create Account'}
                </Button>
    
                )}
                
            </Form.Item>
            </Form>
    
            <div style={{ textAlign: 'center', marginTop: '24px' }}>
              <Text type="secondary">Already have an account? </Text>
              <Button 
                type="link" 
                onClick={onSwitchToLogInAction}
                style={{ padding: 0, fontWeight: 500 }}
              >
                Log In
              </Button>
            </div>
          </div>
        </div>
      </div>
    </AntdThemeProvider>
  );
}
