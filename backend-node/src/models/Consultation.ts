import { Schema, model, Document, Model, Types } from 'mongoose';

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

export type ConsultationType = 'text' | 'voice' | 'video';

export interface ITriageResult {
  department: string;
  urgency: 'low' | 'medium' | 'high' | 'emergency';
  recommendedDoctors: string[];
  confidence: number;
  analysisSummary: string;
}

export interface IAttachment {
  type: 'image' | 'file' | 'voice' | 'video';
  url: string;
  name: string;
  size?: number;
  mimeType?: string;
}

export interface IConsultation extends Document {
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  status: ConsultationStatus;
  type: ConsultationType;
  chiefComplaint: string;
  symptoms: string[];
  symptomDuration?: string;
  triageResult?: ITriageResult;
  medicalRecords: string[];
  attachments: IAttachment[];
  prescriptionId?: Types.ObjectId;
  medicalRecordId?: Types.ObjectId;
  paymentId?: Types.ObjectId;
  consultationFee: number;
  startedAt?: Date;
  completedAt?: Date;
  cancelledAt?: Date;
  cancellationReason?: string;
  refundReason?: string;
  refundAmount?: number;
  rating?: number;
  review?: string;
  isRead: {
    patient: boolean;
    doctor: boolean;
  };
}

export interface IConsultationModel extends Model<IConsultation> {
  findByPatientId(patientId: string, options?: { limit?: number; status?: string }): Promise<IConsultation[]>;
  findByDoctorId(doctorId: string, options?: { limit?: number; status?: string }): Promise<IConsultation[]>;
  updateStatus(consultationId: string, status: ConsultationStatus, additionalData?: Record<string, unknown>): Promise<IConsultation | null>;
}

const attachmentSchema = new Schema<IAttachment>(
  {
    type: {
      type: String,
      enum: ['image', 'file', 'voice', 'video'],
      required: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    size: {
      type: Number,
    },
    mimeType: {
      type: String,
      trim: true,
    },
  },
  {
    _id: false,
  }
);

const triageResultSchema = new Schema<ITriageResult>(
  {
    department: {
      type: String,
      required: true,
      trim: true,
    },
    urgency: {
      type: String,
      enum: ['low', 'medium', 'high', 'emergency'],
      required: true,
    },
    recommendedDoctors: {
      type: [String],
      default: [],
    },
    confidence: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    analysisSummary: {
      type: String,
      trim: true,
    },
  },
  {
    _id: false,
  }
);

const consultationSchema = new Schema<IConsultation>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: [
          'pending_payment',
          'paid',
          'waiting_doctor',
          'in_consultation',
          'doctor_reviewing',
          'completed',
          'cancelled',
          'refund_pending',
          'refunded',
        ],
        message: '问诊状态无效',
      },
      default: 'pending_payment',
      index: true,
    },
    type: {
      type: String,
      enum: {
        values: ['text', 'voice', 'video'],
        message: '问诊类型无效',
      },
      default: 'text',
    },
    chiefComplaint: {
      type: String,
      required: [true, '主诉不能为空'],
      trim: true,
      maxlength: [500, '主诉不能超过500个字符'],
    },
    symptoms: {
      type: [String],
      default: [],
    },
    symptomDuration: {
      type: String,
      trim: true,
    },
    triageResult: {
      type: triageResultSchema,
    },
    medicalRecords: {
      type: [String],
      default: [],
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    prescriptionId: {
      type: Schema.Types.ObjectId,
      ref: 'Prescription',
    },
    medicalRecordId: {
      type: Schema.Types.ObjectId,
      ref: 'MedicalRecord',
    },
    paymentId: {
      type: Schema.Types.ObjectId,
      ref: 'Payment',
    },
    consultationFee: {
      type: Number,
      required: true,
      min: 0,
      default: 2000,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
    cancellationReason: {
      type: String,
      trim: true,
    },
    refundReason: {
      type: String,
      trim: true,
    },
    refundAmount: {
      type: Number,
      min: 0,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
    },
    review: {
      type: String,
      trim: true,
      maxlength: [1000, '评价不能超过1000个字符'],
    },
    isRead: {
      patient: {
        type: Boolean,
        default: true,
      },
      doctor: {
        type: Boolean,
        default: false,
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

consultationSchema.virtual('patient', {
  ref: 'Patient',
  localField: 'patientId',
  foreignField: '_id',
  justOne: true,
});

consultationSchema.virtual('doctor', {
  ref: 'Doctor',
  localField: 'doctorId',
  foreignField: '_id',
  justOne: true,
});

consultationSchema.virtual('prescription', {
  ref: 'Prescription',
  localField: 'prescriptionId',
  foreignField: '_id',
  justOne: true,
});

consultationSchema.virtual('medicalRecord', {
  ref: 'MedicalRecord',
  localField: 'medicalRecordId',
  foreignField: '_id',
  justOne: true,
});

consultationSchema.virtual('payment', {
  ref: 'Payment',
  localField: 'paymentId',
  foreignField: '_id',
  justOne: true,
});

consultationSchema.virtual('messages', {
  ref: 'Message',
  localField: '_id',
  foreignField: 'consultationId',
});

consultationSchema.statics.findByPatientId = function (
  patientId: string,
  options: { limit?: number; status?: string } = {}
): Promise<IConsultation[]> {
  const query: Record<string, unknown> = { patientId };
  if (options.status) {
    query.status = options.status;
  }
  
  let q = this.find(query)
    .sort({ createdAt: -1 })
    .populate('doctor')
    .populate('prescription');
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

consultationSchema.statics.findByDoctorId = function (
  doctorId: string,
  options: { limit?: number; status?: string } = {}
): Promise<IConsultation[]> {
  const query: Record<string, unknown> = { doctorId };
  if (options.status) {
    query.status = options.status;
  }
  
  let q = this.find(query)
    .sort({ createdAt: -1 })
    .populate('patient')
    .populate('prescription');
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

consultationSchema.statics.updateStatus = async function (
  consultationId: string,
  status: ConsultationStatus,
  additionalData: Record<string, unknown> = {}
): Promise<IConsultation | null> {
  const update: Record<string, unknown> = {
    status,
    updatedAt: new Date(),
    ...additionalData,
  };
  
  if (status === 'in_consultation') {
    update.startedAt = new Date();
  } else if (status === 'completed') {
    update.completedAt = new Date();
  } else if (status === 'cancelled') {
    update.cancelledAt = new Date();
  }
  
  return this.findByIdAndUpdate(consultationId, update, { new: true });
};

consultationSchema.index({ patientId: 1, createdAt: -1 });
consultationSchema.index({ doctorId: 1, createdAt: -1 });
consultationSchema.index({ status: 1, createdAt: -1 });
consultationSchema.index({ createdAt: -1 });

export const Consultation = model<IConsultation, IConsultationModel>('Consultation', consultationSchema);
export default Consultation;
