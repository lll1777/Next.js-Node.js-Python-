import { Schema, model, Document, Model } from 'mongoose';

export interface IMedicine extends Document {
  name: string;
  genericName: string;
  category: string;
  subCategory?: string;
  form: string;
  strength: string;
  manufacturer: string;
  prescriptionRequired: boolean;
  description?: string;
  indications: string[];
  contraindications: string[];
  sideEffects: string[];
  interactions: string[];
  dosageInstructions?: string;
  storageInstructions?: string;
  price: number;
  costPrice?: number;
  stock: number;
  minimumStock: number;
  imageUrl?: string;
  barcode?: string;
  isActive: boolean;
  isFeatured: boolean;
  keywords: string[];
}

export interface IMedicineModel extends Model<IMedicine> {
  search(query: string, options?: { limit?: number; category?: string }): Promise<IMedicine[]>;
  findByCategory(category: string, options?: { limit?: number }): Promise<IMedicine[]>;
  getLowStock(): Promise<IMedicine[]>;
}

const medicineSchema = new Schema<IMedicine>(
  {
    name: {
      type: String,
      required: [true, '药品名称不能为空'],
      trim: true,
      index: true,
    },
    genericName: {
      type: String,
      required: [true, '通用名称不能为空'],
      trim: true,
      index: true,
    },
    category: {
      type: String,
      required: [true, '药品分类不能为空'],
      trim: true,
      index: true,
    },
    subCategory: {
      type: String,
      trim: true,
    },
    form: {
      type: String,
      required: [true, '剂型不能为空'],
      trim: true,
    },
    strength: {
      type: String,
      required: [true, '规格不能为空'],
      trim: true,
    },
    manufacturer: {
      type: String,
      required: [true, '生产厂家不能为空'],
      trim: true,
    },
    prescriptionRequired: {
      type: Boolean,
      default: false,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, '药品描述不能超过2000个字符'],
    },
    indications: {
      type: [String],
      default: [],
    },
    contraindications: {
      type: [String],
      default: [],
    },
    sideEffects: {
      type: [String],
      default: [],
    },
    interactions: {
      type: [String],
      default: [],
    },
    dosageInstructions: {
      type: String,
      trim: true,
    },
    storageInstructions: {
      type: String,
      trim: true,
    },
    price: {
      type: Number,
      required: [true, '价格不能为空'],
      min: [0, '价格不能为负数'],
      index: true,
    },
    costPrice: {
      type: Number,
      min: [0, '成本价不能为负数'],
    },
    stock: {
      type: Number,
      required: [true, '库存数量不能为空'],
      min: [0, '库存数量不能为负数'],
      default: 0,
      index: true,
    },
    minimumStock: {
      type: Number,
      min: [0, '最低库存不能为负数'],
      default: 10,
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    barcode: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isFeatured: {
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

medicineSchema.virtual('isOutOfStock').get(function (this: IMedicine) {
  return this.stock === 0;
});

medicineSchema.virtual('isLowStock').get(function (this: IMedicine) {
  return this.stock <= this.minimumStock;
});

medicineSchema.index({ name: 'text', genericName: 'text', description: 'text', keywords: 'text' });
medicineSchema.index({ category: 1, price: 1 });
medicineSchema.index({ isActive: 1, createdAt: -1 });
medicineSchema.index({ stock: 1 });

medicineSchema.statics.search = async function (
  query: string,
  options: { limit?: number; category?: string } = {}
): Promise<IMedicine[]> {
  const filter: Record<string, unknown> = {
    isActive: true,
    $text: { $search: query },
  };
  
  if (options.category) {
    filter.category = options.category;
  }
  
  let q = this.find(filter, { score: { $meta: 'textScore' } })
    .sort({ score: { $meta: 'textScore' } });
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

medicineSchema.statics.findByCategory = function (
  category: string,
  options: { limit?: number } = {}
): Promise<IMedicine[]> {
  let q = this.find({ category, isActive: true }).sort({ name: 1 });
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

medicineSchema.statics.getLowStock = function (): Promise<IMedicine[]> {
  return this.find({
    isActive: true,
    $expr: { $lte: ['$stock', '$minimumStock'] },
  }).sort({ stock: 1 });
};

medicineSchema.pre('save', function (next) {
  const keywords = new Set<string>();
  
  if (this.name) {
    this.name.split(/\s+/).forEach(w => keywords.add(w.toLowerCase()));
  }
  if (this.genericName) {
    this.genericName.split(/\s+/).forEach(w => keywords.add(w.toLowerCase()));
  }
  if (this.category) {
    keywords.add(this.category.toLowerCase());
  }
  if (this.manufacturer) {
    keywords.add(this.manufacturer.toLowerCase());
  }
  
  this.keywords = Array.from(keywords);
  next();
});

export const Medicine = model<IMedicine, IMedicineModel>('Medicine', medicineSchema);
export default Medicine;
