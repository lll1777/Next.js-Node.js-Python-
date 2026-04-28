import { User, Doctor, Patient, Pharmacist, Department, Medicine, Consultation } from '../models';
import { isDevelopment } from '../config/env';

const departments = [
  { name: '内科', nameEn: 'Internal Medicine', description: '诊治内科常见疾病', sortOrder: 1, active: true },
  { name: '外科', nameEn: 'Surgery', description: '诊治外科常见疾病', sortOrder: 2, active: true },
  { name: '儿科', nameEn: 'Pediatrics', description: '儿童健康与疾病诊治', sortOrder: 3, active: true },
  { name: '妇产科', nameEn: 'Obstetrics and Gynecology', description: '女性健康与妊娠管理', sortOrder: 4, active: true },
  { name: '皮肤科', nameEn: 'Dermatology', description: '皮肤疾病诊治', sortOrder: 5, active: true },
  { name: '眼科', nameEn: 'Ophthalmology', description: '眼部疾病诊治', sortOrder: 6, active: true },
  { name: '耳鼻喉科', nameEn: 'ENT', description: '耳鼻喉疾病诊治', sortOrder: 7, active: true },
  { name: '精神科', nameEn: 'Psychiatry', description: '心理健康与精神疾病', sortOrder: 8, active: true },
  { name: '中医科', nameEn: 'Traditional Chinese Medicine', description: '中医诊疗', sortOrder: 9, active: true },
  { name: '急诊科', nameEn: 'Emergency', description: '急诊急救', sortOrder: 10, active: true, isEmergency: true },
];

const medicines = [
  {
    name: '阿莫西林胶囊',
    genericName: 'Amoxicillin',
    category: '抗生素',
    form: '胶囊',
    strength: '0.25g',
    manufacturer: '华北制药',
    prescriptionRequired: true,
    description: '用于敏感菌所致的呼吸道、泌尿道、皮肤软组织感染等',
    indications: ['呼吸道感染', '泌尿道感染', '皮肤软组织感染'],
    contraindications: ['青霉素过敏者禁用'],
    sideEffects: ['恶心', '呕吐', '腹泻', '皮疹'],
    interactions: ['与丙磺舒合用可延长本品半衰期'],
    price: 1500,
    stock: 100,
    keywords: ['阿莫西林', '抗生素', '消炎药'],
  },
  {
    name: '布洛芬缓释胶囊',
    genericName: 'Ibuprofen',
    category: '解热镇痛药',
    form: '胶囊',
    strength: '0.3g',
    manufacturer: '中美史克',
    prescriptionRequired: false,
    description: '用于缓解轻至中度疼痛，如头痛、关节痛、偏头痛、牙痛、肌肉痛、神经痛、痛经',
    indications: ['头痛', '关节痛', '偏头痛', '牙痛', '痛经'],
    contraindications: ['对其他非甾体抗炎药过敏者禁用', '孕妇及哺乳期妇女禁用'],
    sideEffects: ['少数病人可出现恶心、呕吐、胃烧灼感或轻度消化不良'],
    interactions: ['与其他解热、镇痛、抗炎药物同用时可增加胃肠道不良反应'],
    price: 2800,
    stock: 200,
    keywords: ['布洛芬', '止痛药', '退烧药'],
  },
  {
    name: '奥美拉唑肠溶胶囊',
    genericName: 'Omeprazole',
    category: '消化系统用药',
    form: '胶囊',
    strength: '20mg',
    manufacturer: '阿斯利康',
    prescriptionRequired: true,
    description: '用于胃溃疡、十二指肠溃疡、应激性溃疡、反流性食管炎和卓-艾综合征',
    indications: ['胃溃疡', '十二指肠溃疡', '反流性食管炎'],
    contraindications: ['对本品过敏者禁用', '严重肾功能不全者及婴幼儿禁用'],
    sideEffects: ['本品耐受性良好，常见不良反应是腹泻、头痛、恶心、腹痛、胃肠胀气及便秘'],
    interactions: ['本品可延缓经肝脏代谢药物在肝脏内的代谢'],
    price: 4500,
    stock: 150,
    keywords: ['奥美拉唑', '胃药', '胃酸'],
  },
  {
    name: '氯雷他定片',
    genericName: 'Loratadine',
    category: '抗组胺药',
    form: '片剂',
    strength: '10mg',
    manufacturer: '扬子江药业',
    prescriptionRequired: false,
    description: '用于缓解过敏性鼻炎有关的症状，如喷嚏、流涕、鼻痒、鼻塞以及眼部痒及烧灼感',
    indications: ['过敏性鼻炎', '荨麻疹', '皮肤过敏'],
    contraindications: ['对本品中的成份过敏者禁用'],
    sideEffects: ['常见不良反应有乏力、头痛、嗜睡、口干、胃肠道不适包括恶心、胃炎以及皮疹等'],
    interactions: ['同时服用酮康唑、大环内酯类抗生素、西咪替丁、茶碱等药物，会提高氯雷他定在血浆中的浓度'],
    price: 3200,
    stock: 180,
    keywords: ['氯雷他定', '抗过敏', '过敏药'],
  },
  {
    name: '盐酸二甲双胍片',
    genericName: 'Metformin Hydrochloride',
    category: '糖尿病用药',
    form: '片剂',
    strength: '0.5g',
    manufacturer: '中美上海施贵宝',
    prescriptionRequired: true,
    description: '用于单纯饮食控制不满意的Ⅱ型糖尿病病人，尤其是肥胖和伴高胰岛素血症者',
    indications: ['Ⅱ型糖尿病'],
    contraindications: ['下列情况应禁用：1.Ⅱ型糖尿病伴有酮症酸中毒、肝及肾功能不全'],
    sideEffects: ['常见的有：恶心、呕吐、腹泻、口中有金属味'],
    interactions: ['1.与胰岛素合用，降血糖作用加强，应调整剂量'],
    price: 2500,
    stock: 120,
    keywords: ['二甲双胍', '降糖药', '糖尿病'],
  },
];

