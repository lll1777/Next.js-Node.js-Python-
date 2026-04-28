'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { Stethoscope, Eye, EyeOff, Loader2, User, Stethoscope as Doctor, Pill, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RegisterFormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: 'patient' | 'doctor' | 'pharmacist';
}

const roleOptions = [
  { value: 'patient', label: '患者', icon: <User size={20} />, description: '预约问诊，查看病历，购买药品' },
  { value: 'doctor', label: '医生', icon: <Doctor size={20} />, description: '在线问诊，开具处方，管理患者' },
  { value: 'pharmacist', label: '药师', icon: <Pill size={20} />, description: '处方审核，药品管理，发药服务' },
];

export default function RegisterPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<'patient' | 'doctor' | 'pharmacist'>('patient');
  
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>();
  
  const password = watch('password');
  
  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await api.auth.register({
        email: data.email,
        password: data.password,
        name: data.name,
        role: selectedRole,
      });
      
      if (response.success) {
        router.push('/login?registered=true');
      } else {
        setError(response.message || '注册失败');
      }
    } catch {
      setError('注册时发生错误，请稍后重试');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-white flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-3 mb-4">
            <div className="w-12 h-12 bg-primary-600 rounded-xl flex items-center justify-center">
              <Stethoscope className="text-white" size={28} />
            </div>
            <span className="text-2xl font-bold text-gray-900">智慧医疗</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">创建账户</h1>
          <p className="text-gray-600 mt-2">加入智慧医疗平台，享受便捷的在线医疗服务</p>
        </div>
        
        <div className="card p-8">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}
          
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <label className="input-label">选择角色</label>
              <div className="grid grid-cols-3 gap-3">
                {roleOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setSelectedRole(option.value as typeof selectedRole)}
                    className={cn(
                      'p-4 rounded-lg border-2 transition-all duration-200 text-center',
                      selectedRole === option.value
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-gray-200 hover:border-gray-300'
                    )}
                  >
                    <div className={cn(
                      'w-10 h-10 mx-auto mb-2 rounded-lg flex items-center justify-center',
                      selectedRole === option.value ? 'bg-primary-100 text-primary-600' : 'bg-gray-100 text-gray-400'
                    )}>
                      {option.icon}
                    </div>
                    <p className={cn(
                      'text-sm font-medium',
                      selectedRole === option.value ? 'text-primary-700' : 'text-gray-600'
                    )}>
                      {option.label}
                    </p>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm text-gray-500 text-center">
                {roleOptions.find(o => o.value === selectedRole)?.description}
              </p>
            </div>
            
            <div>
              <label className="input-label">姓名</label>
              <input
                type="text"
                className={cn('input-field', errors.name && 'border-red-500')}
                placeholder="请输入真实姓名"
                {...register('name', {
                  required: '请输入姓名',
                  minLength: { value: 2, message: '姓名至少2个字符' },
                })}
              />
              {errors.name && (
                <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
              )}
            </div>
            
            <div>
              <label className="input-label">邮箱</label>
              <input
                type="email"
                className={cn('input-field', errors.email && 'border-red-500')}
                placeholder="请输入邮箱地址"
                {...register('email', {
                  required: '请输入邮箱',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: '请输入有效的邮箱地址',
                  },
                })}
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
              )}
            </div>
            
            <div>
              <label className="input-label">密码</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className={cn('input-field pr-12', errors.password && 'border-red-500')}
                  placeholder="请输入密码（至少6个字符）"
                  {...register('password', {
                    required: '请输入密码',
                    minLength: { value: 6, message: '密码至少6个字符' },
                  })}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
              )}
            </div>
            
            <div>
              <label className="input-label">确认密码</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  className={cn('input-field pr-12', errors.confirmPassword && 'border-red-500')}
                  placeholder="请再次输入密码"
                  {...register('confirmPassword', {
                    required: '请确认密码',
                    validate: (value) => value === password || '两次输入的密码不一致',
                  })}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => setSetShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="mt-1 text-sm text-red-600">{errors.confirmPassword.message}</p>
              )}
            </div>
            
            <div className="flex items-start">
              <input
                type="checkbox"
                id="agreement"
                className="mt-1 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                required
              />
              <label htmlFor="agreement" className="ml-2 text-sm text-gray-600">
                我已阅读并同意{' '}
                <Link href="#" className="text-primary-600 hover:text-primary-700">
                  用户协议
                </Link>{' '}
                和{' '}
                <Link href="#" className="text-primary-600 hover:text-primary-700">
                  隐私政策
                </Link>
              </label>
            </div>
            
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full flex items-center justify-center space-x-2"
            >
              {isLoading && <Loader2 className="animate-spin" size={20} />}
              <span>{isLoading ? '注册中...' : '注册'}</span>
            </button>
          </form>
          
          <div className="mt-6 text-center">
            <p className="text-gray-600">
              已有账户？{' '}
              <Link href="/login" className="text-primary-600 hover:text-primary-700 font-medium">
                立即登录
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function setSetShowConfirmPassword(arg0: boolean): void {
  throw new Error('Function not implemented.');
}
