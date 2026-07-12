"use client"
import { useState } from 'react'
import LoginForm  from './LoginForm'
import  RegisterForm  from './RegisterForm'

export default function AuthContainer()  {
  const [isSignUp, setIsSignUp] = useState(false)

  return (
    <div className="flex justify-center">
      {isSignUp ? (
        <RegisterForm onSwitchToLogInAction={() => setIsSignUp(false)} />
      ) : (
        <LoginForm onSwitchToSignUpAction={() => setIsSignUp(true)} />
      )}
    </div>
  )
}