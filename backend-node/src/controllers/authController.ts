import { Request, Response } from 'express';
import { User, Patient, Doctor, Pharmacist } from '../models';
import { generateAccessToken, generateRefreshToken } from '../utils/jwt';
import { successResponse, errorResponse, createdResponse } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';
import { isDevelopment } from '../config/env';

interface LoginRequest {
  email: string;
  password: string;
}

interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  role: 'patient' | 'doctor' | 'pharmacist';
  phone?: string;
  department?: string;
  title?: string;
  specialization?: string[];
  licenseNumber?: string;
}

export const login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body as LoginRequest;
  
  if (!email || !password) {
    errorResponse(res, '请提供邮箱和密码', { statusCode: 400 });
    return;
  }
  
  const user = await User.findOne({ email }).select('+password');
  
  if (!user) {
    errorResponse(res, '用户不存在', { statusCode: 401 });
    return;
  }
  
  const isPasswordValid = await user.comparePassword(password);
  
  if (!isPasswordValid) {
    errorResponse(res, '密码错误', { statusCode: 401 });
    return;
  }
  
  if (!user.isActive) {
    errorResponse(res, '账户已被禁用', { statusCode: 403 });
    return;
  }
  
  if (isDevelopment) {
    console.log(`用户登录: ${user.email} (${user.role})`);
  }
  
  const accessToken = generateAccessToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
  
  const refreshToken = generateRefreshToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
  
  user.lastLogin = new Date();
  user.refreshToken = refreshToken;
  await user.save();
  
  const userData = user.toJSON();
  
  successResponse(res, {
    user: userData,
    token: accessToken,
    refreshToken,
  }, { message: '登录成功' });
});

export const register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { email, password, name, role, phone, department, title, specialization, licenseNumber } = req.body as RegisterRequest;
  
  if (!email || !password || !name) {
    errorResponse(res, '请提供邮箱、密码和姓名', { statusCode: 400 });
    return;
  }
  
  const existingUser = await User.findOne({ email });
  
  if (existingUser) {
    errorResponse(res, '该邮箱已被注册', { statusCode: 400 });
    return;
  }
  
  if (password.length < 6) {
    errorResponse(res, '密码至少需要6个字符', { statusCode: 400 });
    return;
  }
  
  const userRole = role || 'patient';
  
  if (!['patient', 'doctor', 'pharmacist'].includes(userRole)) {
    errorResponse(res, '无效的角色类型', { statusCode: 400 });
    return;
  }
  
  if (userRole === 'doctor' && (!department || !title || !licenseNumber)) {
    errorResponse(res, '医生注册需要提供科室、职称和执业证书编号', { statusCode: 400 });
    return;
  }
  
  if (userRole === 'pharmacist' && !licenseNumber) {
    errorResponse(res, '药师注册需要提供执业证书编号', { statusCode: 400 });
    return;
  }
  
  const user = await User.create({
    email,
    password,
    name,
    role: userRole,
    phone,
    isVerified: isDevelopment,
  });
  
  if (userRole === 'patient') {
    await Patient.create({
      userId: user.id,
    });
  } else if (userRole === 'doctor') {
    await Doctor.create({
      userId: user.id,
      department: department!,
      title: title!,
      specialization: specialization || [],
      licenseNumber: licenseNumber!,
      consultationFee: 2000,
    });
  } else if (userRole === 'pharmacist') {
    await Pharmacist.create({
      userId: user.id,
      licenseNumber: licenseNumber!,
    });
  }
  
  const userData = user.toJSON();
  
  createdResponse(res, {
    user: userData,
  }, '注册成功');
});

export const logout = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (req.userId) {
    await User.findByIdAndUpdate(req.userId, {
      $unset: { refreshToken: 1 },
    });
  }
  
  successResponse(res, null, { message: '登出成功' });
});

export const getMe = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const user = await User.findById(req.userId);
  
  if (!user) {
    errorResponse(res, '用户不存在', { statusCode: 404 });
    return;
  }
  
  let profile = null;
  
  if (user.role === 'patient') {
    profile = await Patient.findOne({ userId: user.id }).populate('user');
  } else if (user.role === 'doctor') {
    profile = await Doctor.findOne({ userId: user.id }).populate('user');
  } else if (user.role === 'pharmacist') {
    profile = await Pharmacist.findOne({ userId: user.id }).populate('user');
  }
  
  successResponse(res, {
    user: user.toJSON(),
    profile,
  });
});

export const refreshToken = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { refreshToken: token } = req.body as { refreshToken?: string };
  
  if (!token) {
    errorResponse(res, '请提供刷新令牌', { statusCode: 400 });
    return;
  }
  
  const user = await User.findOne({ refreshToken: token }).select('+refreshToken');
  
  if (!user) {
    errorResponse(res, '无效的刷新令牌', { statusCode: 401 });
    return;
  }
  
  const accessToken = generateAccessToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
  
  const newRefreshToken = generateRefreshToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
  
  user.refreshToken = newRefreshToken;
  await user.save();
  
  successResponse(res, {
    token: accessToken,
    refreshToken: newRefreshToken,
  }, { message: '令牌刷新成功' });
});

export const updateProfile = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { name, phone, avatar, ...profileData } = req.body;
  
  const updateData: Record<string, unknown> = {};
  if (name) updateData.name = name;
  if (phone) updateData.phone = phone;
  if (avatar) updateData.avatar = avatar;
  
  const user = await User.findByIdAndUpdate(
    req.userId,
    updateData,
    { new: true, runValidators: true }
  );
  
  if (!user) {
    errorResponse(res, '用户不存在', { statusCode: 404 });
    return;
  }
  
  if (user.role === 'patient' && Object.keys(profileData).length > 0) {
    await Patient.findOneAndUpdate(
      { userId: user.id },
      profileData,
      { new: true }
    );
  } else if (user.role === 'doctor' && Object.keys(profileData).length > 0) {
    await Doctor.findOneAndUpdate(
      { userId: user.id },
      profileData,
      { new: true }
    );
  } else if (user.role === 'pharmacist' && Object.keys(profileData).length > 0) {
    await Pharmacist.findOneAndUpdate(
      { userId: user.id },
      profileData,
      { new: true }
    );
  }
  
  successResponse(res, {
    user: user.toJSON(),
  }, { message: '个人资料更新成功' });
});

export const changePassword = asyncHandler(async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) {
    errorResponse(res, '未登录', { statusCode: 401 });
    return;
  }
  
  const { oldPassword, newPassword } = req.body as { oldPassword: string; newPassword: string };
  
  if (!oldPassword || !newPassword) {
    errorResponse(res, '请提供旧密码和新密码', { statusCode: 400 });
    return;
  }
  
  if (newPassword.length < 6) {
    errorResponse(res, '新密码至少需要6个字符', { statusCode: 400 });
    return;
  }
  
  const user = await User.findById(req.userId).select('+password');
  
  if (!user) {
    errorResponse(res, '用户不存在', { statusCode: 404 });
    return;
  }
  
  const isPasswordValid = await user.comparePassword(oldPassword);
  
  if (!isPasswordValid) {
    errorResponse(res, '旧密码错误', { statusCode: 400 });
    return;
  }
  
  user.password = newPassword;
  await user.save();
  
  successResponse(res, null, { message: '密码修改成功' });
});
