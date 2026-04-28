import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IEmergencyContact {
  name: string;
  phone: string;
  relation: string;
}

export interface IPatient extends Document {
  userId: Types.ObjectId;
  dateOfBirth?: Date;
  gender?: 'male' | 'female' | 'other';
  bloodType?: string;
  allergies: string[];
  medicalHistory: string[];
  emergencyContact?: IEmergencyContact;
  height?: number;
  weight?: number;
  idNumber?: string;
  insuranceNumber?: string;
  address?: {
    province?: string;
    city?: string;
    district?: string;
    detail?: string;
  };
  isVIP: boolean;
}

export interface IPatientModel extends Model<IPatient> {
  findByUserId(userId: string): Promise<IPatient | null>;
}

const emergencyContactSchema = new Schema<IEmergencyContact>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      match: /^1[3-9]\d{9}$/,
    },
    relation: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    _id: false,
  }
);

const addressSchema = new Schema(
  {
    province: { type: String, trim: true },
    city: { type: String, trim: true },
    district: { type: String, trim: true },
    detail: { type: String, trim: true },
  },
  {
    _id: false,
  }
);

const patientSchema = new Schema<IPatient>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    dateOfBirth: {
      type: Date,
    },
    gender: {
      type: String,
      enum: {
        values: ['male', 'female', 'other'],
        message: '性别类型无效',
      },
    },
    bloodType: {
      type: String,
      enum: {
        values: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
        message: '血型类型无效',
      },
    },
    allergies: {
      type: [String],
      default: [],
    },
    medicalHistory: {
      type: [String],
      default: [],
    },
    emergencyContact: {
      type: emergencyContactSchema,
    },
    height: {
      type: Number,
      min: [0, '身高不能为负数'],
    },
    weight: {
      type: Number,
      min: [0, '体重不能为负数'],
    },
    idNumber: {
      type: String,
      trim: true,
      match: [/(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/, '请输入有效的身份证号'],
    },
    insuranceNumber: {
      type: String,
      trim: true,
    },
    address: {
      type: addressSchema,
    },
    isVIP: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

patientSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

patientSchema.virtual('age').get(function (this: IPatient) {
  if (!this.dateOfBirth) return null;
  const today = new Date();
  const birthDate = new Date(this.dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
});

patientSchema.statics.findByUserId = function (userId: string): Promise<IPatient | null> {
  return this.findOne({ userId }).populate('user');
};

patientSchema.index({ userId: 1 });
patientSchema.index({ isVIP: 1 });

export const Patient = model<IPatient, IPatientModel>('Patient', patientSchema);
export default Patient;
