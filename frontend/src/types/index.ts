export type UserRole = 'patient' | 'doctor' | 'pharmacist' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Patient extends User {
  role: 'patient';
  dateOfBirth?: Date;
  gender?: 'male' | 'female' | 'other';
  bloodType?: string;
  allergies?: string[];
  medicalHistory?: string[];
  emergencyContact?: {
    name: string;
    phone: string;
    relation: string;
  };
}

export interface Doctor extends User {
  role: 'doctor';
  department: string;
  title: string;
  specialization: string[];
  licenseNumber: string;
  hospital?: string;
  yearsOfExperience?: number;
  rating?: number;
  consultationFee: number;
  availableSlots?: TimeSlot[];
}

export interface Pharmacist extends User {
  role: 'pharmacist';
  licenseNumber: string;
  pharmacy?: string;
}

export interface TimeSlot {
  id: string;
  date: Date;
  startTime: string;
  endTime: string;
  available: boolean;
}

export type ConsultationStatus = 
  | 'pending_payment'
  | 'paid'
  | 'waiting_doctor'
  | 'in_consultation'
  | 'doctor_reviewing'
  | 'completed'
  | 'cancelled'
  | 'refund_pending'
  | 'refunded';

export interface Consultation {
  id: string;
  patientId: string;
  patient?: Patient;
  doctorId: string;
  doctor?: Doctor;
  status: ConsultationStatus;
  type: 'text' | 'voice' | 'video';
  chiefComplaint: string;
  symptoms: string[];
  symptomDuration?: string;
  triageResult?: TriageResult;
  medicalRecords?: string[];
  attachments?: Attachment[];
  messages?: Message[];
  prescriptionId?: string;
  medicalRecordId?: string;
  paymentId?: string;
  consultationFee: number;
  createdAt: Date;
  updatedAt: Date;
  startedAt?: Date;
  completedAt?: Date;
}

export interface TriageResult {
  department: string;
  urgency: 'low' | 'medium' | 'high' | 'emergency';
  recommendedDoctors: string[];
  confidence: number;
  analysisSummary: string;
}

export type MessageType = 'text' | 'image' | 'voice' | 'video' | 'file' | 'system';

export interface Message {
  id: string;
  consultationId: string;
  senderId: string;
  senderRole: UserRole;
  type: MessageType;
  content: string;
  attachments?: Attachment[];
  readBy: string[];
  timestamp: Date;
  replyTo?: string;
}

export interface Attachment {
  id: string;
  type: 'image' | 'file' | 'voice' | 'video';
  url: string;
  name: string;
  size?: number;
  mimeType?: string;
}

export type PrescriptionStatus =
  | 'draft'
  | 'pending_review'
  | 'reviewed'
  | 'pending_payment'
  | 'paid'
  | 'dispensed'
  | 'cancelled'
  | 'refunded';

export interface Prescription {
  id: string;
  consultationId: string;
  patientId: string;
  doctorId: string;
  pharmacistId?: string;
  status: PrescriptionStatus;
  items: PrescriptionItem[];
  diagnosis: string;
  notes?: string;
  totalPrice: number;
  paymentId?: string;
  reviewNotes?: string;
  reviewedAt?: Date;
  dispensedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface PrescriptionItem {
  id: string;
  medicineId: string;
  medicineName: string;
  genericName?: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  instructions?: string;
  warnings?: string[];
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  category: string;
  form: string;
  strength: string;
  manufacturer: string;
  prescriptionRequired: boolean;
  description?: string;
  indications: string[];
  contraindications: string[];
  sideEffects: string[];
  interactions: string[];
  price: number;
  stock: number;
  imageUrl?: string;
}

export interface MedicalRecord {
  id: string;
  patientId: string;
  consultationId: string;
  doctorId: string;
  chiefComplaint: string;
  presentIllness: string;
  pastHistory: string;
  physicalExamination: string;
  diagnosis: string;
  treatmentPlan: string;
  followUp?: string;
  notes?: string;
  prescriptions: string[];
  labTests?: LabTest[];
  createdAt: Date;
  updatedAt: Date;
}

export interface LabTest {
  id: string;
  name: string;
  type: string;
  result?: string;
  referenceRange?: string;
  status: 'pending' | 'completed' | 'abnormal';
  orderedAt: Date;
  completedAt?: Date;
}

export type PaymentStatus = 
  | 'pending'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';

export interface Payment {
  id: string;
  orderId: string;
  orderType: 'consultation' | 'prescription' | 'service';
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod?: string;
  transactionId?: string;
  refundAmount?: number;
  refundReason?: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Department {
  id: string;
  name: string;
  nameEn: string;
  description: string;
  icon?: string;
  parentId?: string;
  sortOrder: number;
  active: boolean;
}
