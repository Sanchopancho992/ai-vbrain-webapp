"use client"
import { useState , useEffect} from 'react'
import { Card, Button, Typography,message, Form, Input } from 'antd'
import { EyeInvisibleOutlined, EyeTwoTone } from '@ant-design/icons'
import { useRouter } from "next/navigation";
import AntdThemeProvider from '@/app/AntdThemeProvider';

const { Title, Text } = Typography

interface LoginFormProps {
  onSwitchToSignUpAction?: () => void
}

export default function LoginForm({ onSwitchToSignUpAction  = ()=>{}}: LoginFormProps) {
  const [form] = Form.useForm();


  const [clientReady, setClientReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const [showForm, setShowForm] = useState(false)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [showLogo, setShowLogo] = useState(false)
  const [showButton, setShowButton] = useState(false)

  useEffect(() => {
    setClientReady(true);
  }, []);

  useEffect(() => {
    // Start the entrance sequence when component mounts
    const logoTimer = setTimeout(() => {
      setShowLogo(true)
    }, 300)

    const buttonTimer = setTimeout(() => {
      setShowButton(true)
    }, 1000)

    return () => {
      clearTimeout(logoTimer)
      clearTimeout(buttonTimer)
    }
  }, [])

  const handleLoginClick = () => {
    setIsTransitioning(true)
    // Delay showing form to allow button animation to complete
    setTimeout(() => {
      setShowForm(true)
      setIsTransitioning(false)
    }, 600)
  }

  const onFinish = async (values: any) => {
    setIsLoading(true);
    const formData = new URLSearchParams();
    formData.append('username', values.email);  // ✅ use 'username'
    formData.append('password', values.password);

    try {
      const res = await fetch((process.env.NEXT_PUBLIC_DOMAIN || 'https://api.ai-vbrain.com/') + 'api/login', {
        method: 'POST',
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        credentials: 'include',
        body: formData.toString()
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Error ${res.status}`);
      }

      const { token } = await res.json();

      // Store the token as a cookie for middleware authentication
      document.cookie = `access_token=${token}; path=/; max-age=86400; secure; samesite=lax`;
      
      message.success('Login successful!');
      form.resetFields();
      router.push('/scanner');

    } catch (error) {
      console.error("Login error:", error);
      message.error(`Login failed: ${error}`);
    } finally {
      setIsLoading(false);
    }
  };

if (!showForm) {
    return (
      <AntdThemeProvider>
      <div className = "bg-black h-screen w-screen justify-center content-center">
      <div 
        className={`transition-all duration-700 ease-out ${isTransitioning ? 'scale-95 opacity-80' : 'scale-100 opacity-100'}`}
        style={{ display: 'flex', flexDirection: 'column', gap: '32px', alignItems: 'center' }}
      >
        <div
          className={`transition-all duration-700 ease-out ${
            showLogo ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-75 translate-y-8'
          }`}
          style={{
            transform: showLogo ? 'translateY(0) scale(1)' : 'translateY(20px) scale(0.8)',
          }}
        >
          <img 
            src="/images/logo.png"
            alt="Logo" 
            className={`transition-all duration-700 ease-out ${
              isTransitioning ? 'scale-75 blur-sm' : 'scale-100'
            }`}
            style={{ 
              width: isTransitioning ? '540px' : '780px', 
              borderRadius: '24px',
              objectFit: 'cover',
              filter: isTransitioning ? 'brightness(0.8)' : 'brightness(1)',
              boxShadow: showLogo ? '0 15px 35px rgba(0, 0, 0, 0.3), 0 5px 15px rgba(0, 0, 0, 0.2)' : 'none',
            }} 
          />
        </div>
        
        <div
          className={`transition-all duration-600 ease-out ${
            showButton ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-90 translate-y-4'
          }`}
          style={{
            transform: showButton ? 'translateY(0) scale(1)' : 'translateY(15px) scale(0.9)',
          }}
        >
          <Button
            type="primary"
            size="large"
            onClick={handleLoginClick}
            disabled={isTransitioning || !showButton}
            className={`transition-all duration-500 hover-scale ${
              isTransitioning ? 'scale-110 shadow-2xl' : 'scale-100'
            }`}
            style={{ 
              padding: '12px 48px',
              height: 'auto',
              fontSize: '16px',
              fontWeight: 500,
              borderRadius: isTransitioning ? '24px' : '12px',
              transform: isTransitioning ? 'translateY(-10px)' : 'translateY(0)',
              background: isTransitioning ? 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--accent)))' : 'linear-gradient(135deg, rgba(60, 67, 107, 0.5), rgba(220, 255, 157, 0.2))',
              boxShadow: isTransitioning ? '0 20px 40px -10px hsl(var(--primary) / 0.4)' : (showButton ? '0 4px 15px rgba(0, 0, 0, 0.2)' : 'none'),
              color: isTransitioning ? "black" : "white"
            }}
          >
            {isTransitioning ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              'Log In'
            )}
          </Button>
        </div>
      </div>
      </div>
      </AntdThemeProvider>
    )
  }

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
            Welcome Back
          </Title>
          <Text type="secondary">
            Enter your credentials to access your account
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
            rules={[{ required: true, message: 'Please input your password!' }]}
        >
            <Input.Password
            placeholder="••••••••"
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
            {isLoading ? 'Signing In...' : 'Sign In'}
            </Button>

            )}
            
        </Form.Item>
        </Form>

        <div style={{ textAlign: 'center', marginTop: '24px' }}>
          <Text type="secondary">Do not have an account? </Text>
          <Button 
            type="link" 
            onClick={onSwitchToSignUpAction}
            style={{ padding: 0, fontWeight: 500 }}
          >
            Sign up
          </Button>
        </div>
      </div>
    </div>
    </div>
    </AntdThemeProvider>
  )
}