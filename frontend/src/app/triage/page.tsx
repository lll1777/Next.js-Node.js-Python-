'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { cn, getStatusColor, getStatusText } from '@/lib/utils';
import type { TriageResult, Department, Doctor } from '@/types';
import { MainLayout } from '@/components/Layout/MainLayout';
import {
  Stethoscope,
  Search,
  ChevronRight,
  ArrowRight,
  Loader2,
  AlertCircle,
  Clock,
  User,
  Building,
  Star,
} from 'lucide-react';

const commonSymptoms = [
  '发热', '咳嗽', '头痛', '腹痛', '腹泻', '恶心',
  '胸闷', '胸痛', '呼吸困难', '头晕', '乏力', '失眠',
  '关节疼痛', '皮疹', '过敏', '咽喉痛', '鼻塞', '流涕',
  '呕吐', '胃痛', '背痛', '肌肉酸痛', '视力模糊', '耳鸣',
];

const departments = [
  { id: '1', name: '内科', nameEn: 'Internal Medicine', description: '诊治内科常见疾病' },
  { id: '2', name: '外科', nameEn: 'Surgery', description: '诊治外科常见疾病' },
  { id: '3', name: '儿科', nameEn: 'Pediatrics', description: '儿童健康与疾病诊治' },
  { id: '4', name: '妇产科', nameEn: 'Obstetrics and Gynecology', description: '女性健康与妊娠管理' },
  { id: '5', name: '皮肤科', nameEn: 'Dermatology', description: '皮肤疾病诊治' },
  { id: '6', name: '眼科', nameEn: 'Ophthalmology', description: '眼部疾病诊治' },
  { id: '7', name: '耳鼻喉科', nameEn: 'ENT', description: '耳鼻喉疾病诊治' },
  { id: '8', name: '精神科', nameEn: 'Psychiatry', description: '心理健康与精神疾病' },
];

const symptomDurations = [
  { value: 'less_than_day', label: '不到1天' },
  { value: '1_3_days', label: '1-3天' },
  { value: '3_7_days', label: '3-7天' },
  { value: '1_2_weeks', label: '1-2周' },
  { value: 'more_than_2_weeks', label: '2周以上' },
];

