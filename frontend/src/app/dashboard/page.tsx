'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { formatDate, formatMoney, getStatusText, getStatusColor } from '@/lib/utils';
import {
  Calendar,
  MessageSquare,
  FileText,
  Pill,
  CreditCard,
  ArrowRight,
  Clock,
  User,
} from 'lucide-react';
import type { Consultation, Prescription, Payment } from '@/types';
import { MainLayout } from '@/components/Layout/MainLayout';

const DashboardContent = () => {
  const { user } = useAuthStore();
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        
        const [consultationsRes, prescriptionsRes, paymentsRes] = await Promise.all([
          api.consultations.list({ limit: 5 }),
          api.prescriptions.list({ limit: 5 }),
          api.payments.list({ limit: 5 }),
        ]);
        
        if (consultationsRes.success && consultationsRes.data) {
          setConsultations((consultationsRes.data as unknown as { consultations: Consultation[] }).consultations || []);
        }
        if (prescriptionsRes.success && prescriptionsRes.data) {
          setPrescriptions((prescriptionsRes.data as unknown as { prescriptions: Prescription[] }).prescriptions || []);
        }
        if (paymentsRes.success && paymentsRes.data) {
          setPayments((paymentsRes.data as unknown as { payments: Payment[] }).payments || []);
        }
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, []);
  
  const statCards = user?.role === 'patient'
    ? [
        { icon: <MessageSquare size={24} />, label: '我的问诊', value: '0', color: 'bg-blue-100 text-blue-600', href: '/consultations' },
        { icon: <FileText size={24} />, label: '我的病历', value: '0', color: 'bg-purple-100 text-purple-600', href: '/medical-records' },
        { icon: <Pill size={24} />, label: '我的处方', value: '0', color: 'bg-green-100 text-green-600', href: '/prescriptions' },
        { icon: <CreditCard size={24} />, label: '待支付', value: '0', color: 'bg-orange-100 text-orange-600', href: '/payments' },
      ]
    : user?.role === 'doctor'
    ? [
        { icon: <MessageSquare size={24} />, label: '待接诊', value: '0', color: 'bg-blue-100 text-blue-600', href: '/consultations' },
        { icon: <MessageSquare size={24} />, label: '问诊中', value: '0', color: 'bg-purple-100 text-purple-600', href: '/consultations' },
        { icon: <Pill size={24} />, label: '今日处方', value: '0', color: 'bg-green-100 text-green-600', href: '/prescriptions' },
        { icon: <User size={24} />, label: '我的患者', value: '0', color: 'bg-orange-100 text-orange-600', href: '/patients' },
      ]
    : [
        { icon: <Pill size={24} />, label: '待审核', value: '0', color: 'bg-yellow-100 text-yellow-600', href: '/prescriptions' },
        { icon: <Pill size={24} />, label: '已审核', value: '0', color: 'bg-green-100 text-green-600', href: '/prescriptions' },
        { icon: <Calendar size={24} />, label: '今日发药', value: '0', color: 'bg-blue-100 text-blue-600', href: '/prescriptions' },
        { icon: <CreditCard size={24} />, label: '待取药', value: '0', color: 'bg-purple-100 text-purple-600', href: '/prescriptions' },
      ];
  
  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          欢迎回来，{user?.name}
        </h1>
        <p className="text-gray-600 mt-1">
          {formatDate(new Date(), 'yyyy年MM月dd日 EEEE')}
        </p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((card, index) => (
          <div
            key={index}
            className="card p-6 hover:shadow-md transition-shadow cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 mb-1">{card.label}</p>
                <p className="text-3xl font-bold text-gray-900">{card.value}</p>
              </div>
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${card.color}`}>
                {card.icon}
              </div>
            </div>
          </div>
        ))}
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">最近问诊</h2>
            <a href="/consultations" className="text-primary-600 hover:text-primary-700 text-sm flex items-center">
              查看全部 <ArrowRight size={16} className="ml-1" />
            </a>
          </div>
          <div className="card-body">
            {consultations.length > 0 ? (
              <div className="space-y-4">
                {consultations.slice(0, 3).map((consultation) => (
                  <div
                    key={consultation.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                        <MessageSquare className="text-primary-600" size={20} />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{consultation.chiefComplaint}</p>
                        <div className="flex items-center space-x-2 text-sm text-gray-500">
                          <Clock size={14} />
                          <span>{formatDate(consultation.createdAt, 'MM-dd HH:mm')}</span>
                        </div>
                      </div>
                    </div>
                    <span className={`status-badge ${getStatusColor(consultation.status)}`}>
                      {getStatusText(consultation.status)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <MessageSquare className="mx-auto text-gray-300 mb-3" size={48} />
                <p className="text-gray-500">暂无问诊记录</p>
              </div>
            )}
          </div>
        </div>
        
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">最近处方</h2>
            <a href="/prescriptions" className="text-primary-600 hover:text-primary-700 text-sm flex items-center">
              查看全部 <ArrowRight size={16} className="ml-1" />
            </a>
          </div>
          <div className="card-body">
            {prescriptions.length > 0 ? (
              <div className="space-y-4">
                {prescriptions.slice(0, 3).map((prescription) => (
                  <div
                    key={prescription.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                        <Pill className="text-green-600" size={20} />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">
                          {prescription.items.length} 种药品
                        </p>
                        <div className="flex items-center space-x-2 text-sm text-gray-500">
                          <CreditCard size={14} />
                          <span>{formatMoney(prescription.totalPrice)}</span>
                        </div>
                      </div>
                    </div>
                    <span className={`status-badge ${getStatusColor(prescription.status)}`}>
                      {getStatusText(prescription.status)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Pill className="mx-auto text-gray-300 mb-3" size={48} />
                <p className="text-gray-500">暂无处方记录</p>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {user?.role === 'patient' && (
        <div className="mt-6 card">
          <div className="card-header">
            <h2 className="text-lg font-semibold text-gray-900">快速入口</h2>
          </div>
          <div className="card-body">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <a
                href="/triage"
                className="flex flex-col items-center p-4 bg-blue-50 rounded-xl hover:bg-blue-100 transition-colors"
              >
                <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mb-3">
                  <User className="text-white" size={24} />
                </div>
                <span className="font-medium text-gray-900">智能分诊</span>
              </a>
              <a
                href="/appointments"
                className="flex flex-col items-center p-4 bg-green-50 rounded-xl hover:bg-green-100 transition-colors"
              >
                <div className="w-12 h-12 bg-green-600 rounded-xl flex items-center justify-center mb-3">
                  <Calendar className="text-white" size={24} />
                </div>
                <span className="font-medium text-gray-900">预约挂号</span>
              </a>
              <a
                href="/medicines"
                className="flex flex-col items-center p-4 bg-purple-50 rounded-xl hover:bg-purple-100 transition-colors"
              >
                <div className="w-12 h-12 bg-purple-600 rounded-xl flex items-center justify-center mb-3">
                  <Pill className="text-white" size={24} />
                </div>
                <span className="font-medium text-gray-900">药品中心</span>
              </a>
              <a
                href="/medical-records"
                className="flex flex-col items-center p-4 bg-orange-50 rounded-xl hover:bg-orange-100 transition-colors"
              >
                <div className="w-12 h-12 bg-orange-600 rounded-xl flex items-center justify-center mb-3">
                  <FileText className="text-white" size={24} />
                </div>
                <span className="font-medium text-gray-900">我的病历</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function DashboardPage() {
  return (
    <MainLayout>
      <DashboardContent />
    </MainLayout>
  );
}