export async function seedInitialData(): Promise<void> {
  if (!isDevelopment) {
    return;
  }

  try {
    const deptCount = await Department.countDocuments();
    if (deptCount === 0) {
      await Department.insertMany(departments);
      console.log('✅ 科室数据已初始化');
    }

    const medCount = await Medicine.countDocuments();
    if (medCount === 0) {
      await Medicine.insertMany(medicines);
      console.log('✅ 药品数据已初始化');
    }

    const userCount = await User.countDocuments();
    if (userCount === 0) {
      const patientUser = await User.create({
        email: 'patient@test.com',
        password: '123456',
        name: '张三',
        role: 'patient',
        phone: '13800138001',
        isVerified: true,
      });

      await Patient.create({
        userId: patientUser._id,
        dateOfBirth: new Date('1990-01-15'),
        gender: 'male',
        bloodType: 'A+',
        allergies: ['青霉素', '海鲜'],
        medicalHistory: ['高血压'],
      });

      const doctorUser = await User.create({
        email: 'doctor@test.com',
        password: '123456',
        name: '李医生',
        role: 'doctor',
        phone: '13800138002',
        isVerified: true,
      });

      await Doctor.create({
        userId: doctorUser._id,
        department: '内科',
        title: '主任医师',
        specialization: ['心血管疾病', '高血压', '糖尿病'],
        licenseNumber: 'DOC123456789',
        hospital: '智慧医疗互联网医院',
        yearsOfExperience: 15,
        rating: 4.9,
        reviewCount: 128,
        consultationFee: 3000,
        bio: '从事内科主任医师，擅长心血管疾病、高血压、糖尿病等慢性病的诊疗',
      });

      const pharmacistUser = await User.create({
        email: 'pharmacist@test.com',
        password: '123456',
        name: '王药师',
        role: 'pharmacist',
        phone: '13800138003',
        isVerified: true,
      });

      await Pharmacist.create({
        userId: pharmacistUser._id,
        licenseNumber: 'PHARM987654321',
        pharmacy: '智慧医疗药房',
        yearsOfExperience: 10,
      });

      const adminUser = await User.create({
        email: 'admin@test.com',
        password: '123456',
        name: '管理员',
        role: 'admin',
        phone: '13800138000',
        isVerified: true,
      });

      console.log('✅ 测试用户已创建:');
      console.log('   患者: patient@test.com / 123456');
      console.log('   医生: doctor@test.com / 123456');
      console.log('   药师: pharmacist@test.com / 123456');
      console.log('   管理员: admin@test.com / 123456');
    }
  } catch (error) {
    console.error('❌ 数据初始化失败:', error);
  }
}
