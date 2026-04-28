from typing import List, Dict, Optional, Set, Tuple
from dataclasses import dataclass
import re
from app.models.symptoms import (
    SYMPTOM_DATABASE,
    DEPARTMENT_SYMPTOM_MAP,
    URGENCY_SCORE,
    EMERGENCY_SYMPTOMS,
    UrgencyLevel,
    Symptom
)
from app.config import settings
import logging

logger = logging.getLogger(__name__)


@dataclass
class TriageResult:
    department: str
    urgency: str
    urgency_score: int
    recommended_departments: List[str]
    recommended_doctors: List[str]
    confidence: float
    analysis_summary: str
    key_symptoms: List[str]
    warning_message: Optional[str] = None


class TriageService:
    def __init__(self):
        self.symptom_db = SYMPTOM_DATABASE
        self.department_map = DEPARTMENT_SYMPTOM_MAP
        self.urgency_scores = URGENCY_SCORE
        self.emergency_symptoms = EMERGENCY_SYMPTOMS
        
        self.symptom_keywords = self._build_keyword_index()
        
    def _build_keyword_index(self) -> Dict[str, List[str]]:
        index = {}
        for symptom_name, symptom in self.symptom_db.items():
            for keyword in symptom.keywords:
                keyword = keyword.lower()
                if keyword not in index:
                    index[keyword] = []
                if symptom_name not in index[keyword]:
                    index[keyword].append(symptom_name)
        return index
    
    def _extract_symptoms_from_text(self, text: str) -> List[str]:
        if not text:
            return []
        
        text = text.lower()
        matched_symptoms = set()
        
        for symptom_name, symptom in self.symptom_db.items():
            for keyword in symptom.keywords:
                keyword = keyword.lower()
                if keyword in text or symptom_name.lower() in text:
                    matched_symptoms.add(symptom_name)
                    break
        
        words = re.findall(r'[\u4e00-\u9fa5a-zA-Z0-9]+', text)
        for word in words:
            word_lower = word.lower()
            if word_lower in self.symptom_keywords:
                matched_symptoms.update(self.symptom_keywords[word_lower])
        
        return list(matched_symptoms)
    
    def _calculate_department_score(self, symptoms: List[str]) -> Dict[str, int]:
        dept_scores = {}
        
        for symptom_name in symptoms:
            if symptom_name not in self.symptom_db:
                continue
            
            symptom = self.symptom_db[symptom_name]
            
            for dept in symptom.departments:
                if dept not in dept_scores:
                    dept_scores[dept] = 0
                
                urgency_score = self.urgency_scores.get(symptom.urgency, 1)
                dept_scores[dept] += urgency_score * 2
        
        for symptom_name in symptoms:
            for dept, dept_symptoms in self.department_map.items():
                if symptom_name in dept_symptoms:
                    if dept not in dept_scores:
                        dept_scores[dept] = 0
                    dept_scores[dept] += 1
        
        return dept_scores
    
    def _calculate_urgency(self, symptoms: List[str], duration: Optional[str] = None) -> Tuple[UrgencyLevel, int, Optional[str]]:
        max_urgency = UrgencyLevel.LOW
        warning_message = None
        
        for symptom_name in symptoms:
            if symptom_name in self.symptom_db:
                symptom = self.symptom_db[symptom_name]
                if self.urgency_scores[symptom.urgency] > self.urgency_scores[max_urgency]:
                    max_urgency = symptom.urgency
        
        for emergency_keyword in self.emergency_symptoms:
            for symptom_name in symptoms:
                if emergency_keyword in symptom_name or symptom_name in emergency_keyword:
                    max_urgency = UrgencyLevel.EMERGENCY
                    warning_message = (
                        "根据您的症状，建议您尽快就医。"
                        "如果出现胸痛、呼吸困难、严重腹痛、意识障碍等症状，请立即拨打急救电话。"
                    )
                    break
        
        if duration:
            duration_map = {
                "less_than_day": 1,
                "1_3_days": 2,
                "3_7_days": 3,
                "1_2_weeks": 4,
                "more_than_2_weeks": 5,
            }
            
            duration_score = duration_map.get(duration, 2)
            
            if duration_score >= 4 and max_urgency == UrgencyLevel.LOW:
                max_urgency = UrgencyLevel.MEDIUM
        
        urgency_score = self.urgency_scores[max_urgency]
        
        return max_urgency, urgency_score, warning_message
    
    def _generate_analysis_summary(
        self,
        symptoms: List[str],
        primary_dept: str,
        urgency: UrgencyLevel,
        warning_message: Optional[str]
    ) -> str:
        symptom_list = "、".join(symptoms)
        
        urgency_desc = {
            UrgencyLevel.LOW: "症状较轻，可择期就诊",
            UrgencyLevel.MEDIUM: "建议尽快就医，症状需要关注",
            UrgencyLevel.HIGH: "建议尽快就医，症状较为严重",
            UrgencyLevel.EMERGENCY: "紧急！请立即就医或拨打急救电话",
        }
        
        summary = f"您主诉的症状包括：{symptom_list}。"
        summary += f"根据症状分析，建议您前往【{primary_dept}】就诊。"
        summary += f"紧急程度：{urgency_desc.get(urgency, '请及时就医')}。"
        
        if warning_message:
            summary += f"⚠️ {warning_message}"
        
        return summary
    
    def analyze(
        self,
        symptoms: List[str],
        duration: Optional[str] = None,
        severity: Optional[str] = None,
        patient_age: Optional[int] = None,
        patient_gender: Optional[str] = None
    ) -> TriageResult:
        logger.info(f"开始分诊分析: 症状={symptoms}, 持续时间={duration}")
        
        matched_symptoms = []
        for symptom in symptoms:
            extracted = self._extract_symptoms_from_text(symptom)
            matched_symptoms.extend(extracted)
        
        if not matched_symptoms:
            matched_symptoms = symptoms
        
        matched_symptoms = list(set(matched_symptoms))
        
        dept_scores = self._calculate_department_score(matched_symptoms)
        
        if not dept_scores:
            dept_scores = {"全科医学科": 1}
        
        sorted_depts = sorted(dept_scores.items(), key=lambda x: x[1], reverse=True)
        primary_dept = sorted_depts[0][0]
        
        max_score = sorted_depts[0][1] if sorted_depts else 1
        similar_depts = [dept for dept, score in sorted_depts if score >= max_score * 0.7]
        
        urgency, urgency_score, warning_message = self._calculate_urgency(
            matched_symptoms, duration
        )
        
        if patient_age is not None:
            if patient_age >= 65 or patient_age < 18:
                if urgency_score < self.urgency_scores[UrgencyLevel.MEDIUM]:
                    urgency = UrgencyLevel.MEDIUM
                    urgency_score = self.urgency_scores[UrgencyLevel.MEDIUM]
        
        confidence = self._calculate_confidence(
            matched_symptoms, sorted_depts, urgency
        )
        
        analysis_summary = self._generate_analysis_summary(
            matched_symptoms, primary_dept, urgency, warning_message
        )
        
        result = TriageResult(
            department=primary_dept,
            urgency=urgency.value,
            urgency_score=urgency_score,
            recommended_departments=similar_depts,
            recommended_doctors=[],
            confidence=confidence,
            analysis_summary=analysis_summary,
            key_symptoms=matched_symptoms,
            warning_message=warning_message
        )
        
        logger.info(f"分诊结果: 科室={result.department}, 紧急程度={result.urgency}, 置信度={result.confidence}")
        
        return result
    
    def _calculate_confidence(
        self,
        symptoms: List[str],
        sorted_depts: List[Tuple[str, int]],
        urgency: UrgencyLevel
    ) -> float:
        if not symptoms:
            return 0.5
        
        symptom_count = len(symptoms)
        
        if symptom_count == 0:
            return 0.5
        
        symptom_factor = min(symptom_count / 3.0, 1.0)
        
        if len(sorted_depts) > 1:
            top_score = sorted_depts[0][1]
            second_score = sorted_depts[1][1] if len(sorted_depts) > 1 else 0
            clarity_factor = 1.0 - (second_score / (top_score + 1)) / 2.0
        else:
            clarity_factor = 1.0
        
        confidence = 0.5 + (symptom_factor * 0.25) + (clarity_factor * 0.25)
        confidence = max(0.5, min(0.95, confidence))
        
        return round(confidence, 2)
    
    def quick_triage(self, symptom_text: str) -> TriageResult:
        symptoms = self._extract_symptoms_from_text(symptom_text)
        if not symptoms:
            symptoms = [symptom_text]
        return self.analyze(symptoms)


triage_service = TriageService()
