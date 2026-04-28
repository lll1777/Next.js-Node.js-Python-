import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string | number, formatStr: string = 'yyyy-MM-dd') {
  if (!date) return '';
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
  return format(d, formatStr, { locale: zhCN });
}

export function formatDateTime(date: Date | string | number) {
  return formatDate(date, 'yyyy-MM-dd HH:mm:ss');
}

export function formatTime(date: Date | string | number) {
  return formatDate(date, 'HH:mm');
}

export function formatRelativeTime(date: Date | string | number) {
  if (!date) return '';
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
  return formatDistanceToNow(d, { addSuffix: true, locale: zhCN });
}

export function formatMoney(amount: number, currency: string = 'CNY') {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency,
  }).format(amount / 100);
}

export function getStatusText(status: string) {
  const statusMap: Record<string, string> = {
    'pending_payment': '待支付',
    'paid': '已支付',
    'waiting_doctor': '等待医生',
    'in_consultation': '问诊中',
    'doctor_reviewing': '医生查看中',
    'completed': '已完成',
    'cancelled': '已取消',
    'refund_pending': '退款中',
    'refunded': '已退款',
    'draft': '草稿',
    'pending_review': '待审核',
    'reviewed': '已审核',
    'pending_payment': '待支付',
    'dispensed': '已发药',
    'urgent': '紧急',
    'high': '高',
    'medium': '中',
    'low': '低',
    'emergency': '急诊',
    'text': '图文',
    'voice': '语音',
    'video': '视频',
    'pending': '待处理',
    'processing': '处理中',
    'failed': '失败',
    'partially_refunded': '部分退款',
  };
  return statusMap[status] || status;
}

export function getStatusColor(status: string) {
  const colorMap: Record<string, string> = {
    'pending_payment': 'bg-yellow-100 text-yellow-800',
    'paid': 'bg-green-100 text-green-800',
    'waiting_doctor': 'bg-blue-100 text-blue-800',
    'in_consultation': 'bg-purple-100 text-purple-800',
    'doctor_reviewing': 'bg-orange-100 text-orange-800',
    'completed': 'bg-gray-100 text-gray-800',
    'cancelled': 'bg-red-100 text-red-800',
    'refund_pending': 'bg-orange-100 text-orange-800',
    'refunded': 'bg-gray-100 text-gray-800',
    'draft': 'bg-gray-100 text-gray-800',
    'pending_review': 'bg-yellow-100 text-yellow-800',
    'reviewed': 'bg-blue-100 text-blue-800',
    'dispensed': 'bg-green-100 text-green-800',
    'urgent': 'bg-red-100 text-red-800',
    'high': 'bg-orange-100 text-orange-800',
    'medium': 'bg-yellow-100 text-yellow-800',
    'low': 'bg-green-100 text-green-800',
    'emergency': 'bg-red-500 text-white',
    'pending': 'bg-yellow-100 text-yellow-800',
    'processing': 'bg-blue-100 text-blue-800',
    'failed': 'bg-red-100 text-red-800',
    'partially_refunded': 'bg-orange-100 text-orange-800',
  };
  return colorMap[status] || 'bg-gray-100 text-gray-800';
}

export function generateId() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

export function maskPhone(phone: string) {
  if (!phone || phone.length < 11) return phone;
  return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
}

export function maskEmail(email: string) {
  if (!email) return email;
  const [name, domain] = email.split('@');
  if (!name || !domain) return email;
  const maskedName = name.length > 2 
    ? name.substring(0, 2) + '*'.repeat(name.length - 2)
    : name;
  return `${maskedName}@${domain}`;
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}