const TriageContent = () => {
  const router = useRouter();
  const { user } = useAuthStore();
  const [step, setStep] = useState<'select' | 'analyze' | 'result'>('select');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [symptomDuration, setSymptomDuration] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [triageResult, setTriageResult] = useState<TriageResult | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  
  const filteredSymptoms = searchTerm
    ? commonSymptoms.filter(s => s.includes(searchTerm))
    : commonSymptoms;
  
  const toggleSymptom = (symptom: string) => {
    setSelectedSymptoms(prev =>
      prev.includes(symptom)
        ? prev.filter(s => s !== symptom)
        : [...prev, symptom]
    );
  };
  
  const handleAnalyze = async () => {
    if (selectedSymptoms.length === 0) return;
    
    setIsAnalyzing(true);
    setStep('analyze');
    
    try {
      const response = await api.triage.analyze({
        symptoms: selectedSymptoms,
        duration: symptomDuration,
      });
      
      if (response.success && response.data) {
        setTriageResult(response.data as TriageResult);
        setStep('result');
      }
    } catch (error) {
      console.error('Triage analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };
  
  const handleSelectDepartment = async (deptId: string) => {
    setSelectedDepartment(deptId);
    
    try {
      const response = await api.doctors.list({ department: deptId });
      if (response.success && response.data) {
        setDoctors((response.data as unknown as { doctors: Doctor[] }).doctors || []);
      }
    } catch (error) {
      console.error('Failed to fetch doctors:', error);
    }
  };
  
  const handleStartConsultation = (doctorId: string) => {
    router.push(`/consultations/new?doctorId=${doctorId}&symptoms=${encodeURIComponent(JSON.stringify(selectedSymptoms))}`);
  };
  
  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">智能分诊</h1>
        <p className="text-gray-600 mt-1">根据您的症状，为您推荐合适的科室和医生</p>
      </div>
      
      <div className="max-w-4xl mx-auto">
        {step === 'select' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">选择您的症状</h2>
                <p className="text-sm text-gray-500 mt-1">请选择您目前出现的症状（可多选）</p>
              </div>
              <div className="card-body">
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                  <input
                    type="text"
                    className="input-field pl-10"
                    placeholder="搜索症状..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                
                <div className="flex flex-wrap gap-2">
                  {filteredSymptoms.map((symptom) => (
                    <button
                      key={symptom}
                      type="button"
                      onClick={() => toggleSymptom(symptom)}
                      className={cn(
                        'px-4 py-2 rounded-full text-sm font-medium transition-all duration-200',
                        selectedSymptoms.includes(symptom)
                          ? 'bg-primary-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      )}
                    >
                      {symptom}
                    </button>
                  ))}
                </div>
                
                {selectedSymptoms.length > 0 && (
                  <div className="mt-4 p-3 bg-primary-50 rounded-lg">
                    <p className="text-sm text-primary-700">
                      已选择 <span className="font-semibold">{selectedSymptoms.length}</span> 个症状：
                      {selectedSymptoms.join('、')}
                    </p>
                  </div>
                )}
              </div>
            </div>
            
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">症状持续时间</h2>
              </div>
              <div className="card-body">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {symptomDurations.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setSymptomDuration(option.value)}
                      className={cn(
                        'p-3 rounded-lg border-2 text-sm font-medium transition-all duration-200',
                        symptomDuration === option.value
                          ? 'border-primary-500 bg-primary-50 text-primary-700'
                          : 'border-gray-200 hover:border-gray-300 text-gray-700'
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            
            <div className="flex justify-between items-center">
              <p className="text-sm text-gray-500">
                {selectedSymptoms.length > 0 
                  ? `已选择 ${selectedSymptoms.length} 个症状，准备开始分析` 
                  : '请至少选择一个症状'}
              </p>
              <button
                onClick={handleAnalyze}
                disabled={selectedSymptoms.length === 0}
                className="btn-primary flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>开始分诊</span>
                <ArrowRight size={20} />
              </button>
            </div>
          </div>
        )}
        
        {step === 'analyze' && (
          <div className="card">
            <div className="card-body py-16">
              <div className="text-center">
                <Loader2 className="animate-spin text-primary-600 mx-auto mb-4" size={48} />
                <h2 className="text-xl font-semibold text-gray-900 mb-2">正在分析您的症状...</h2>
                <p className="text-gray-500">AI 正在根据您的症状进行智能分诊，请稍候</p>
              </div>
            </div>
          </div>
        )}
        
        {step === 'result' && triageResult && (
          <div className="space-y-6">
            <div className={cn(
              'card border-l-4',
              triageResult.urgency === 'emergency' ? 'border-l-red-500' :
              triageResult.urgency === 'high' ? 'border-l-orange-500' :
              triageResult.urgency === 'medium' ? 'border-l-yellow-500' :
              'border-l-green-500'
            )}>
              <div className="card-header">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-900">分诊结果</h2>
                  <span className={cn('status-badge', getStatusColor(triageResult.urgency))}>
                    {triageResult.urgency === 'emergency' && <AlertCircle className="mr-1" size={14} />}
                    {getStatusText(triageResult.urgency)}
                  </span>
                </div>
              </div>
              <div className="card-body">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="font-medium text-gray-900 mb-2">推荐科室</h3>
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center">
                        <Stethoscope className="text-primary-600" size={24} />
                      </div>
                      <div>
                        <p className="font-semibold text-lg text-gray-900">{triageResult.department}</p>
                        <p className="text-sm text-gray-500">置信度：{Math.round(triageResult.confidence * 100)}%</p>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h3 className="font-medium text-gray-900 mb-2">分析摘要</h3>
                    <p className="text-gray-600 text-sm">{triageResult.analysisSummary}</p>
                  </div>
                </div>
                
                {triageResult.urgency === 'emergency' || triageResult.urgency === 'high' ? (
                  <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-start space-x-3">
                      <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
                      <div>
                        <p className="font-medium text-red-800">紧急提示</p>
                        <p className="text-sm text-red-700 mt-1">
                          根据您的症状，建议您尽快就医。如有胸痛、呼吸困难、严重疼痛等症状，请立即拨打急救电话。
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
            
            <div className="card">
              <div className="card-header">
                <h2 className="text-lg font-semibold text-gray-900">选择科室</h2>
                <p className="text-sm text-gray-500 mt-1">系统为您推荐了以下科室，您也可以自行选择</p>
              </div>
              <div className="card-body">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {departments.map((dept) => (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => handleSelectDepartment(dept.id)}
                      className={cn(
                        'p-4 rounded-xl border-2 text-left transition-all duration-200',
                        triageResult.department === dept.name
                          ? 'border-primary-500 bg-primary-50'
                          : selectedDepartment === dept.id
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-gray-200 hover:border-gray-300'
                      )}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <p className={cn(
                          'font-semibold',
                          triageResult.department === dept.name || selectedDepartment === dept.id
                            ? 'text-primary-700'
                            : 'text-gray-900'
                        )}>
                          {dept.name}
                        </p>
                        {triageResult.department === dept.name && (
                          <span className="text-xs bg-primary-600 text-white px-2 py-0.5 rounded-full">
                            推荐
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">{dept.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            
            {selectedDepartment && (
              <div className="card">
                <div className="card-header">
                  <h2 className="text-lg font-semibold text-gray-900">选择医生</h2>
                </div>
                <div className="card-body">
                  {doctors.length > 0 ? (
                    <div className="space-y-4">
                      {doctors.map((doctor) => (
                        <div
                          key={doctor.id}
                          className="flex items-center justify-between p-4 border border-gray-200 rounded-xl hover:border-primary-300 transition-colors"
                        >
                          <div className="flex items-center space-x-4">
                            <div className="w-16 h-16 bg-gray-100 rounded-xl flex items-center justify-center">
                              <User className="text-gray-400" size={32} />
                            </div>
                            <div>
                              <div className="flex items-center space-x-2">
                                <p className="font-semibold text-gray-900">{doctor.name}</p>
                                <span className="text-sm text-primary-600">{doctor.title}</span>
                              </div>
                              <div className="flex items-center space-x-4 mt-1 text-sm text-gray-500">
                                <span className="flex items-center">
                                  <Building size={14} className="mr-1" />
                                  {doctor.hospital || '智慧医疗'}
                                </span>
                                <span className="flex items-center">
                                  <Star size={14} className="mr-1 text-yellow-500" />
                                  {doctor.rating || 4.9}分
                                </span>
                              </div>
                              <p className="text-sm text-gray-500 mt-1">
                                擅长：{doctor.specialization?.join('、') || '内科常见疾病'}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-semibold text-primary-600">
                              ¥{doctor.consultationFee / 100}
                            </p>
                            <p className="text-xs text-gray-500">问诊费</p>
                            <button
                              onClick={() => handleStartConsultation(doctor.id)}
                              className="btn-primary mt-2 text-sm"
                            >
                              立即问诊
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Stethoscope className="mx-auto text-gray-300 mb-3" size={48} />
                      <p className="text-gray-500">暂无该科室的在线医生</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default function TriagePage() {
  return (
    <MainLayout>
      <TriageContent />
    </MainLayout>
  );
}
