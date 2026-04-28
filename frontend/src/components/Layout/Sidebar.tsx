'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import {
  Home,
  Calendar,
  MessageSquare,
  FileText,
  Pill,
  CreditCard,
  Users,
  Settings,
  LogOut,
  User,
  Stethoscope,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles?: string[];
}

const navItems: NavItem[] = [
  { label: '首页', href: '/dashboard', icon: <Home size={20} /> },
  { label: '问诊管理', href: '/consultations', icon: <MessageSquare size={20} />, roles: ['patient', 'doctor'] },
  { label: '预约挂号', href: '/appointments', icon: <Calendar size={20} />, roles: ['patient', 'doctor'] },
  { label: '我的病历', href: '/medical-records', icon: <FileText size={20} />, roles: ['patient', 'doctor'] },
  { label: '处方管理', href: '/prescriptions', icon: <Pill size={20} />, roles: ['patient', 'doctor', 'pharmacist'] },
  { label: '药品中心', href: '/medicines', icon: <Pill size={20} />, roles: ['patient', 'doctor', 'pharmacist'] },
  { label: '支付记录', href: '/payments', icon: <CreditCard size={20} />, roles: ['patient'] },
  { label: '用户管理', href: '/admin/users', icon: <Users size={20} />, roles: ['admin'] },
  { label: '个人设置', href: '/settings', icon: <Settings size={20} /> },
];

const roleLabels: Record<string, string> = {
  patient: '患者',
  doctor: '医生',
  pharmacist: '药师',
  admin: '管理员',
};

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  
  const filteredNavItems = navItems.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );
  
  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };
  
  return (
    <div className="fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-gray-200 flex flex-col">
      <div className="h-16 flex items-center px-6 border-b border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
            <Stethoscope className="text-white" size={24} />
          </div>
          <span className="text-lg font-bold text-gray-900">智慧医疗</span>
        </div>
      </div>
      
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full" />
            ) : (
              <User className="text-primary-600" size={20} />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{user?.name || '用户'}</p>
            <p className="text-xs text-gray-500 truncate">
              {user?.role ? roleLabels[user.role] : ''}
            </p>
          </div>
        </div>
      </div>
      
      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto custom-scrollbar">
        {filteredNavItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors duration-200',
                isActive
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      
      <div className="px-4 py-4 border-t border-gray-200">
        <button
          onClick={handleLogout}
          className="flex items-center space-x-3 px-4 py-3 w-full text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
        >
          <LogOut size={20} />
          <span>退出登录</span>
        </button>
      </div>
    </div>
  );
}
