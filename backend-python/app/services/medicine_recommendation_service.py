from typing import List, Dict, Optional
from dataclasses import dataclass
import logging

logger = logging.getLogger(__name__)


@dataclass
class MedicineInfo:
    id: str
    name: str
    generic_name: str
    category: str
    form: str
    strength: str
    manufacturer: str
    prescription_required: bool
    price: int
    indications: List[str]
    contraindications: List[str]
    side_effects: List[str]
    interactions: List[str]
    dosage_instructions: Optional[str]
    warnings: List[str]
    image_url: Optional[str]
    score: float = 0.0


@dataclass
class RecommendationResult:
    recommendations: List[MedicineInfo]
    diagnosis: str
    symptoms: List[str]
    total_count: int
    warnings: List[str]
    notes: str


MEDICINE_DATABASE: List[Dict] = [
    {
        "id": "med_001",
        "name": "阿莫西林胶囊",
        "generic_name": "Amoxicillin",
        "category": "抗生素",
        "form": "胶囊",
        "strength": "0.25g",
        "manufacturer": "华北制药",
        "prescription_required": True,
        "price": 1500,
        "indications": ["呼吸道感染", "泌尿道感染", "皮肤软组织感染", "中耳炎", "鼻窦炎", "咽炎", "扁桃体炎"],
        "contraindications": ["青霉素过敏", "头孢菌素类过敏", "传染性单核细胞增多症"],
        "side_effects": ["恶心", "呕吐", "腹泻", "皮疹", "过敏反应"],
        "interactions": ["丙磺舒", "别嘌醇", "口服避孕药"],
        "dosage_instructions": "成人一次0.5g，一日3次",
        "warnings": ["用药前需进行青霉素皮试", "过敏体质者慎用"],
        "image_url": None,
        "conditions": ["上呼吸道感染", "下呼吸道感染", "尿路感染", "皮肤感染", "急性支气管炎", "肺炎", "中耳炎", "鼻窦炎"],
    },
    {
        "id": "med_002",
        "name": "布洛芬缓释胶囊",
        "generic_name": "Ibuprofen",
        "category": "解热镇痛药",
        "form": "胶囊",
        "strength": "0.3g",
        "manufacturer": "中美史克",
        "prescription_required": False,
        "price": 2800,
        "indications": ["头痛", "关节痛", "偏头痛", "牙痛", "肌肉痛", "神经痛", "痛经", "发热"],
        "contraindications": ["对非甾体抗炎药过敏", "消化性溃疡", "严重肝肾功能不全", "孕妇及哺乳期妇女"],
        "side_effects": ["恶心", "呕吐", "胃烧灼感", "消化不良", "头痛", "头晕"],
        "interactions": ["阿司匹林", "肝素", "华法林", "降压药", "利尿剂"],
        "dosage_instructions": "成人一次1粒，一日2次",
        "warnings": ["不宜长期或大量使用", "用于止痛不超过5天，用于解热不超过3天"],
        "image_url": None,
        "conditions": ["头痛", "发热", "关节痛", "牙痛", "痛经", "肌肉酸痛", "感冒发热", "偏头痛"],
    },
    {
        "id": "med_003",
        "name": "奥美拉唑肠溶胶囊",
        "generic_name": "Omeprazole",
        "category": "消化系统用药",
        "form": "胶囊",
        "strength": "20mg",
        "manufacturer": "阿斯利康",
        "prescription_required": True,
        "price": 4500,
        "indications": ["胃溃疡", "十二指肠溃疡", "应激性溃疡", "反流性食管炎", "卓-艾综合征"],
        "contraindications": ["对本品过敏者", "严重肾功能不全者", "婴幼儿"],
        "side_effects": ["腹泻", "头痛", "恶心", "腹痛", "胃肠胀气", "便秘"],
        "interactions": ["地西泮", "苯妥英钠", "华法林", "硝苯地平"],
        "dosage_instructions": "一次20mg，一日1-2次",
        "warnings": ["治疗胃溃疡时，应首先排除溃疡型胃癌的可能", "长期使用可能导致维生素B12缺乏"],
        "image_url": None,
        "conditions": ["胃溃疡", "十二指肠溃疡", "反流性食管炎", "胃酸过多", "烧心", "反酸", "胃痛"],
    },
    {
        "id": "med_004",
        "name": "氯雷他定片",
        "generic_name": "Loratadine",
        "category": "抗组胺药",
        "form": "片剂",
        "strength": "10mg",
        "manufacturer": "扬子江药业",
        "prescription_required": False,
        "price": 3200,
        "indications": ["过敏性鼻炎", "荨麻疹", "皮肤过敏", "瘙痒性皮肤病", "其他过敏性皮肤病"],
        "contraindications": ["对本品过敏者"],
        "side_effects": ["乏力", "头痛", "嗜睡", "口干", "胃肠道不适", "皮疹"],
        "interactions": ["酮康唑", "大环内酯类抗生素", "西咪替丁", "茶碱"],
        "dosage_instructions": "成人一日1次，一次1片",
        "warnings": ["肝功能不全者应在医生指导下使用", "服药期间不宜驾驶车辆"],
        "image_url": None,
        "conditions": ["过敏性鼻炎", "荨麻疹", "皮肤过敏", "瘙痒", "过敏性皮炎", "花粉症"],
    },
    {
        "id": "med_005",
        "name": "盐酸二甲双胍片",
        "generic_name": "Metformin Hydrochloride",
        "category": "糖尿病用药",
        "form": "片剂",
        "strength": "0.5g",
        "manufacturer": "中美上海施贵宝",
        "prescription_required": True,
        "price": 2500,
        "indications": ["2型糖尿病", "肥胖型2型糖尿病", "胰岛素治疗中的1型糖尿病"],
        "contraindications": ["糖尿病酮症酸中毒", "肝肾功能不全", "心力衰竭", "急性心肌梗死", "严重感染"],
        "side_effects": ["恶心", "呕吐", "腹泻", "口中有金属味", "乏力", "头痛"],
        "interactions": ["胰岛素", "磺酰脲类降糖药", "华法林", "呋塞米", "硝苯地平"],
        "dosage_instructions": "开始一次0.25g，一日2-3次，以后根据疗效逐渐加量",
        "warnings": ["定期检查肾功能", "禁止嚼碎口服，应整片吞服"],
        "image_url": None,
        "conditions": ["糖尿病", "2型糖尿病", "高血糖", "肥胖型糖尿病", "胰岛素抵抗"],
    },
    {
        "id": "med_006",
        "name": "复方氨酚烷胺片",
        "generic_name": "Compound Paracetamol and Amantadine",
        "category": "感冒药",
        "form": "片剂",
        "strength": "复方",
        "manufacturer": "感康",
        "prescription_required": False,
        "price": 1800,
        "indications": ["普通感冒", "流行性感冒", "发热", "头痛", "四肢酸痛", "打喷嚏", "流鼻涕", "鼻塞", "咽痛"],
        "contraindications": ["严重肝肾功能不全者", "对本品过敏者"],
        "side_effects": ["轻度头晕", "乏力", "恶心", "上腹不适", "口干", "食欲缺乏", "皮疹"],
        "interactions": ["其他解热镇痛药", "巴比妥类", "苯妥英钠", "氯霉素"],
        "dosage_instructions": "成人一次1片，一日2次",
        "warnings": ["用药3-7天，症状未缓解，请咨询医师或药师", "服用本品期间不得饮酒"],
        "image_url": None,
        "conditions": ["感冒", "流感", "发热", "头痛", "鼻塞", "流涕", "咳嗽", "咽痛", "普通感冒"],
    },
    {
        "id": "med_007",
        "name": "蒙脱石散",
        "generic_name": "Smectite",
        "category": "消化系统用药",
        "form": "散剂",
        "strength": "3g",
        "manufacturer": "博福-益普生",
        "prescription_required": False,
        "price": 2200,
        "indications": ["成人及儿童急、慢性腹泻", "食道、胃、十二指肠疾病引起的疼痛"],
        "contraindications": ["对本品过敏者"],
        "side_effects": ["少数人可能产生轻度便秘"],
        "interactions": ["如需服用其他药物，建议与本品间隔一段时间"],
        "dosage_instructions": "成人一次1袋，一日3次",
        "warnings": ["治疗急性腹泻时，应注意纠正脱水", "如需服用其他药物，建议间隔1-2小时"],
        "image_url": None,
        "conditions": ["腹泻", "急性腹泻", "慢性腹泻", "肠炎", "腹痛", "胃痛"],
    },
    {
        "id": "med_008",
        "name": "盐酸氨溴索口服溶液",
        "generic_name": "Ambroxol Hydrochloride",
        "category": "呼吸系统用药",
        "form": "口服溶液",
        "strength": "30mg/5ml",
        "manufacturer": "勃林格殷格翰",
        "prescription_required": False,
        "price": 3500,
        "indications": ["急性支气管炎", "慢性支气管炎", "支气管哮喘", "支气管扩张", "肺结核", "痰液粘稠不易咳出"],
        "contraindications": ["对本品过敏者"],
        "side_effects": ["皮疹", "恶心", "胃部不适", "食欲缺乏", "腹痛", "腹泻"],
        "interactions": ["抗生素（阿莫西林、头孢呋辛、红霉素、强力霉素）"],
        "dosage_instructions": "成人及12岁以上儿童：一次10ml，一日2次",
        "warnings": ["孕妇、哺乳期妇女慎用", "应避免与中枢性镇咳药同时使用"],
        "image_url": None,
        "conditions": ["支气管炎", "咳嗽有痰", "痰液粘稠", "哮喘", "慢性支气管炎", "急性支气管炎"],
    },
]


