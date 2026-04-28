'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { cn, formatMoney } from '@/lib/utils';
import type { Doctor } from '@/types';
import { MainLayout } from '@/components/Layout/MainLayout';
import {
  ArrowLeft,
  User,
  Calendar,
  Clock,
  FileText,
  AlertCircle,
  Loader2,
  Star,
  Building,
} from 'lucide-react';

const consultationTypes = [
  { value: 'text', label: '图文问诊', description: '通过文字、图片与医生交流', price: 2000, icon: <FileText size={24} /> },
  { value: 'voice', label: '语音问诊', description: '通过语音通话与医生交流', price: 3000, icon: <Clock size={24} /> },
  { value: 'video', label: '视频问诊', description: '通过视频通话与医生面对面交流', price: 5000, icon: <Calendar size={24} /> },
];

const NewConsultationContent = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuthStore();
  
  const doctorId = searchParams.get('doctorId');
  const symptomsParam = searchParams.get('symptoms');
  
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [selectedType, setSelectedType] = useState<string>('text');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [symptomInput, setSymptomInput] = useState('');
  const [symptomDuration, setSymptomDuration] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  useEffect(() => {
    if (symptomsParam) {
      try {
        const parsed = JSON.parse(decodeURIComponent(symptomsParam));
        setSymptoms(parsed);
        if (parsed.length > 0) {
          setChiefComplaint(parsed.join('、'));
        }
      } catch (e) {
        console.error('Failed to parse symptoms:', e);
      }
    }
  }, [symptomsParam]);
  
  useEffect(() => {
    if (!doctorId) return;
    
    const fetchDoctor = async () => {
      setIsLoading(true);
      
      try {
        const response = await api.doctors.get(doctorId);
        if (response.success && response.data) {
          setDoctor(response.data as Doctor);
        }
      } catch (err) {
        setError('加载医生信息失败');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchDoctor();
  }, [doctorId]);
  
  const addSymptom = () => {
    if (symptomInput.trim() && !symptoms.includes(symptomInput.trim())) {
      setSymptoms([...symptoms, symptomInput.trim()]);
      setSymptomInput('');
    }
  };
  
  const removeSymptom = (symptom: string) => {
    setSymptoms(symptoms.filter(s => s !== symptom));
  };
  
  const handleSymptomKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addSymptom();
    }
  };
  
  const selectedTypeData = consultationTypes.find(t => t.value === selectedType);
  const totalPrice = selectedTypeData?.price || 0;
  
  const handleSubmit = async () => {
    if (!doctorId || !chiefComplaint.trim()) return;
    
    setIsSubmitting(true);
    setError(null);
    
    try {
      const response = await api.consultations.create({
        doctorId,
        type: selectedType,
        chiefComplaint,
        symptoms,
      });
      
      if (response.success && response.data) {
        const consultation = response.data as any;
        
        const paymentResponse = await api.payments.create({
          orderId: consultation.id,
          orderType: 'consultation',
          amount: totalPrice,
          paymentMethod: 'alipay',
        });
        
        if (paymentResponse.success && paymentResponse.data) {
          router.push(`/payments/${(paymentResponse.data as any).id}?redirect=/consultations/${consultation.id}`);
        } else {
          router.push(`/consultations/${consultation.id}`);
        }
      } else {
        setError(response.message || '创建问诊失败');
      }
    } catch (err) {
      setError('创建问诊失败，请稍后重试');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="animate-spin text-primary-600" size={32} />
      </div>
    );
  }
  
  if (!doctorId) {
    return (
      <div className="p-6">
        <div className="text-center py-16">
          <AlertCircle className="mx-auto text-gray-300 mb-4" size={64} />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">未选择医生</h2>
          <p className="text-gray-500 mb-4">请先选择医生再发起问诊</p>
          <button
            onClick={() => router.push('/triage')}
            className="btn-primary"
          >
            返回智能分诊
          </button>
        </div>
      </div>
    );
  }
  
  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center space-x-4 mb-6">
          <button
            onClick={() => router.back()}
            className="text-gray-500 hover:text-gray-700"
          >
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-2xl font-bold text-gray-900">发起问诊</h1>
        </div>
        
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center space-x-2 text-red-700">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          </div>
        )}
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">选择医生</h2>
              </div>
              <div className="card-body">
                {doctor && (
                  <div className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg">
                    <div className="w-16 h-16 bg-primary-100 rounded-xl flex items-center justify-center">
                      <User className="text-primary-600" size={32} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <h3 className="text-lg font-semibold text-gray-900">{doctor.name}</h3>
                        <span className="text-sm text-primary-600">{doctor.title}</span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        {doctor.department} · {doctor.specialization?.join('、')}
                      </p>
                      <div className="flex items-center space-x-4 mt-2">
                        <span className="flex items-center text-sm text-gray-500">
                          <Building size={14} className="mr-1" />
                          {doctor.hospital || '智慧医疗'}
                        </span>
                        <span className="flex items-center text-sm text-gray-500">
                          <Star size={14} className="mr-1 text-yellow-500" />
                          {doctor.rating || 4.9} 分
                        </span>
                        <span className="flex items-center text-sm text-gray-500">
                          <User size={14} className="mr-1" />
                          从业 {doctor.yearsOfExperience || 10} 年
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-primary-600">
                        ¥{(doctor.consultationFee / 100).toFixed(2)}
                      </p>
                      <p className="text-xs text-gray-500">图文问诊起</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">选择问诊类型</h2>
              </div>
              <div className="card-body">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {consultationTypes.map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => setSelectedType(type.value)}
                      className={cn(
                        'p-4 rounded-xl border-2 text-left transition-all duration-200',
                        selectedType === type.value
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-gray-200 hover:border-gray-300'
                      )}
                    >
                      <div className={cn(
                        'w-12 h-12 rounded-lg flex items-center justify-center mb-3',
                        selectedType === type.value ? 'bg-primary-100 text-primary-600' : 'bg-gray-100 text-gray-400'
                      )}>
                        {type.icon}
                      </div>
                      <p className={cn(
                        'font-semibold',
                        selectedType === type.value ? 'text-primary-700' : 'text-gray-900'
                      )}>
                        {type.label}
                      </p>
                      <p className="text-sm text-gray-500 mt-1">{type.description}</p>
                      <p className="text-lg font-semibold text-primary-600 mt-2">
                        ¥{(type.price / 100).toFixed(2)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">描述您的症状</h2>
              </div>
              <div className="card-body space-y-4">
                <div>
                  <label className="input-label">主要症状 <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="请简要描述您的主要症状"
                    value={chiefComplaint}
                    onChange={(e) => setChiefComplaint(e.target.value)}
                  />
                </div>
                
                <div>
                  <label className="input-label">症状列表</label>
                  <div className="flex items-center space-x-2 mb-2">
                    <input
                      type="text"
                      className="input-field flex-1"
                      placeholder="输入症状后按回车添加"
                      value={symptomInput}
                      onChange={(e) => setSymptomInput(e.target.value)}
                      onKeyPress={handleSymptomKeyPress}
                    />
                    <button
                      type="button"
                      onClick={addSymptom}
                      className="btn-secondary"
                    >
                      添加
                    </button>
                  </div>
                  {symptoms.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {symptoms.map((symptom) => (
                        <span
                          key={symptom}
                          className="inline-flex items-center px-3 py-1 bg-primary-50 text-primary-700 rounded-full text-sm"
                        >
                          {symptom}
                          <button
                            type="button"
                            onClick={() => removeSymptom(symptom)}
                            className="ml-2 hover:text-primary-900"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                
                <div>
                  <label className="input-label">症状持续时间</label>
                  <select
                    className="input-field"
                    value={symptomDuration}
                    onChange={(e) => setSymptomDuration(e.target.value)}
                  >
                    <option value="">请选择</option>
                    <option value="less_than_day">不到1天</option>
                    <option value="1_3_days">1-3天</option>
                    <option value="3_7_days">3-7天</option>
                    <option value="1_2_weeks">1-2周</option>
                    <option value="more_than_2_weeks">2周以上</option>
                  </select>
                </div>
                
                <div>
                  <label className="input-label">既往病史</label>
                  <textarea
                    className="input-field"
                    rows={3}
                    placeholder="如有高血压、糖尿病等慢性病，或药物过敏史，请在此说明"
                    value={medicalHistory}
                    onChange={(e) => setMedicalHistory(e.target.value)}
                  />
                </div>
                
                <div>
                  <label className="input-label">上传检查报告（可选）</label>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                    <FileText className="mx-auto text-gray-300 mb-2" size={48} />
                    <p className="text-gray-500">点击或拖拽上传图片或PDF文件</p>
                    <p className="text-sm text-gray-400 mt-1">支持 JPG、PNG、PDF 格式</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="space-y-6">
            <div className="card sticky top-6">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">费用明细</h2>
              </div>
              <div className="card-body space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">{selectedTypeData?.label}</span>
                  <span className="font-medium text-gray-900">
                    ¥{((selectedTypeData?.price || 0) / 100).toFixed(2)}
                  </span>
                </div>
                
                <div className="border-t border-gray-200 pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-semibold text-gray-900">合计</span>
                    <span className="text-2xl font-bold text-primary-600">
                      ¥{(totalPrice / 100).toFixed(2)}
                    </span>
                  </div>
                </div>
                
                <button
                  onClick={handleSubmit}
                  disabled={!chiefComplaint.trim() || isSubmitting}
                  className="btn-primary w-full flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting && <Loader2 className="animate-spin" size={20} />}
                  <span>{isSubmitting ? '提交中...' : '提交订单并支付'}</span>
                </button>
                
                <p className="text-center text-xs text-gray-400">
                  提交即表示同意用户协议和隐私政策
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const NewConsultationPage = () => {
  return (
    <MainLayout>
      <NewConsultationContent />
    </MainLayout>
  );
};

export default NewConsultationPage;
