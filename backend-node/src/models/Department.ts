import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IDepartment extends Document {
  name: string;
  nameEn: string;
  description: string;
  icon?: string;
  parentId?: Types.ObjectId;
  sortOrder: number;
  active: boolean;
  isEmergency: boolean;
  keywords: string[];
}

export interface IDepartmentModel extends Model<IDepartment> {
  findAllActive(): Promise<IDepartment[]>;
  findByKeyword(keyword: string): Promise<IDepartment[]>;
}

const departmentSchema = new Schema<IDepartment>(
  {
    name: {
      type: String,
      required: [true, '科室名称不能为空'],
      unique: true,
      trim: true,
      index: true,
    },
    nameEn: {
      type: String,
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      required: [true, '科室描述不能为空'],
      trim: true,
      maxlength: [500, '科室描述不能超过500个字符'],
    },
    icon: {
      type: String,
      trim: true,
    },
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
    },
    sortOrder: {
      type: Number,
      default: 0,
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    isEmergency: {
      type: Boolean,
      default: false,
    },
    keywords: {
      type: [String],
      default: [],
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

departmentSchema.virtual('parent', {
  ref: 'Department',
  localField: 'parentId',
  foreignField: '_id',
  justOne: true,
});

departmentSchema.virtual('children', {
  ref: 'Department',
  localField: '_id',
  foreignField: 'parentId',
});

departmentSchema.virtual('doctors', {
  ref: 'Doctor',
  localField: 'name',
  foreignField: 'department',
});

departmentSchema.statics.findAllActive = function (): Promise<IDepartment[]> {
  return this.find({ active: true })
    .sort({ sortOrder: 1, name: 1 })
    .populate('children');
};

departmentSchema.statics.findByKeyword = function (keyword: string): Promise<IDepartment[]> {
  const regex = new RegExp(keyword, 'i');
  return this.find({
    active: true,
    $or: [
      { name: regex },
      { nameEn: regex },
      { description: regex },
      { keywords: { $in: [regex] } },
    ],
  }).sort({ sortOrder: 1, name: 1 });
};

departmentSchema.index({ active: 1, sortOrder: 1 });
departmentSchema.index({ name: 'text', description: 'text', keywords: 'text' });

departmentSchema.pre('save', function (next) {
  const keywords = new Set<string>();
  
  if (this.name) {
    this.name.split(/\s+/).forEach(w => keywords.add(w));
  }
  if (this.nameEn) {
    this.nameEn.split(/\s+/).forEach(w => keywords.add(w.toLowerCase()));
  }
  
  this.keywords = Array.from(keywords);
  next();
});

export const Department = model<IDepartment, IDepartmentModel>('Department', departmentSchema);
export default Department;