DIAGNOSIS_MEDICINE_MAP: Dict[str, List[str]] = {
    "上呼吸道感染": ["med_001", "med_002", "med_006"],
    "下呼吸道感染": ["med_001", "med_002"],
    "支气管炎": ["med_001", "med_002", "med_008"],
    "肺炎": ["med_001", "med_002"],
    "胃肠炎": ["med_003", "med_007"],
    "胃炎": ["med_003"],
    "胃溃疡": ["med_003"],
    "反流性食管炎": ["med_003"],
    "感冒": ["med_002", "med_006"],
    "流感": ["med_002", "med_006"],
    "发热": ["med_002"],
    "头痛": ["med_002"],
    "过敏": ["med_004"],
    "过敏性鼻炎": ["med_004"],
    "荨麻疹": ["med_004"],
    "糖尿病": ["med_005"],
    "2型糖尿病": ["med_005"],
    "腹泻": ["med_007"],
    "咳嗽": ["med_008"],
    "咳痰": ["med_008"],
    "关节炎": ["med_002"],
    "痛经": ["med_002"],
    "牙痛": ["med_002"],
}


SYMPTOM_MEDICINE_MAP: Dict[str, List[str]] = {
    "发热": ["med_002", "med_006"],
    "头痛": ["med_002", "med_006"],
    "咳嗽": ["med_008"],
    "咳痰": ["med_008"],
    "鼻塞": ["med_006"],
    "流涕": ["med_006"],
    "咽痛": ["med_006"],
    "腹痛": ["med_003", "med_007"],
    "腹泻": ["med_007"],
    "恶心": ["med_003"],
    "呕吐": ["med_003"],
    "反酸": ["med_003"],
    "烧心": ["med_003"],
    "关节疼痛": ["med_002"],
    "肌肉酸痛": ["med_002"],
    "过敏": ["med_004"],
    "皮疹": ["med_004"],
    "瘙痒": ["med_004"],
    "高血糖": ["med_005"],
}


