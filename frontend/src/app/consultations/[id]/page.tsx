'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useConsultationStore } from '@/stores/consultationStore';
import { usePrescriptionStore } from '@/stores/prescriptionStore';
import { api } from '@/lib/api';
import { cn, formatDateTime, formatMoney, getStatusText, getStatusColor } from '@/lib/utils';
import type { Message, Consultation, Prescription, PrescriptionItem } from '@/types';
import { MainLayout } from '@/components/Layout/MainLayout';
import {
  ArrowLeft,
  Send,
  Paperclip,
  Image,
  Smile,
  User,
  FileText,
  Pill,
  MoreVertical,
  Phone,
  Video,
  Loader2,
  Plus,
  Minus,
  X,
  Search,
} from 'lucide-react';
import io from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001';

const ChatContent = () => {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const {
    currentConsultation,
    messages,
    isLoading,
    setCurrentConsultation,
    setMessages,
    addMessage,
    updateConsultationStatus,
    setIsLoading,
    clearConsultation,
  } = useConsultationStore();
  const { draftItems, addDraftItem, updateDraftItem, removeDraftItem, clearDraftItems } = usePrescriptionStore();
  
  const [inputValue, setInputValue] = useState('');
  const [socket, setSocket] = useState<ReturnType<typeof io> | null>(null);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [showMedicineSearch, setShowMedicineSearch] = useState(false);
  const [medicineSearchTerm, setMedicineSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const consultationId = params.id as string;
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };
  
  useEffect(() => {
    scrollToBottom();
  }, [messages]);
  
  useEffect(() => {
    if (!consultationId) return;
    
    const fetchConsultation = async () => {
      setIsLoading(true);
      
      try {
        const [consultationRes, messagesRes] = await Promise.all([
          api.consultations.get(consultationId),
          api.messages.list(consultationId),
        ]);
        
        if (consultationRes.success && consultationRes.data) {
          setCurrentConsultation(consultationRes.data as Consultation);
        }
        
        if (messagesRes.success && messagesRes.data) {
          const messagesData = (messagesRes.data as unknown as { messages: Message[] }).messages || [];
          setMessages(messagesData);
        }
      } catch (error) {
        console.error('Failed to fetch consultation:', error);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchConsultation();
    
    const newSocket = io(SOCKET_URL, {
      query: { consultationId, userId: user?.id },
      transports: ['websocket', 'polling'],
    });
    
    newSocket.on('connect', () => {
      console.log('Connected to socket');
    });
    
    newSocket.on('message', (message: Message) => {
      addMessage(message);
    });
    
    newSocket.on('status_change', (data: { consultationId: string; status: Consultation['status'] }) => {
      if (data.consultationId === consultationId) {
        updateConsultationStatus(data.status);
      }
    });
    
    setSocket(newSocket);
    
    return () => {
      newSocket.disconnect();
      clearConsultation();
    };
  }, [consultationId, user?.id]);
  
  const handleSendMessage = async () => {
    if (!inputValue.trim() || !consultationId) return;
    
    const messageContent = inputValue.trim();
    setInputValue('');
    
    const tempMessage: Message = {
      id: `temp-${Date.now()}`,
      consultationId,
      senderId: user?.id || '',
      senderRole: user?.role || 'patient',
      type: 'text',
      content: messageContent,
      readBy: [user?.id || ''],
      timestamp: new Date(),
    };
    
    addMessage(tempMessage);
    
    try {
      const response = await api.messages.send(consultationId, {
        type: 'text',
        content: messageContent,
      });
      
      if (response.success && response.data) {
        const newMessage = response.data as Message;
        setMessages(messages.map(m => m.id === tempMessage.id ? newMessage : m));
      }
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };
  
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };
  
  const searchMedicines = async (term: string) => {
    if (!term.trim()) {
      setSearchResults([]);
      return;
    }
    
    setIsSearching(true);
    
    try {
      const response = await api.medicines.search(term);
      if (response.success && response.data) {
        setSearchResults((response.data as unknown as { medicines: any[] }).medicines || []);
      }
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setIsSearching(false);
    }
  };
  
  const addMedicineToDraft = (medicine: any) => {
    const newItem: PrescriptionItem = {
      id: `item-${Date.now()}`,
      medicineId: medicine.id,
      medicineName: medicine.name,
      genericName: medicine.genericName,
      dosage: '',
      frequency: '每日3次',
      duration: '7天',
      quantity: 1,
      unitPrice: medicine.price,
      totalPrice: medicine.price,
      instructions: '',
      warnings: medicine.warnings,
    };
    addDraftItem(newItem);
    setShowMedicineSearch(false);
    setMedicineSearchTerm('');
    setSearchResults([]);
  };
  
  const submitPrescription = async () => {
    if (draftItems.length === 0 || !consultationId) return;
    
    const totalPrice = draftItems.reduce((sum, item) => sum + item.totalPrice, 0);
    
    try {
      const response = await api.prescriptions.create({
        consultationId,
        items: draftItems,
        diagnosis: currentConsultation?.chiefComplaint || '',
        notes: '',
      });
      
      if (response.success) {
        setShowPrescriptionModal(false);
        clearDraftItems();
        alert('处方已开具！');
      }
    } catch (error) {
      console.error('Failed to create prescription:', error);
    }
  };
  
  const handleCancelConsultation = async () => {
    if (!confirm('确定要取消本次问诊吗？')) return;
    
    try {
      await api.consultations.cancel(consultationId);
      router.push('/consultations');
    } catch (error) {
      console.error('Failed to cancel consultation:', error);
    }
  };
  
  const isDoctor = user?.role === 'doctor';
  const isPatient = user?.role === 'patient';
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="animate-spin text-primary-600" size={32} />
      </div>
    );
  }
  
  return (
    <div className="h-screen flex flex-col bg-gray-100">
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => router.back()}
              className="text-gray-500 hover:text-gray-700"
            >
              <ArrowLeft size={24} />
            </button>
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                <User className="text-primary-600" size={20} />
              </div>
              <div>
                <p className="font-medium text-gray-900">
                  {isDoctor ? currentConsultation?.patient?.name : currentConsultation?.doctor?.name}
                </p>
                <div className="flex items-center space-x-2">
                  <span className={`status-badge ${getStatusColor(currentConsultation?.status || '')}`}>
                    {getStatusText(currentConsultation?.status || '')}
                  </span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            {(currentConsultation?.type === 'voice' || currentConsultation?.type === 'video') && (
              <>
                <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
                  <Phone size={20} />
                </button>
                <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
                  <Video size={20} />
                </button>
              </>
            )}
            
            {isDoctor && (
              <>
                <button
                  onClick={() => setShowPrescriptionModal(true)}
                  className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  <Pill size={18} />
                  <span>开具处方</span>
                </button>
              </>
            )}
            
            {isPatient && currentConsultation?.status === 'waiting_doctor' && (
              <button
                onClick={handleCancelConsultation}
                className="px-4 py-2 text-red-600 border border-red-600 rounded-lg hover:bg-red-50"
              >
                取消问诊
              </button>
            )}
            
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
              <MoreVertical size={20} />
            </button>
          </div>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="text-center py-16">
            <MessageSquare className="mx-auto text-gray-300 mb-4" size={64} />
            <p className="text-gray-500">开始对话吧</p>
            {isDoctor && (
              <p className="text-sm text-gray-400 mt-2">询问患者症状，了解病情</p>
            )}
          </div>
        ) : (
          messages.map((message) => {
            const isOwnMessage = message.senderId === user?.id;
            
            return (
              <div
                key={message.id}
                className={cn(
                  'flex items-end space-x-2',
                  isOwnMessage ? 'flex-row-reverse space-x-reverse' : ''
                )}
              >
                <div className="w-8 h-8 bg-gray-200 rounded-full flex-shrink-0 flex items-center justify-center">
                  <User size={16} className="text-gray-500" />
                </div>
                <div className={cn(
                  'max-w-xl px-4 py-2 rounded-2xl',
                  isOwnMessage
                    ? 'bg-primary-600 text-white rounded-br-sm'
                    : 'bg-white text-gray-900 rounded-bl-sm shadow-sm'
                )}>
                  {message.type === 'text' && (
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  )}
                  {message.type === 'image' && message.attachments && (
                    <div className="space-y-2">
                      {message.attachments.map((att) => (
                        <img
                          key={att.id}
                          src={att.url}
                          alt={att.name}
                          className="max-w-xs rounded-lg"
                        />
                      ))}
                    </div>
                  )}
                  <p className={cn(
                    'text-xs mt-1',
                    isOwnMessage ? 'text-primary-100' : 'text-gray-400'
                  )}>
                    {formatDateTime(message.timestamp)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>
      
      <div className="bg-white border-t border-gray-200 p-4">
        <div className="flex items-end space-x-3">
          <div className="flex items-center space-x-2">
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
              <Paperclip size={20} />
            </button>
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
              <Image size={20} />
            </button>
          </div>
          
          <div className="flex-1 relative">
            <textarea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="输入消息..."
              rows={1}
              className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-full resize-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
              style={{ maxHeight: '120px', minHeight: '48px' }}
            />
            <button className="absolute right-3 bottom-3 text-gray-400 hover:text-gray-600">
              <Smile size={20} />
            </button>
          </div>
          
          <button
            onClick={handleSendMessage}
            disabled={!inputValue.trim()}
            className="p-3 bg-primary-600 text-white rounded-full hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={20} />
          </button>
        </div>
      </div>
      
      {showPrescriptionModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">开具处方</h2>
              <button
                onClick={() => {
                  setShowPrescriptionModal(false);
                  clearDraftItems();
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6">
              {showMedicineSearch ? (
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input
                      type="text"
                      className="input-field pl-10"
                      placeholder="搜索药品名称..."
                      value={medicineSearchTerm}
                      onChange={(e) => {
                        setMedicineSearchTerm(e.target.value);
                        searchMedicines(e.target.value);
                      }}
                    />
                  </div>
                  
                  {isSearching ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="animate-spin text-primary-600" size={24} />
                    </div>
                  ) : searchResults.length > 0 ? (
                    <div className="space-y-2">
                      {searchResults.map((medicine) => (
                        <div
                          key={medicine.id}
                          className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 cursor-pointer"
                          onClick={() => addMedicineToDraft(medicine)}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-gray-900">{medicine.name}</p>
                              <p className="text-sm text-gray-500">{medicine.genericName} | {medicine.strength}</p>
                            </div>
                            <p className="text-lg font-semibold text-primary-600">
                              ¥{(medicine.price / 100).toFixed(2)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : medicineSearchTerm ? (
                    <div className="text-center py-8">
                      <p className="text-gray-500">未找到相关药品</p>
                    </div>
                  ) : null}
                  
                  <button
                    onClick={() => {
                      setShowMedicineSearch(false);
                      setMedicineSearchTerm('');
                      setSearchResults([]);
                    }}
                    className="btn-secondary w-full"
                  >
                    返回处方
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="input-label">患者</label>
                      <input
                        type="text"
                        className="input-field bg-gray-50"
                        value={currentConsultation?.patient?.name || ''}
                        readOnly
                      />
                    </div>
                    <div>
                      <label className="input-label">诊断</label>
                      <input
                        type="text"
                        className="input-field"
                        placeholder="请输入诊断"
                        defaultValue={currentConsultation?.chiefComplaint}
                      />
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-medium text-gray-900">药品列表</h3>
                      <button
                        onClick={() => setShowMedicineSearch(true)}
                        className="flex items-center space-x-1 text-primary-600 hover:text-primary-700"
                      >
                        <Plus size={18} />
                        <span>添加药品</span>
                      </button>
                    </div>
                    
                    {draftItems.length === 0 ? (
                      <div className="text-center py-8 border-2 border-dashed border-gray-200 rounded-lg">
                        <Pill className="mx-auto text-gray-300 mb-2" size={48} />
                        <p className="text-gray-500">暂未添加药品</p>
                        <button
                          onClick={() => setShowMedicineSearch(true)}
                          className="mt-2 text-primary-600 hover:text-primary-700"
                        >
                          点击添加药品
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {draftItems.map((item, index) => (
                          <div key={item.id} className="p-4 border border-gray-200 rounded-lg">
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <p className="font-medium text-gray-900">
                                  {index + 1}. {item.medicineName}
                                </p>
                                {item.genericName && (
                                  <p className="text-sm text-gray-500">{item.genericName}</p>
                                )}
                              </div>
                              <button
                                onClick={() => removeDraftItem(item.id)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <X size={18} />
                              </button>
                            </div>
                            
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">用法</label>
                                <input
                                  type="text"
                                  className="input-field text-sm"
                                  placeholder="如：口服"
                                  value={item.dosage}
                                  onChange={(e) => {
                                    updateDraftItem(item.id, { dosage: e.target.value });
                                  }}
                                />
                              </div>
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">频次</label>
                                <select
                                  className="input-field text-sm"
                                  value={item.frequency}
                                  onChange={(e) => {
                                    updateDraftItem(item.id, { frequency: e.target.value });
                                  }}
                                >
                                  <option value="每日1次">每日1次</option>
                                  <option value="每日2次">每日2次</option>
                                  <option value="每日3次">每日3次</option>
                                  <option value="每日4次">每日4次</option>
                                  <option value="每6小时1次">每6小时1次</option>
                                  <option value="每8小时1次">每8小时1次</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">疗程</label>
                                <select
                                  className="input-field text-sm"
                                  value={item.duration}
                                  onChange={(e) => {
                                    updateDraftItem(item.id, { duration: e.target.value });
                                  }}
                                >
                                  <option value="3天">3天</option>
                                  <option value="5天">5天</option>
                                  <option value="7天">7天</option>
                                  <option value="10天">10天</option>
                                  <option value="14天">14天</option>
                                  <option value="1个月">1个月</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs text-gray-500 mb-1">数量</label>
                                <div className="flex items-center space-x-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const newQuantity = Math.max(1, item.quantity - 1);
                                      updateDraftItem(item.id, {
                                        quantity: newQuantity,
                                        totalPrice: item.unitPrice * newQuantity,
                                      });
                                    }}
                                    className="p-1 border border-gray-300 rounded"
                                  >
                                    <Minus size={14} />
                                  </button>
                                  <span className="w-8 text-center font-medium">{item.quantity}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const newQuantity = item.quantity + 1;
                                      updateDraftItem(item.id, {
                                        quantity: newQuantity,
                                        totalPrice: item.unitPrice * newQuantity,
                                      });
                                    }}
                                    className="p-1 border border-gray-300 rounded"
                                  >
                                    <Plus size={14} />
                                  </button>
                                </div>
                              </div>
                            </div>
                            
                            <div className="mt-3 text-right">
                              <span className="text-sm text-gray-500">金额：</span>
                              <span className="text-lg font-semibold text-primary-600 ml-1">
                                ¥{(item.totalPrice / 100).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            {!showMedicineSearch && (
              <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-gray-600">合计金额：</span>
                    <span className="text-2xl font-bold text-primary-600 ml-2">
                      ¥{(draftItems.reduce((sum, item) => sum + item.totalPrice, 0) / 100).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <button
                      onClick={() => {
                        setShowPrescriptionModal(false);
                        clearDraftItems();
                      }}
                      className="btn-secondary"
                    >
                      取消
                    </button>
                    <button
                      onClick={submitPrescription}
                      disabled={draftItems.length === 0}
                      className="btn-success disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      提交处方
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const ConsultationPage = () => {
  return (
    <MainLayout>
      <ChatContent />
    </MainLayout>
  );
};

export default ConsultationPage;
