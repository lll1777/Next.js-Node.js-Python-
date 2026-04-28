import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IPharmacist extends Document {
  userId: Types.ObjectId;
  licenseNumber: string;
  pharmacy?: string;
  specialization?: string[];
  yearsOfExperience?: number;
  isOnDuty: boolean;
}

export interface IPharmacistModel extends Model<IPharmacist> {
  findByUserId(userId: string): Promise<IPharmacist | null>;
}

const pharmacistSchema = new Schema<IPharmacist>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    licenseNumber: {
      type: String,
      required: [true, '执业药师证书编号不能为空'],
      unique: true,
      trim: true,
    },
    pharmacy: {
      type: String,
      trim: true,
    },
    specialization: {
      type: [String],
      default: [],
    },
    yearsOfExperience: {
      type: Number,
      min: [0, '从业年限不能为负数'],
    },
    isOnDuty: {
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

pharmacistSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true,
});

pharmacistSchema.statics.findByUserId = function (userId: string): Promise<IPharmacist | null> {
  return this.findOne({ userId }).populate('user');
};

pharmacistSchema.index({ userId: 1 });
pharmacistSchema.index({ isOnDuty: 1 });

export const Pharmacist = model<IPharmacist, IPharmacistModel>('Pharmacist', pharmacistSchema);
export default Pharmacist;
