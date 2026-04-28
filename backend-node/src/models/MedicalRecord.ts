import { Schema, model, Document, Model, Types } from 'mongoose';

export interface ILabTest {
  name: string;
  type: string;
  result?: string;
  referenceRange?: string;
  status: 'pending' | 'completed' | 'abnormal';
  orderedAt: Date;
  completedAt?: Date;
}

export interface IMedicalRecord extends Document {
  patientId: Types.ObjectId;
  consultationId: Types.ObjectId;
  doctorId: Types.ObjectId;
  chiefComplaint: string;
  presentIllness: string;
  pastHistory: string;
  physicalExamination: string;
  diagnosis: string;
  differentialDiagnosis?: string;
  treatmentPlan: string;
  followUp?: string;
  notes?: string;
  prescriptions: Types.ObjectId[];
  labTests: ILabTest[];
  imagingTests: string[];
  attachments: {
    type: string;
    url: string;
    name: string;
  }[];
  isConfidential: boolean;
  isSigned: boolean;
  signedAt?: Date;
  signedBy?: Types.ObjectId;
}

export interface IMedicalRecordModel extends Model<IMedicalRecord> {
  findByPatientId(patientId: string, options?: { limit?: number }): Promise<IMedicalRecord[]>;
  findByConsultationId(consultationId: string): Promise<IMedicalRecord | null>;
  findByDoctorId(doctorId: string, options?: { limit?: number }): Promise<IMedicalRecord[]>;
}

const labTestSchema = new Schema<ILabTest>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      trim: true,
    },
    result: {
      type: String,
      trim: true,
    },
    referenceRange: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'abnormal'],
      default: 'pending',
    },
    orderedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    completedAt: {
      type: Date,
    },
  },
  {
    _id: false,
  }
);

const medicalRecordSchema = new Schema<IMedicalRecord>(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    consultationId: {
      type: Schema.Types.ObjectId,
      ref: 'Consultation',
      required: true,
      unique: true,
      index: true,
    },
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    chiefComplaint: {
      type: String,
      required: [true, '主诉不能为空'],
      trim: true,
      maxlength: [500, '主诉不能超过500个字符'],
    },
    presentIllness: {
      type: String,
      required: [true, '现病史不能为空'],
      trim: true,
      maxlength: [2000, '现病史不能超过2000个字符'],
    },
    pastHistory: {
      type: String,
      required: [true, '既往史不能为空'],
      trim: true,
      maxlength: [1000, '既往史不能超过1000个字符'],
      default: '无特殊',
    },
    physicalExamination: {
      type: String,
      required: [true, '体格检查不能为空'],
      trim: true,
      maxlength: [1000, '体格检查不能超过1000个字符'],
      default: '无特殊',
    },
    diagnosis: {
      type: String,
      required: [true, '诊断不能为空'],
      trim: true,
      maxlength: [500, '诊断不能超过500个字符'],
    },
    differentialDiagnosis: {
      type: String,
      trim: true,
      maxlength: [1000, '鉴别诊断不能超过1000个字符'],
    },
    treatmentPlan: {
      type: String,
      required: [true, '治疗方案不能为空'],
      trim: true,
      maxlength: [1000, '治疗方案不能超过1000个字符'],
    },
    followUp: {
      type: String,
      trim: true,
      maxlength: [500, '随访计划不能超过500个字符'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, '备注不能超过1000个字符'],
    },
    prescriptions: {
      type: [Schema.Types.ObjectId],
      ref: 'Prescription',
      default: [],
    },
    labTests: {
      type: [labTestSchema],
      default: [],
    },
    imagingTests: {
      type: [String],
      default: [],
    },
    attachments: {
      type: [
        {
          type: { type: String },
          url: { type: String },
          name: { type: String },
        },
      ],
      default: [],
    },
    isConfidential: {
      type: Boolean,
      default: false,
    },
    isSigned: {
      type: Boolean,
      default: false,
    },
    signedAt: {
      type: Date,
    },
    signedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

medicalRecordSchema.virtual('patient', {
  ref: 'Patient',
  localField: 'patientId',
  foreignField: '_id',
  justOne: true,
});

medicalRecordSchema.virtual('consultation', {
  ref: 'Consultation',
  localField: 'consultationId',
  foreignField: '_id',
  justOne: true,
});

medicalRecordSchema.virtual('doctor', {
  ref: 'Doctor',
  localField: 'doctorId',
  foreignField: '_id',
  justOne: true,
});

medicalRecordSchema.virtual('prescriptionsDetails', {
  ref: 'Prescription',
  localField: 'prescriptions',
  foreignField: '_id',
});

medicalRecordSchema.statics.findByPatientId = function (
  patientId: string,
  options: { limit?: number } = {}
): Promise<IMedicalRecord[]> {
  let q = this.find({ patientId })
    .sort({ createdAt: -1 })
    .populate('doctor')
    .populate('prescriptionsDetails');
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

medicalRecordSchema.statics.findByConsultationId = function (
  consultationId: string
): Promise<IMedicalRecord | null> {
  return this.findOne({ consultationId })
    .populate('doctor')
    .populate('prescriptionsDetails');
};

medicalRecordSchema.statics.findByDoctorId = function (
  doctorId: string,
  options: { limit?: number } = {}
): Promise<IMedicalRecord[]> {
  let q = this.find({ doctorId })
    .sort({ createdAt: -1 })
    .populate('patient');
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

medicalRecordSchema.index({ patientId: 1, createdAt: -1 });
medicalRecordSchema.index({ doctorId: 1, createdAt: -1 });
medicalRecordSchema.index({ createdAt: -1 });

export const MedicalRecord = model<IMedicalRecord, IMedicalRecordModel>('MedicalRecord', medicalRecordSchema);
export default MedicalRecord;
