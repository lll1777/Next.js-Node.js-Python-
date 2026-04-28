import { Schema, model, Document, Model, Types } from 'mongoose';

export interface ITimeSlot {
  date: Date;
  startTime: string;
  endTime: string;
  available: boolean;
}

export interface IDoctor extends Document {
  userId: Types.ObjectId;
  department: string;
  departmentId?: Types.ObjectId;
  title: string;
  specialization: string[];
  licenseNumber: string;
  hospital?: string;
  yearsOfExperience?: number;
  rating?: number;
  reviewCount?: number;
  consultationFee: number;
  availableSlots: ITimeSlot[];
  bio?: string;
  qualifications: string[];
  languages: string[];
  isOnline: boolean;
  maxDailyConsultations: number;
}

export interface IDoctorModel extends Model<IDoctor> {
  findByUserId(userId: string): Promise<IDoctor | null>;
  findByDepartment(department: string): Promise<IDoctor[]>;
}

const timeSlotSchema = new Schema<ITimeSlot>(
  {
    date: {
      type: Date,
      required: true,
    },
    startTime: {
      type: String,
      required: true,
      match: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/,
    },
    endTime: {
      type: String,
      required: true,
      match: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/,
    },
    available: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: false,
  }
);

const doctorSchema = new Schema<IDoctor>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    department: {
      type: String,
      required: [true, '科室不能为空'],
      trim: true,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
    },
    title: {
      type: String,
      required: [true, '职称不能为空'],
      trim: true,
    },
    specialization: {
      type: [String],
      default: [],
    },
    licenseNumber: {
      type: String,
      required: [true, '执业证书编号不能为空'],
      unique: true,
      trim: true,
    },
    hospital: {
      type: String,
      trim: true,
    },
    yearsOfExperience: {
      type: Number,
      min: [0, '从业年限不能为负数'],
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    consultationFee: {
      type: Number,
      required: [true, '问诊费不能为空'],
      min: [0, '问诊费不能为负数'],
      default: 2000,
    },
    availableSlots: {
      type: [timeSlotSchema],
      default: [],
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [1000, '个人简介不能超过1000个字符'],
    },
    qualifications: {
      type: [String],
      default: [],
    },
    languages: {
      type: [String],
      default: ['中文'],
    },
    isOnline: {
      type: Boolean,
      default: false,
    },
    maxDailyConsultations: {
      type: Number,
      default: 20,
      min: [1, '每日最大问诊量至少为1'],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

doctorSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

doctorSchema.statics.findByUserId = function (userId: string): Promise<IDoctor | null> {
  return this.findOne({ userId }).populate('user');
};

doctorSchema.statics.findByDepartment = function (department: string): Promise<IDoctor[]> {
  return this.find({ department }).populate('user');
};

doctorSchema.index({ userId: 1 });
doctorSchema.index({ department: 1 });
doctorSchema.index({ isOnline: 1 });
doctorSchema.index({ rating: -1 });

export const Doctor = model<IDoctor, IDoctorModel>('Doctor', doctorSchema);
export default Doctor;
