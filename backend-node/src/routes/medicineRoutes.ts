import { Router } from 'express';
import {
  getMedicines,
  getMedicineById,
  searchMedicines,
  getMedicinesByCategory,
  getCategories,
  getLowStockMedicines,
  createMedicine,
  updateMedicine,
  deleteMedicine,
} from '../controllers/medicineController';
import { authenticate, optionalAuth, requireAdmin, requirePharmacist } from '../middleware/auth';

const router = Router();

router.get('/search', optionalAuth, searchMedicines);
router.get('/categories', optionalAuth, getCategories);
router.get('/category/:category', optionalAuth, getMedicinesByCategory);
router.get('/low-stock', authenticate, requirePharmacist, getLowStockMedicines);

router.route('/')
  .get(optionalAuth, getMedicines)
  .post(authenticate, requireAdmin, createMedicine);

router.route('/:id')
  .get(optionalAuth, getMedicineById)
  .put(authenticate, requireAdmin, updateMedicine)
  .delete(authenticate, requireAdmin, deleteMedicine);

export default router;