class MedicineRecommendationService:
    def __init__(self):
        self.medicine_db = {m["id"]: MedicineInfo(**m) for m in MEDICINE_DATABASE}
        self.diagnosis_map = DIAGNOSIS_MEDICINE_MAP
        self.symptom_map = SYMPTOM_MEDICINE_MAP
        
    def _get_medicines_by_ids(self, medicine_ids: List[str]) -> List[MedicineInfo]:
        medicines = []
        for med_id in medicine_ids:
            if med_id in self.medicine_db:
                medicines.append(self.medicine_db[med_id])
        return medicines
    
    def _calculate_score(
        self,
        medicine: MedicineInfo,
        diagnosis: str,
        symptoms: List[str],
        patient_age: Optional[int],
        patient_gender: Optional[str]
    ) -> float:
        score = 0.0
        
        if diagnosis in medicine.conditions:
            score += 3.0
        
        for symptom in symptoms:
            if symptom in medicine.indications:
                score += 1.0
        
        if patient_age is not None:
            if patient_age < 18:
                if "儿童" in str(medicine.dosage_instructions) or "婴幼儿" in str(medicine.contraindications):
                    score -= 0.5
        
        if patient_gender == "female":
            if "孕妇" in str(medicine.contraindications) or "哺乳期" in str(medicine.contraindications):
                score -= 0.3
        
        if not medicine.prescription_required:
            score += 0.3
        
        return score
    
    def recommend(
        self,
        diagnosis: str,
        symptoms: List[str],
        patient_age: Optional[int] = None,
        patient_gender: Optional[str] = None,
        allergies: Optional[List[str]] = None
    ) -> RecommendationResult:
        logger.info(f"药品推荐请求: 诊断={diagnosis}, 症状={symptoms}")
        
        candidate_ids = set()
        
        if diagnosis in self.diagnosis_map:
            candidate_ids.update(self.diagnosis_map[diagnosis])
        
        for symptom in symptoms:
            if symptom in self.symptom_map:
                candidate_ids.update(self.symptom_map[symptom])
        
        for medicine in self.medicine_db.values():
            if diagnosis in medicine.conditions:
                candidate_ids.add(medicine.id)
            
            for symptom in symptoms:
                if symptom in medicine.indications:
                    candidate_ids.add(medicine.id)
        
        if not candidate_ids:
            for medicine in self.medicine_db.values():
                for symptom in symptoms:
                    for indication in medicine.indications:
                        if symptom in indication or indication in symptom:
                            candidate_ids.add(medicine.id)
                            break
        
        medicines = self._get_medicines_by_ids(list(candidate_ids))
        
        if allergies:
            filtered_medicines = []
            for med in medicines:
                has_allergy = False
                for allergy in allergies:
                    for contraindication in med.contraindications:
                        if allergy in contraindication or contraindication in allergy:
                            has_allergy = True
                            break
                    if has_allergy:
                        break
                
                if not has_allergy:
                    filtered_medicines.append(med)
            medicines = filtered_medicines
        
        for medicine in medicines:
            medicine.score = self._calculate_score(
                medicine, diagnosis, symptoms, patient_age, patient_gender
            )
        
        medicines.sort(key=lambda x: x.score, reverse=True)
        
        warnings = []
        for medicine in medicines[:5]:
            if medicine.prescription_required:
                warnings.append(f"注意：{medicine.name}为处方药，需要医生开具处方")
        
        notes = self._generate_notes(diagnosis, symptoms, medicines[:3])
        
        result = RecommendationResult(
            recommendations=medicines[:5],
            diagnosis=diagnosis,
            symptoms=symptoms,
            total_count=len(medicines),
            warnings=list(set(warnings)),
            notes=notes
        )
        
        logger.info(f"找到 {len(medicines)} 种相关药品，推荐 {len(result.recommendations)} 种")
        
        return result
    
    def _generate_notes(
        self,
        diagnosis: str,
        symptoms: List[str],
        medicines: List[MedicineInfo]
    ) -> str:
        notes = f"根据您的诊断（{diagnosis}）和症状分析，为您推荐以下药品方案。\n\n"
        
        if medicines:
            notes += "【推荐用药】\n"
            for i, med in enumerate(medicines[:3], 1):
                notes += f"{i}. {med.name} ({med.generic_name})\n"
                notes += f"   - 规格: {med.strength}\n"
                notes += f"   - 价格: ¥{med.price / 100:.2f}\n"
                notes += f"   - 用法: {med.dosage_instructions or '请遵医嘱'}\n\n"
        
        notes += "【重要提示】\n"
        notes += "1. 本推荐仅供参考，具体用药请遵医嘱。\n"
        notes += "2. 处方药需由医生开具处方后方可购买使用。\n"
        notes += "3. 用药前请仔细阅读药品说明书，如有不适请及时就医。\n"
        notes += "4. 如症状持续或加重，请及时就医。"
        
        return notes
    
    def get_medicine_info(self, medicine_id: str) -> Optional[MedicineInfo]:
        return self.medicine_db.get(medicine_id)
    
    def search_medicines(
        self,
        keyword: str,
        category: Optional[str] = None,
        prescription_only: bool = False
    ) -> List[MedicineInfo]:
        keyword = keyword.lower()
        results = []
        
        for medicine in self.medicine_db.values():
            if category and medicine.category != category:
                continue
            
            if prescription_only and not medicine.prescription_required:
                continue
            
            if (keyword in medicine.name.lower() or
                keyword in medicine.generic_name.lower() or
                keyword in medicine.category.lower() or
                any(keyword in ind.lower() for ind in medicine.indications)):
                results.append(medicine)
        
        return results


medicine_recommendation_service = MedicineRecommendationService()
