import { Request, Response } from 'express';
import { Medicine } from '../models';
import { successResponse, errorResponse, calculatePagination, getPaginationParams } from '../utils/response';
import { asyncHandler } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';

export const getMedicines = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  const { page, limit, skip } = getPaginationParams(req.query as { page?: string; limit?: string });
  const { category, search, prescriptionRequired, inStock } = req.query;
  
  const filter: Record<string, unknown> = { isActive: true };
  
  if (category) {
    filter.category = category;
  }
  
  if (prescriptionRequired !== undefined) {
    filter.prescriptionRequired = prescriptionRequired === 'true';
  }
  
  if (inStock === 'true') {
    filter.stock = { $gt: 0 };
  }
  
  let query = Medicine.find(filter);
  
  if (search) {
    query = query.find({
      $or: [
        { name: { $regex: search, $options: 'i' } },
        { genericName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { manufacturer: { $regex: search, $options: 'i' } },
      ],
    });
  }
  
  const [medicines, total] = await Promise.all([
    query
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit),
    Medicine.countDocuments(filter),
  ]);
  
  const pagination = calculatePagination(page, limit, total);
  
  successResponse(res, { medicines, pagination });
});

export const getMedicineById = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  const { id } = req.params;
  
  const medicine = await Medicine.findById(id);
  
  if (!medicine) {
    errorResponse(res, '药品不存在', { statusCode: 404 });
    return;
  }
  
  if (!medicine.isActive) {
    errorResponse(res, '药品已下架', { statusCode: 404 });
    return;
  }
  
  successResponse(res, { medicine });
});

export const searchMedicines = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  const { q, category, limit } = req.query;
  
  if (!q) {
    errorResponse(res, '请提供搜索关键词', { statusCode: 400 });
    return;
  }
  
  const medicines = await Medicine.search(
    q as string,
    {
      limit: limit ? parseInt(limit as string, 10) : 20,
      category: category as string,
    }
  );
  
  successResponse(res, { medicines });
});

export const getMedicinesByCategory = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  const { category } = req.params;
  const { page, limit, skip } = getPaginationParams(req.query as { page?: string; limit?: string });
  
  const [medicines, total] = await Promise.all([
    Medicine.findByCategory(category, { limit }),
    Medicine.countDocuments({ category, isActive: true }),
  ]);
  
  const pagination = calculatePagination(page, limit, total);
  
  successResponse(res, { medicines, pagination });
});

export const getCategories = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  const categories = await Medicine.distinct('category', { isActive: true });
  
  successResponse(res, { categories });
});

export const getLowStockMedicines = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user || !['pharmacist', 'admin'].includes(req.user.role)) {
    errorResponse(res, '权限不足', { statusCode: 403 });
    return;
  }
  
  const medicines = await Medicine.getLowStock();
  
  successResponse(res, { medicines });
});

export const createMedicine = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user || req.user.role !== 'admin') {
    errorResponse(res, '只有管理员可以添加药品', { statusCode: 403 });
    return;
  }
  
  const {
    name,
    genericName,
    category,
    subCategory,
    form,
    strength,
    manufacturer,
    prescriptionRequired,
    description,
    indications,
    contraindications,
    sideEffects,
    interactions,
    dosageInstructions,
    storageInstructions,
    price,
    costPrice,
    stock,
    minimumStock,
    imageUrl,
    barcode,
    isFeatured,
  } = req.body;
  
  if (!name || !genericName || !category || !form || !strength || !manufacturer || price === undefined || stock === undefined) {
    errorResponse(res, '必填字段不能为空', { statusCode: 400 });
    return;
  }
  
  const medicine = await Medicine.create({
    name,
    genericName,
    category,
    subCategory,
    form,
    strength,
    manufacturer,
    prescriptionRequired: prescriptionRequired || false,
    description,
    indications: indications || [],
    contraindications: contraindications || [],
    sideEffects: sideEffects || [],
    interactions: interactions || [],
    dosageInstructions,
    storageInstructions,
    price,
    costPrice,
    stock,
    minimumStock: minimumStock || 10,
    imageUrl,
    barcode,
    isFeatured: isFeatured || false,
  });
  
  successResponse(res, { medicine }, { message: '药品添加成功', statusCode: 201 });
});

export const updateMedicine = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user || req.user.role !== 'admin') {
    errorResponse(res, '只有管理员可以修改药品', { statusCode: 403 });
    return;
  }
  
  const { id } = req.params;
  const updateData = req.body;
  
  delete updateData._id;
  delete updateData.createdAt;
  delete updateData.updatedAt;
  
  const medicine = await Medicine.findByIdAndUpdate(
    id,
    updateData,
    { new: true, runValidators: true }
  );
  
  if (!medicine) {
    errorResponse(res, '药品不存在', { statusCode: 404 });
    return;
  }
  
  successResponse(res, { medicine }, { message: '药品更新成功' });
});

export const deleteMedicine = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user || req.user.role !== 'admin') {
    errorResponse(res, '只有管理员可以删除药品', { statusCode: 403 });
    return;
  }
  
  const { id } = req.params;
  
  const medicine = await Medicine.findById(id);
  
  if (!medicine) {
    errorResponse(res, '药品不存在', { statusCode: 404 });
    return;
  }
  
  medicine.isActive = false;
  await medicine.save();
  
  successResponse(res, null, { message: '药品已下架' });
});
