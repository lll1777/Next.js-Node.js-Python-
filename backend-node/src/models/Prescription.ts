import { Schema, model, Document, Model, Types } from 'mongoose';

export type PrescriptionStatus =
  | 'draft'
  | 'pending_review'
  | 'reviewed'
  | 'pending_payment'
  | 'paid'
  | 'dispensed'
  | 'cancelled'
  | 'refunded';

export interface IPrescriptionItem {
  medicineId: Types.ObjectId;
  medicineName: string;
  genericName?: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  instructions?: string;
  warnings: string[];
}

export interface IPrescription extends Document {
  consultationId: Types.ObjectId;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  pharmacistId?: Types.ObjectId;
  status: PrescriptionStatus;
  items: IPrescriptionItem[];
  diagnosis: string;
  notes?: string;
  totalPrice: number;
  paymentId?: Types.ObjectId;
  reviewNotes?: string;
  reviewedAt?: Date;
  dispensedAt?: Date;
  cancelledAt?: Date;
  cancellationReason?: string;
  refundReason?: string;
  refundAmount?: number;
  isValid: boolean;
  expiryDate: Date;
}

export interface IPrescriptionModel extends Model<IPrescription> {
  findByConsultationId(consultationId: string): Promise<IPrescription | null>;
  findByPatientId(patientId: string, options?: { limit?: number; status?: string }): Promise<IPrescription[]>;
  findByDoctorId(doctorId: string, options?: { limit?: number; status?: string }): Promise<IPrescription[]>;
  updateStatus(prescriptionId: string, status: PrescriptionStatus, additionalData?: Record<string, unknown>): Promise<IPrescription | null>;
}

const prescriptionItemSchema = new Schema<IPrescriptionItem>(
  {
    medicineId: {
      type: Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
    },
    medicineName: {
      type: String,
      required: true,
      trim: true,
    },
    genericName: {
      type: String,
      trim: true,
    },
    dosage: {
      type: String,
      required: true,
      trim: true,
    },
    frequency: {
      type: String,
      required: true,
      trim: true,
    },
    duration: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, '药品数量至少为1'],
    },
    unitPrice: {
      type: Number,
      required: true,
      min: [0, '单价不能为负数'],
    },
    totalPrice: {
      type: Number,
      required: true,
      min: [0, '总价不能为负数'],
    },
    instructions: {
      type: String,
      trim: true,
    },
    warnings: {
      type: [String],
      default: [],
    },
  },
  {
    _id: false,
  }
);

const prescriptionSchema = new Schema<IPrescription>(
  {
    consultationId: {
      type: Schema.Types.ObjectId,
      ref: 'Consultation',
      required: true,
      unique: true,
      index: true,
    },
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
    pharmacistId: {
      type: Schema.Types.ObjectId,
      ref: 'Pharmacist',
    },
    status: {
      type: String,
      enum: {
        values: [
          'draft',
          'pending_review',
          'reviewed',
          'pending_payment',
          'paid',
          'dispensed',
          'cancelled',
          'refunded',
        ],
        message: '处方状态无效',
      },
      default: 'draft',
      index: true,
    },
    items: {
      type: [prescriptionItemSchema],
      required: true,
      validate: {
        validator: (v: unknown[]) => v.length > 0,
        message: '处方至少需要包含一种药品',
      },
    },
    diagnosis: {
      type: String,
      required: true,
      trim: true,
      maxlength: [500, '诊断不能超过500个字符'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, '备注不能超过1000个字符'],
    },
    totalPrice: {
      type: Number,
      required: true,
      min: [0, '总价不能为负数'],
      default: 0,
    },
    paymentId: {
      type: Schema.Types.ObjectId,
      ref: 'Payment',
    },
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: [500, '审核意见不能超过500个字符'],
    },
    reviewedAt: {
      type: Date,
    },
    dispensedAt: {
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
    isValid: {
      type: Boolean,
      default: true,
    },
    expiryDate: {
      type: Date,
      required: true,
      default: () => {
        const date = new Date();
        date.setDate(date.getDate() + 3);
        return date;
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

prescriptionSchema.virtual('consultation', {
  ref: 'Consultation',
  localField: 'consultationId',
  foreignField: '_id',
  justOne: true,
});

prescriptionSchema.virtual('patient', {
  ref: 'Patient',
  localField: 'patientId',
  foreignField: '_id',
  justOne: true,
});

prescriptionSchema.virtual('doctor', {
  ref: 'Doctor',
  localField: 'doctorId',
  foreignField: '_id',
  justOne: true,
});

prescriptionSchema.virtual('pharmacist', {
  ref: 'Pharmacist',
  localField: 'pharmacistId',
  foreignField: '_id',
  justOne: true,
});

prescriptionSchema.virtual('payment', {
  ref: 'Payment',
  localField: 'paymentId',
  foreignField: '_id',
  justOne: true,
});

prescriptionSchema.virtual('isExpired').get(function (this: IPrescription) {
  return new Date() > this.expiryDate;
});

prescriptionSchema.statics.findByConsultationId = function (
  consultationId: string
): Promise<IPrescription | null> {
  return this.findOne({ consultationId })
    .populate('doctor')
    .populate('pharmacist')
    .populate('payment');
};

prescriptionSchema.statics.findByPatientId = function (
  patientId: string,
  options: { limit?: number; status?: string } = {}
): Promise<IPrescription[]> {
  const query: Record<string, unknown> = { patientId };
  if (options.status) {
    query.status = options.status;
  }
  
  let q = this.find(query)
    .sort({ createdAt: -1 })
    .populate('doctor');
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

prescriptionSchema.statics.findByDoctorId = function (
  doctorId: string,
  options: { limit?: number; status?: string } = {}
): Promise<IPrescription[]> {
  const query: Record<string, unknown> = { doctorId };
  if (options.status) {
    query.status = options.status;
  }
  
  let q = this.find(query)
    .sort({ createdAt: -1 })
    .populate('patient');
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

prescriptionSchema.statics.updateStatus = async function (
  prescriptionId: string,
  status: PrescriptionStatus,
  additionalData: Record<string, unknown> = {}
): Promise<IPrescription | null> {
  const update: Record<string, unknown> = {
    status,
    updatedAt: new Date(),
    ...additionalData,
  };
  
  if (status === 'reviewed') {
    update.reviewedAt = new Date();
  } else if (status === 'dispensed') {
    update.dispensedAt = new Date();
  } else if (status === 'cancelled') {
    update.cancelledAt = new Date();
  }
  
  return this.findByIdAndUpdate(prescriptionId, update, { new: true });
};

prescriptionSchema.index({ patientId: 1, createdAt: -1 });
prescriptionSchema.index({ doctorId: 1, createdAt: -1 });
prescriptionSchema.index({ pharmacistId: 1, createdAt: -1 });
prescriptionSchema.index({ status: 1, createdAt: -1 });
prescriptionSchema.index({ createdAt: -1 });

export const Prescription = model<IPrescription, IPrescriptionModel>('Prescription', prescriptionSchema);
export default Prescription;
