import { Schema, model, Document, Model, Types } from 'mongoose';
import { UserRole } from './User';

export type MessageType = 'text' | 'image' | 'voice' | 'video' | 'file' | 'system';

export interface IAttachment {
  type: 'image' | 'file' | 'voice' | 'video';
  url: string;
  name: string;
  size?: number;
  mimeType?: string;
}

export interface IMessage extends Document {
  consultationId: Types.ObjectId;
  senderId: Types.ObjectId;
  senderRole: UserRole;
  type: MessageType;
  content: string;
  attachments: IAttachment[];
  readBy: Types.ObjectId[];
  replyTo?: Types.ObjectId;
  isEdited: boolean;
  editedAt?: Date;
}

export interface IMessageModel extends Model<IMessage> {
  findByConsultationId(consultationId: string, options?: { limit?: number; before?: Date }): Promise<IMessage[]>;
  markAsRead(consultationId: string, userId: string, messageIds?: string[]): Promise<number>;
  getUnreadCount(consultationId: string, userId: string): Promise<number>;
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

const messageSchema = new Schema<IMessage>(
  {
    consultationId: {
      type: Schema.Types.ObjectId,
      ref: 'Consultation',
      required: true,
      index: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    senderRole: {
      type: String,
      enum: {
        values: ['patient', 'doctor', 'pharmacist', 'admin'],
        message: '发送者角色无效',
      },
      required: true,
    },
    type: {
      type: String,
      enum: {
        values: ['text', 'image', 'voice', 'video', 'file', 'system'],
        message: '消息类型无效',
      },
      default: 'text',
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: [10000, '消息内容不能超过10000个字符'],
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    readBy: {
      type: [Schema.Types.ObjectId],
      ref: 'User',
      default: [],
      index: true,
    },
    replyTo: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    editedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

messageSchema.virtual('sender', {
  ref: 'User',
  localField: 'senderId',
  foreignField: '_id',
  justOne: true,
});

messageSchema.virtual('replyMessage', {
  ref: 'Message',
  localField: 'replyTo',
  foreignField: '_id',
  justOne: true,
});

messageSchema.statics.findByConsultationId = function (
  consultationId: string,
  options: { limit?: number; before?: Date } = {}
): Promise<IMessage[]> {
  const query: Record<string, unknown> = { consultationId };
  if (options.before) {
    query.createdAt = { $lt: options.before };
  }
  
  let q = this.find(query)
    .sort({ createdAt: -1 })
    .populate('sender');
  
  if (options.limit) {
    q = q.limit(options.limit);
  }
  
  return q;
};

messageSchema.statics.markAsRead = async function (
  consultationId: string,
  userId: string,
  messageIds?: string[]
): Promise<number> {
  const query: Record<string, unknown> = {
    consultationId,
    senderId: { $ne: userId },
    readBy: { $ne: userId },
  };
  
  if (messageIds && messageIds.length > 0) {
    query._id = { $in: messageIds };
  }
  
  const result = await this.updateMany(
    query,
    { $addToSet: { readBy: userId } }
  );
  
  return result.modifiedCount;
};

messageSchema.statics.getUnreadCount = async function (
  consultationId: string,
  userId: string
): Promise<number> {
  return this.countDocuments({
    consultationId,
    senderId: { $ne: userId },
    readBy: { $ne: userId },
  });
};

messageSchema.index({ consultationId: 1, createdAt: -1 });
messageSchema.index({ consultationId: 1, senderId: 1, createdAt: -1 });
messageSchema.index({ createdAt: -1 });

export const Message = model<IMessage, IMessageModel>('Message', messageSchema);
export default Message;
