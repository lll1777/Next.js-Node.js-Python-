import { Schema, model, Document, Model, Types } from 'mongoose';

export type PaymentStatus = 
  | 'pending'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';

export type PaymentMethod = 'alipay' | 'wechat_pay' | 'balance' | 'insurance';

export type OrderType = 'consultation' | 'prescription' | 'service';

export interface IPayment extends Document {
  orderId: string;
  orderType: OrderType;
  consultationId?: Types.ObjectId;
  prescriptionId?: Types.ObjectId;
  payerId: Types.ObjectId;
  payerRole: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod?: PaymentMethod;
  transactionId?: string;
  paymentProvider?: string;
  refundAmount: number;
  refundReason?: string;
  refundedAt?: Date;
  paidAt?: Date;
  failedAt?: Date;
  failureReason?: string;
  metadata: Record<string, unknown>;
}

export interface IPaymentModel extends Model<IPayment> {
  findByOrderId(orderId: string): Promise<IPayment | null>;
  findByPayerId(payerId: string, options?: { limit?: number; status?: string }): Promise<IPayment[]>;
  findByStatus(status: PaymentStatus, options?: { limit?: number }): Promise<IPayment[]>;
  updateStatus(paymentId: string, status: PaymentStatus, additionalData?: Record<string, unknown>): Promise<IPayment | null>;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    orderType: {
      type: String,
      enum: {
        values: ['consultation', 'prescription', 'service'],
        message: '订单类型无效',
      },
      required: true,
      index: true,
    },
    consultationId: {
      type: Schema.Types.ObjectId,
      ref: 'Consultation',
      sparse: true,
    },
    prescriptionId: {
      type: Schema.Types.ObjectId,
      ref: 'Prescription',
      sparse: true,
    },
    payerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    payerRole: {
      type: String,
      required: true,
      enum: ['patient', 'doctor', 'pharmacist', 'admin'],
    },
    amount: {
      type: Number,
      required: true,
      min: [0, '支付金额不能为负数'],
    },
    currency: {
      type: String,
      required: true,
      default: 'CNY',
      uppercase: true,
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'processing', 'paid', 'failed', 'refunded', 'partially_refunded'],
        message: '支付状态无效',
      },
      default: 'pending',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: {
        values: ['alipay', 'wechat_pay', 'balance', 'insurance'],
        message: '支付方式无效',
      },
    },
    transactionId: {
      type: String,
      trim: true,
      sparse: true,
    },
    paymentProvider: {
      type: String,
      trim: true,
    },
    refundAmount: {
      type: Number,
      min: [0, '退款金额不能为负数'],
      default: 0,
    },
    refundReason: {
      type: String,
      trim: true,
    },
    refundedAt: {
      type: Date,
    },
    paidAt: {
      type: Date,
    },
    failedAt: {
      type: Date,
    },
    failureReason: {
      type: String,
      trim: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

paymentSchema.virtual('payer', {
  ref: 'User',
  localField: 'payerId',
  foreignField: '_id',
  justOne: true,
});

paymentSchema.virtual('consultation', {
  ref: 'Consultation',
  localField: 'consultationId',
  foreignField: '_id',
  justOne: true,
});

paymentSchema.virtual('prescription', {
  ref: 'Prescription',
  localField: 'prescriptionId',
  foreignField: '_id',
  justOne: true,
});

paymentSchema.virtual('formattedAmount').get(function (this: IPayment) {
  return (this.amount / 100).toFixed(2);
});

paymentSchema.virtual('formattedRefundAmount').get(function (this: IPayment) {
  return (this.refundAmount / 100).toFixed(2);
});

paymentSchema.statics.findByOrderId = function (orderId: string): Promise<IPayment | null> {
  return this.findOne({ orderId })
    .populate('payer')
    .populate('consultation')
    .populate('prescription');
};

paymentSchema.statics.findByPayerId = function (
  payerId: string,
  options: { limit?: number; status?: string } = {}
): Promise<IPayment[]> {
  const query: Record<string, unknown> = { payerId };
  if (options.status) {
    query.status = options.status;
  }
  
  let q = this.find(query).sort({ createdAt: -1 });
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

paymentSchema.statics.findByStatus = function (
  status: PaymentStatus,
  options: { limit?: number } = {}
): Promise<IPayment[]> {
  let q = this.find({ status }).sort({ createdAt: -1 }).populate('payer');
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

paymentSchema.statics.updateStatus = async function (
  paymentId: string,
  status: PaymentStatus,
  additionalData: Record<string, unknown> = {}
): Promise<IPayment | null> {
  const update: Record<string, unknown> = {
    status,
    updatedAt: new Date(),
    ...additionalData,
  };
  
  if (status === 'paid') {
    update.paidAt = new Date();
  } else if (status === 'failed') {
    update.failedAt = new Date();
  } else if (status === 'refunded' || status === 'partially_refunded') {
    update.refundedAt = new Date();
  }
  
  return this.findByIdAndUpdate(paymentId, update, { new: true });
};

paymentSchema.index({ payerId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ orderType: 1, createdAt: -1 });
paymentSchema.index({ createdAt: -1 });

paymentSchema.pre('save', function (next) {
  if (this.isNew && !this.orderId) {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    this.orderId = `ORD${timestamp}${random}`;
  }
  next();
});

export const Payment = model<IPayment, IPaymentModel>('Payment', paymentSchema);
export default Payment;
