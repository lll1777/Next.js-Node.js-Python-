from typing import List, Dict, Optional, Any
from dataclasses import dataclass, field
import re
import logging

logger = logging.getLogger(__name__)


@dataclass
class StructuredMedicalRecord:
    patient_info: Dict[str, Any]
    chief_complaint: str
    present_illness: Dict[str, Any]
    past_history: Dict[str, Any]
    personal_history: Dict[str, Any]
    family_history: Dict[str, Any]
    physical_examination: Dict[str, Any]
    diagnosis: List[str]
    treatment_plan: List[str]
    medications: List[Dict[str, Any]]
    follow_up: Optional[str]
    doctor_notes: Optional[str]
    raw_text: str


@dataclass
class ExtractionResult:
    success: bool
    structured_data: Optional[StructuredMedicalRecord] = None
    extracted_fields: Dict[str, Any] = field(default_factory=dict)
    warnings: List[str] = field(default_factory=list)
    message: str = ""


class MedicalRecordExtractionService:
    def __init__(self):
        self.chief_complaint_patterns = [
            r"主诉[：:]\s*([^\n。]+)",
            r"主要症状[：:]\s*([^\n。]+)",
            r"就诊原因[：:]\s*([^\n。]+)",
            r"患者因([^\n。]+)就诊",
            r"患者以([^\n。]+)为主诉",
        ]
        
        self.present_illness_patterns = [
            r"现病史[：:]\s*([\s\S]*?)(?=\n\s*[过既个人家族体格辅助检查诊断治疗]|$)",
            r"病史摘要[：:]\s*([\s\S]*?)(?=\n\s*[过既个人家族体格辅助检查诊断治疗]|$)",
            r"此次发病[：:]\s*([\s\S]*?)(?=\n\s*[过既个人家族体格辅助检查诊断治疗]|$)",
        ]
        
        self.past_history_patterns = [
            r"既往史[：:]\s*([\s\S]*?)(?=\n\s*[个人家族体格辅助检查诊断治疗]|$)",
            r"过去史[：:]\s*([\s\S]*?)(?=\n\s*[个人家族体格辅助检查诊断治疗]|$)",
            r"既往病史[：:]\s*([\s\S]*?)(?=\n\s*[个人家族体格辅助检查诊断治疗]|$)",
        ]
        
        self.personal_history_patterns = [
            r"个人史[：:]\s*([\s\S]*?)(?=\n\s*[家族体格辅助检查诊断治疗]|$)",
            r"生活史[：:]\s*([\s\S]*?)(?=\n\s*[家族体格辅助检查诊断治疗]|$)",
        ]
        
        self.family_history_patterns = [
            r"家族史[：:]\s*([\s\S]*?)(?=\n\s*[体格辅助检查诊断治疗]|$)",
        ]
        
        self.physical_exam_patterns = [
            r"体格检查[：:]\s*([\s\S]*?)(?=\n\s*[辅助检查诊断治疗]|$)",
            r"查体[：:]\s*([\s\S]*?)(?=\n\s*[辅助检查诊断治疗]|$)",
            r"体检[：:]\s*([\s\S]*?)(?=\n\s*[辅助检查诊断治疗]|$)",
        ]
        
        self.diagnosis_patterns = [
            r"诊断[：:]\s*([\s\S]*?)(?=\n\s*[治疗处理]|$)",
            r"初步诊断[：:]\s*([\s\S]*?)(?=\n\s*[治疗处理]|$)",
            r"入院诊断[：:]\s*([\s\S]*?)(?=\n\s*[治疗处理]|$)",
            r"出院诊断[：:]\s*([\s\S]*?)(?=\n\s*[治疗处理]|$)",
        ]
        
        self.treatment_patterns = [
            r"治疗[：:]\s*([\s\S]*?)(?=\n\s*[随访出院]|$)",
            r"治疗方案[：:]\s*([\s\S]*?)(?=\n\s*[随访出院]|$)",
            r"处理[：:]\s*([\s\S]*?)(?=\n\s*[随访出院]|$)",
            r"诊疗计划[：:]\s*([\s\S]*?)(?=\n\s*[随访出院]|$)",
        ]
        
        self.vital_signs_patterns = {
            'temperature': [r"体温[：:]?\s*(\d+\.?\d*)\s*[℃°C]", r"T[：:]?\s*(\d+\.?\d*)"],
            'pulse': [r"脉搏[：:]?\s*(\d+)\s*次/分", r"P[：:]?\s*(\d+)"],
            'respiration': [r"呼吸[：:]?\s*(\d+)\s*次/分", r"R[：:]?\s*(\d+)"],
            'blood_pressure': [r"血压[：:]?\s*(\d+)/(\d+)\s*mmHg", r"BP[：:]?\s*(\d+)/(\d+)"],
        }
        
        self.medication_patterns = [
            r"([^\s，。,\d]+)[片胶囊粒袋瓶支]\s*(\d+)[片胶囊粒袋瓶支]?\s*每日(\d+)[次天]",
            r"([^\s，。,\d]+)\s*(\d+)[mg克g]?\s*每日(\d+)[次天]",
            r"口服[：:]?\s*([^\s，。,]+)\s*(\d+)[片mg克]",
            r"([^\s，。,]+)\s+(\d+)[片胶囊粒]\s+tid|bid|qd",
        ]
        
        self.common_diseases = [
            "高血压", "糖尿病", "冠心病", "支气管炎", "肺炎", "胃炎", "胃溃疡",
            "胆囊炎", "胆结石", "肾结石", "尿路感染", "前列腺炎", "阴道炎",
            "过敏性鼻炎", "鼻窦炎", "咽炎", "扁桃体炎", "中耳炎", "结膜炎",
            "湿疹", "荨麻疹", "痤疮", "银屑病", "白癜风", "关节炎", "痛风",
            "甲亢", "甲减", "贫血", "白血病", "淋巴瘤", "脑梗塞", "脑出血",
            "帕金森", "阿尔茨海默", "癫痫", "偏头痛", "失眠", "焦虑", "抑郁",
            "哮喘", "慢性阻塞性肺疾病", "肺心病", "心力衰竭", "心律失常",
            "心肌梗死", "心绞痛", "肝炎", "肝硬化", "脂肪肝", "胰腺炎",
            "阑尾炎", "疝气", "痔疮", "骨折", "脱位", "扭伤", "拉伤",
            "颈椎病", "腰椎间盘突出", "坐骨神经痛", "月经不调", "痛经",
            "更年期综合征", "乳腺增生", "子宫肌瘤", "卵巢囊肿", "不孕不育",
            "早产儿", "新生儿窒息", "小儿肺炎", "小儿腹泻", "佝偻病",
        ]
        
        self.common_symptoms = [
            "发热", "咳嗽", "咳痰", "咯血", "呼吸困难", "胸痛", "胸闷", "心悸",
            "头痛", "头晕", "眩晕", "晕厥", "抽搐", "麻木", "乏力", "失眠",
            "焦虑", "抑郁", "烦躁", "嗜睡", "昏迷", "谵妄", "幻觉", "妄想",
            "恶心", "呕吐", "呕血", "腹痛", "腹胀", "腹泻", "便秘", "便血",
            "黑便", "黄疸", "食欲不振", "吞咽困难", "反酸", "烧心", "嗳气",
            "腰痛", "背痛", "关节痛", "肌肉痛", "骨痛", "颈痛", "肢体麻木",
            "肢体无力", "活动受限", "水肿", "皮疹", "瘙痒", "红斑", "紫癜",
            "淋巴结肿大", "鼻出血", "牙龈出血", "血尿", "蛋白尿", "尿失禁",
            "尿潴留", "尿频", "尿急", "尿痛", "月经异常", "阴道出血", "白带异常",
            "视力模糊", "视力下降", "眼痛", "眼红", "眼痒", "耳鸣", "耳聋",
            "鼻塞", "流涕", "打喷嚏", "咽痛", "声音嘶哑", "口干", "口苦", "口臭",
        ]
    
    def extract(self, text: str) -> ExtractionResult:
        logger.info("开始病历文本结构化提取")
        
        if not text or not text.strip():
            return ExtractionResult(
                success=False,
                message="病历文本为空"
            )
        
        extracted_fields = {}
        warnings = []
        
        chief_complaint = self._extract_chief_complaint(text)
        if chief_complaint:
            extracted_fields['chief_complaint'] = chief_complaint
        
        present_illness = self._extract_present_illness(text)
        if present_illness:
            extracted_fields['present_illness'] = present_illness
        
        past_history = self._extract_past_history(text)
        if past_history:
            extracted_fields['past_history'] = past_history
        
        personal_history = self._extract_personal_history(text)
        if personal_history:
            extracted_fields['personal_history'] = personal_history
        
        family_history = self._extract_family_history(text)
        if family_history:
            extracted_fields['family_history'] = family_history
        
        physical_exam = self._extract_physical_examination(text)
        if physical_exam:
            extracted_fields['physical_examination'] = physical_exam
        
        diagnosis = self._extract_diagnosis(text)
        if diagnosis:
            extracted_fields['diagnosis'] = diagnosis
        
        treatment = self._extract_treatment(text)
        if treatment:
            extracted_fields['treatment_plan'] = treatment
        
        medications = self._extract_medications(text)
        if medications:
            extracted_fields['medications'] = medications
        
        patient_info = self._extract_patient_info(text)
        
        follow_up = self._extract_follow_up(text)
        
        structured_record = StructuredMedicalRecord(
            patient_info=patient_info,
            chief_complaint=chief_complaint or "",
            present_illness=present_illness or {"raw": ""},
            past_history=past_history or {"raw": ""},
            personal_history=personal_history or {"raw": ""},
            family_history=family_history or {"raw": ""},
            physical_examination=physical_exam or {"raw": ""},
            diagnosis=diagnosis or [],
            treatment_plan=treatment or [],
            medications=medications or [],
            follow_up=follow_up,
            doctor_notes=None,
            raw_text=text
        )
        
        if not chief_complaint:
            warnings.append("未提取到主诉信息")
        if not diagnosis:
            warnings.append("未提取到明确诊断")
        
        return ExtractionResult(
            success=True,
            structured_data=structured_record,
            extracted_fields=extracted_fields,
            warnings=warnings,
            message="提取完成"
        )
    
    def _extract_with_patterns(self, text: str, patterns: List[str]) -> Optional[str]:
        for pattern in patterns:
            match = re.search(pattern, text, re.MULTILINE | re.DOTALL)
            if match:
                result = match.group(1).strip()
                if result:
                    return result
        return None
    
    def _extract_chief_complaint(self, text: str) -> Optional[str]:
        return self._extract_with_patterns(text, self.chief_complaint_patterns)
    
    def _extract_present_illness(self, text: str) -> Optional[Dict[str, Any]]:
        raw = self._extract_with_patterns(text, self.present_illness_patterns)
        if not raw:
            return None
        
        symptoms_mentioned = []
        for symptom in self.common_symptoms:
            if symptom in raw:
                symptoms_mentioned.append(symptom)
        
        duration_match = re.search(r"病程[：:]?\s*([^\n。]+)", raw)
        duration = duration_match.group(1).strip() if duration_match else None
        
        onset_match = re.search(r"起病[：:]?\s*([^\n。]+)", raw)
        onset = onset_match.group(1).strip() if onset_match else None
        
        progression_match = re.search(r"进展[：:]?\s*([^\n。]+)", raw)
        progression = progression_match.group(1).strip() if progression_match else None
        
        return {
            "raw": raw,
            "symptoms_mentioned": symptoms_mentioned,
            "duration": duration,
            "onset": onset,
            "progression": progression,
        }
    
    def _extract_past_history(self, text: str) -> Optional[Dict[str, Any]]:
        raw = self._extract_with_patterns(text, self.past_history_patterns)
        if not raw:
            return None
        
        diseases_mentioned = []
        for disease in self.common_diseases:
            if disease in raw:
                diseases_mentioned.append(disease)
        
        surgery_match = re.search(r"手术史[：:]?\s*([^\n。]+)", raw)
        surgery_history = surgery_match.group(1).strip() if surgery_match else None
        
        allergy_match = re.search(r"过敏史[：:]?\s*([^\n。]+)", raw)
        allergy_history = allergy_match.group(1).strip() if allergy_match else None
        
        transfusion_match = re.search(r"输血史[：:]?\s*([^\n。]+)", raw)
        transfusion_history = transfusion_match.group(1).strip() if transfusion_match else None
        
        return {
            "raw": raw,
            "diseases_mentioned": diseases_mentioned,
            "surgery_history": surgery_history,
            "allergy_history": allergy_history,
            "transfusion_history": transfusion_history,
        }
    
    def _extract_personal_history(self, text: str) -> Optional[Dict[str, Any]]:
        raw = self._extract_with_patterns(text, self.personal_history_patterns)
        if not raw:
            return None
        
        smoking_match = re.search(r"吸烟[：:]?\s*([^\n。]+)", raw)
        smoking = smoking_match.group(1).strip() if smoking_match else None
        
        drinking_match = re.search(r"饮酒[：:]?\s*([^\n。]+)", raw)
        drinking = drinking_match.group(1).strip() if drinking_match else None
        
        return {
            "raw": raw,
            "smoking": smoking,
            "drinking": drinking,
        }
    
    def _extract_family_history(self, text: str) -> Optional[Dict[str, Any]]:
        raw = self._extract_with_patterns(text, self.family_history_patterns)
        if not raw:
            return None
        
        hereditary_diseases = []
        for disease in ["高血压", "糖尿病", "冠心病", "肿瘤", "精神病", "遗传病"]:
            if disease in raw and ("家族" in raw or "遗传" in raw):
                hereditary_diseases.append(disease)
        
        return {
            "raw": raw,
            "hereditary_diseases": hereditary_diseases,
        }
    
    def _extract_physical_examination(self, text: str) -> Optional[Dict[str, Any]]:
        raw = self._extract_with_patterns(text, self.physical_exam_patterns)
        if not raw:
            return None
        
        vital_signs = {}
        
        for key, patterns in self.vital_signs_patterns.items():
            for pattern in patterns:
                match = re.search(pattern, raw)
                if match:
                    if key == 'blood_pressure':
                        vital_signs[key] = f"{match.group(1)}/{match.group(2)} mmHg"
                    else:
                        vital_signs[key] = match.group(1)
                    break
        
        general_match = re.search(r"一般情况[：:]?\s*([^\n。]+)", raw)
        general = general_match.group(1).strip() if general_match else None
        
        heart_match = re.search(r"心脏[：:]?\s*([^\n。]+)", raw)
        heart = heart_match.group(1).strip() if heart_match else None
        
        lung_match = re.search(r"肺部[：:]?\s*([^\n。]+)", raw) or re.search(r"肺[：:]?\s*([^\n。]+)", raw)
        lung = lung_match.group(1).strip() if lung_match else None
        
        abdomen_match = re.search(r"腹部[：:]?\s*([^\n。]+)", raw)
        abdomen = abdomen_match.group(1).strip() if abdomen_match else None
        
        neuro_match = re.search(r"神经系统[：:]?\s*([^\n。]+)", raw)
        neurological = neuro_match.group(1).strip() if neuro_match else None
        
        return {
            "raw": raw,
            "vital_signs": vital_signs,
            "general": general,
            "heart": heart,
            "lung": lung,
            "abdomen": abdomen,
            "neurological": neurological,
        }
    
    def _extract_diagnosis(self, text: str) -> Optional[List[str]]:
        raw = self._extract_with_patterns(text, self.diagnosis_patterns)
        if not raw:
            diagnoses = []
            for disease in self.common_diseases:
                if disease in text:
                    diagnoses.append(disease)
            return diagnoses if diagnoses else None
        
        diagnoses = []
        
        lines = raw.split('\n')
        for line in lines:
            line = line.strip()
            if not line:
                continue
            
            for disease in self.common_diseases:
                if disease in line and disease not in diagnoses:
                    diagnoses.append(disease)
            
            if re.match(r'^\d+[、\.．]\s*', line):
                clean_line = re.sub(r'^\d+[、\.．]\s*', '', line)
                if clean_line and clean_line not in diagnoses:
                    diagnoses.append(clean_line)
        
        if not diagnoses:
            diagnoses = [d.strip() for d in re.split(r'[、，,；;\n]+', raw) if d.strip()]
        
        return diagnoses if diagnoses else None
    
    def _extract_treatment(self, text: str) -> Optional[List[str]]:
        raw = self._extract_with_patterns(text, self.treatment_patterns)
        if not raw:
            return None
        
        treatments = []
        lines = raw.split('\n')
        for line in lines:
            line = line.strip()
            if line and len(line) > 2:
                treatments.append(line)
        
        return treatments if treatments else [raw]
    
    def _extract_medications(self, text: str) -> List[Dict[str, Any]]:
        medications = []
        
        for pattern in self.medication_patterns:
            matches = re.finditer(pattern, text)
            for match in matches:
                name = match.group(1).strip()
                if name and len(name) > 1:
                    medication = {
                        "name": name,
                        "dosage": match.group(2) if len(match.groups()) > 1 else None,
                        "frequency": match.group(3) if len(match.groups()) > 2 else None,
                        "raw_match": match.group(0),
                    }
                    medications.append(medication)
        
        medication_keywords = ["口服", "静滴", "肌注", "服用", "给药"]
        for keyword in medication_keywords:
            pattern = rf"{keyword}[：:]?\s*([^\n。,\d]+)(\d+)?[片胶囊粒mg克]?"
            matches = re.finditer(pattern, text)
            for match in matches:
                name = match.group(1).strip()
                if name and len(name) > 1:
                    medication = {
                        "name": name,
                        "dosage": match.group(2) if len(match.groups()) > 1 else None,
                        "frequency": None,
                        "administration": keyword,
                        "raw_match": match.group(0),
                    }
                    if not any(m['name'] == name for m in medications):
                        medications.append(medication)
        
        return medications
    
    def _extract_patient_info(self, text: str) -> Dict[str, Any]:
        info = {}
        
        name_match = re.search(r"姓名[：:]\s*([^\n\s]+)", text)
        if name_match:
            info['name'] = name_match.group(1).strip()
        
        age_match = re.search(r"年龄[：:]\s*(\d+)[岁周月]?", text)
        if age_match:
            info['age'] = int(age_match.group(1))
        
        gender_match = re.search(r"性别[：:]\s*([男女])", text)
        if gender_match:
            info['gender'] = gender_match.group(1)
        
        id_match = re.search(r"病历号[：:]\s*(\w+)", text) or re.search(r"住院号[：:]\s*(\w+)", text)
        if id_match:
            info['medical_record_number'] = id_match.group(1)
        
        admission_date_match = re.search(r"入院日期[：:]\s*([\d年月日-]+)", text)
        if admission_date_match:
            info['admission_date'] = admission_date_match.group(1)
        
        return info
    
    def _extract_follow_up(self, text: str) -> Optional[str]:
        patterns = [
            r"随访[：:]\s*([^\n。]+)",
            r"复查[：:]\s*([^\n。]+)",
            r"复诊[：:]\s*([^\n。]+)",
        ]
        return self._extract_with_patterns(text, patterns)
    
    def quick_extract(self, text: str, fields: List[str] = None) -> Dict[str, Any]:
        result = {}
        all_fields = [
            'patient_info', 'chief_complaint', 'present_illness',
            'past_history', 'physical_examination', 'diagnosis',
            'treatment_plan', 'medications'
        ]
        
        if fields is None:
            fields = all_fields
        
        extraction = self.extract(text)
        
        if extraction.success and extraction.structured_data:
            for field in fields:
                if hasattr(extraction.structured_data, field):
                    result[field] = getattr(extraction.structured_data, field)
        
        return result


medical_record_service = MedicalRecordExtractionService()
